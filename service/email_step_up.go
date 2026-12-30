package service

import (
	"crypto/rand"
	"errors"
	"fmt"
	"html"
	"math/big"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/i18n"
	"github.com/QuantumNous/new-api/model"
)

const (
	EmailStepUpTTL         = 10 * time.Minute
	EmailStepUpResendDelay = time.Minute
	EmailStepUpMaxAttempts = 5
)

var (
	ErrEmailStepUpDelivery = errors.New("Verification email could not be sent. Request a new code.")
	ErrEmailStepUpInvalid  = errors.New("Email verification code is incorrect.")
	ErrEmailStepUpLocked   = errors.New("Too many incorrect codes. Request a new verification code.")
	ErrEmailStepUpWait     = errors.New("Please wait before requesting another verification code.")
	ErrEmailStepUpRequired = errors.New("Send a verification code to your bound email first.")
)

type EmailStepUpState struct {
	Scope          string `json:"scope"`
	ContextHash    string `json:"context_hash"`
	Email          string `json:"email"`
	CodeHash       string `json:"code_hash"`
	FailedAttempts int    `json:"failed_attempts"`
	ResendAt       int64  `json:"resend_at"`
}

type EmailStepUpData struct {
	Email     string `json:"email"`
	ExpiresAt int64  `json:"expires_at"`
	ResendAt  int64  `json:"resend_at"`
}

func emailStepUpAvailable(identity AuthIdentity, state model.UserVerificationState) bool {
	if !state.HasEmail || !common.EmailDeliveryConfigured() {
		return false
	}
	if _, ok := model.ParseAccessTokenSessionID(identity.SessionID); ok {
		return false
	}
	return identity.SessionID != ""
}

func SendEmailStepUpCode(identity AuthIdentity, operation VerificationOperation, lang string) (*EmailStepUpData, error) {
	if err := ValidateStepUpIdentity(identity); err != nil {
		return nil, err
	}
	if _, ok := model.ParseAccessTokenSessionID(identity.SessionID); ok {
		return nil, ErrVerificationUnavailable
	}
	binding, err := BindVerificationOperation(operation)
	if err != nil {
		return nil, err
	}
	if _, err := RequireVerificationMethodForOperation(identity, operation, VerificationMethodEmail); err != nil {
		return nil, err
	}
	user, err := model.GetUserById(identity.UserID, false)
	if err != nil {
		return nil, err
	}
	email := model.NormalizeEmail(user.Email)
	if email == "" {
		return nil, ErrVerificationUnavailable
	}
	if latest, err := model.GetLatestAuthFlowForUser(model.AuthFlowPurposeEmailStepUp, identity.UserID); err == nil {
		var previous EmailStepUpState
		if common.UnmarshalJsonStr(latest.Payload, &previous) == nil && previous.ResendAt > time.Now().Unix() {
			return nil, ErrEmailStepUpWait
		}
	}
	code, hash, err := generateEmailStepUpCode()
	if err != nil {
		return nil, err
	}
	state := EmailStepUpState{
		Scope:       binding.Scope,
		ContextHash: binding.ContextHash,
		Email:       email,
		CodeHash:    hash,
		ResendAt:    time.Now().Add(EmailStepUpResendDelay).Unix(),
	}
	payload, err := common.Marshal(state)
	if err != nil {
		return nil, err
	}
	if err := model.ConsumeActiveAuthFlowsForSession(model.AuthFlowPurposeEmailStepUp, identity.UserID, identity.SessionID); err != nil {
		return nil, err
	}
	expiresAt := time.Now().Add(EmailStepUpTTL)
	token, flow, err := model.CreateAuthFlow(model.AuthFlowCreate{
		Purpose: model.AuthFlowPurposeEmailStepUp, UserId: identity.UserID, SessionId: identity.SessionID,
		Payload: string(payload), ExpiresAt: expiresAt,
	})
	if err != nil {
		return nil, err
	}
	if err := sendEmailStepUpCode(lang, email, code); err != nil {
		_, _ = model.ConsumeAuthFlow(token, model.AuthFlowMatch{Purpose: model.AuthFlowPurposeEmailStepUp, UserId: identity.UserID, SessionId: identity.SessionID})
		return nil, ErrEmailStepUpDelivery
	}
	return &EmailStepUpData{Email: common.MaskEmail(email), ExpiresAt: flow.ExpiresAt.Unix(), ResendAt: state.ResendAt}, nil
}

func verifyEmailStepUpCode(identity AuthIdentity, binding VerificationBinding, code string) error {
	flow, err := model.GetActiveAuthFlowForSession(model.AuthFlowPurposeEmailStepUp, identity.UserID, identity.SessionID)
	if err != nil {
		return ErrEmailStepUpRequired
	}
	var state EmailStepUpState
	if common.UnmarshalJsonStr(flow.Payload, &state) != nil {
		return model.ErrAuthFlowInvalid
	}
	if state.Scope != binding.Scope || state.ContextHash != binding.ContextHash {
		return ErrVerificationContextInvalid
	}
	user, err := model.GetUserById(identity.UserID, false)
	if err != nil {
		return err
	}
	if model.NormalizeEmail(user.Email) != state.Email {
		return ErrVerificationUnavailable
	}
	code = strings.TrimSpace(code)
	if _, err := common.ValidateNumericCode(code); err != nil || !common.ValidatePasswordAndHash(code, state.CodeHash) {
		return recordEmailStepUpFailure(identity, flow)
	}
	if _, err := model.ConsumeAuthFlowByID(flow.Id, model.AuthFlowMatch{Purpose: model.AuthFlowPurposeEmailStepUp, UserId: identity.UserID, SessionId: identity.SessionID}); err != nil {
		return err
	}
	return nil
}

func recordEmailStepUpFailure(identity AuthIdentity, flow *model.AuthFlow) error {
	for range 8 {
		current, err := model.GetActiveAuthFlowForSession(model.AuthFlowPurposeEmailStepUp, identity.UserID, identity.SessionID)
		if err != nil || current.Id != flow.Id {
			return ErrEmailStepUpRequired
		}
		var state EmailStepUpState
		if common.UnmarshalJsonStr(current.Payload, &state) != nil {
			return model.ErrAuthFlowInvalid
		}
		if state.FailedAttempts >= EmailStepUpMaxAttempts {
			_, _ = model.ConsumeAuthFlowByID(current.Id, model.AuthFlowMatch{Purpose: model.AuthFlowPurposeEmailStepUp, UserId: identity.UserID, SessionId: identity.SessionID})
			return ErrEmailStepUpLocked
		}
		state.FailedAttempts++
		next, marshalErr := common.Marshal(state)
		if marshalErr != nil {
			return marshalErr
		}
		updated, updateErr := model.UpdateAuthFlowPayloadByID(current.Id, current.Payload, string(next))
		if updateErr != nil {
			return updateErr
		}
		if !updated {
			continue
		}
		if state.FailedAttempts >= EmailStepUpMaxAttempts {
			_, _ = model.ConsumeAuthFlowByID(current.Id, model.AuthFlowMatch{Purpose: model.AuthFlowPurposeEmailStepUp, UserId: identity.UserID, SessionId: identity.SessionID})
			return ErrEmailStepUpLocked
		}
		return ErrEmailStepUpInvalid
	}
	return ErrEmailStepUpInvalid
}

func generateEmailStepUpCode() (string, string, error) {
	number, err := rand.Int(rand.Reader, big.NewInt(1_000_000))
	if err != nil {
		return "", "", err
	}
	code := fmt.Sprintf("%06d", number.Int64())
	hash, err := common.Password2Hash(code)
	if err != nil {
		return "", "", err
	}
	return code, hash, nil
}

func sendEmailStepUpCode(lang, email, code string) error {
	subject := i18n.Translate(lang, i18n.MsgEmailStepUpSubject, map[string]any{"SystemName": common.SystemName})
	minutes := map[string]any{"Minutes": int(EmailStepUpTTL / time.Minute)}
	content := fmt.Sprintf("<p>%s</p><p>%s</p><p>%s</p>",
		i18n.Translate(lang, i18n.MsgEmailStepUpIntro),
		i18n.Translate(lang, i18n.MsgEmailBindingCode, map[string]any{"Code": html.EscapeString(code)}),
		i18n.Translate(lang, i18n.MsgEmailStepUpValidity, minutes))
	return common.SendEmail(subject, email, content)
}
