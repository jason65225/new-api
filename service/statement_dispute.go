package service

import (
	"bytes"
	"errors"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/shopspring/decimal"
	_ "golang.org/x/image/webp"
	"gorm.io/gorm"
)

const (
	maxDisputeImages     = 3
	maxDisputeImageBytes = 5 << 20
	maxDisputeDescRunes  = 2000
)

type DisputeSubmitInput struct {
	Month        string
	Capabilities []string
	Type         string
	Description  string
	Contact      string
	RequestIDs   string
	Files        []DisputeFile
}

type DisputeFile struct {
	Filename string
	Data     []byte
}

func SubmitStatementDispute(userID int, input DisputeSubmitInput) (*model.BillingStatementDispute, error) {
	month := strings.TrimSpace(input.Month)
	start, end, err := model.ParseStatementMonth(month)
	if err != nil {
		return nil, common.NewMessage("Invalid month")
	}
	now := time.Now().UTC()
	if month >= model.CurrentStatementMonth(now) {
		return nil, common.NewMessage("The current month cannot be disputed")
	}
	existed, existErr := userExistedDuringStatementMonth(userID, end)
	if existErr != nil {
		return nil, existErr
	}
	if !existed {
		return nil, gorm.ErrRecordNotFound
	}
	snap, err := model.GetStatementByUserMonth(userID, month)
	if err != nil {
		return nil, err
	}
	if snap == nil || snap.UserID != userID {
		return nil, common.NewMessage("This statement has not been settled yet")
	}
	if snap.Status != model.StatementStatusSettled && snap.Status != model.StatementStatusDisputed {
		return nil, common.NewMessage("This statement has not been settled yet")
	}
	if now.Unix() >= snap.EffectiveDisputeDeadline() {
		return nil, common.NewMessage("The dispute window has ended")
	}
	if open, _ := model.GetOpenDisputeForStatement(snap.ID); open != nil {
		return nil, common.NewMessage("An open dispute already exists for this statement")
	}
	dtype := strings.TrimSpace(input.Type)
	switch dtype {
	case model.DisputeTypeAmount, model.DisputeTypeRefund, model.DisputeTypeCalls, model.DisputeTypeOther:
	default:
		return nil, common.NewMessage("Invalid dispute type")
	}
	desc := strings.TrimSpace(input.Description)
	if desc == "" || utf8.RuneCountInString(desc) > maxDisputeDescRunes {
		return nil, common.NewMessage("Description is required")
	}
	contact := strings.TrimSpace(input.Contact)
	if contact == "" || !strings.Contains(contact, "@") || len(contact) > 254 {
		return nil, common.NewMessage("Invalid email address")
	}
	if len(input.Files) > maxDisputeImages {
		return nil, common.NewMessage("Too many attachments")
	}

	view, err := statementViewFromSnapshot(snap, "en", now)
	if err != nil {
		return nil, err
	}
	allowed := map[string]struct{}{}
	for _, item := range view.Items {
		allowed[item.CapabilityID] = struct{}{}
	}
	caps := make([]string, 0, len(input.Capabilities))
	for _, id := range input.Capabilities {
		id = strings.TrimSpace(id)
		if id == "" {
			continue
		}
		if _, ok := allowed[id]; !ok {
			return nil, common.NewMessage("Capability is not on this statement")
		}
		caps = append(caps, id)
	}
	capsJSON, err := common.Marshal(caps)
	if err != nil {
		return nil, err
	}

	checked := make([]DisputeFile, 0, len(input.Files))
	for _, file := range input.Files {
		if len(file.Data) == 0 || len(file.Data) > maxDisputeImageBytes {
			return nil, common.NewMessage("Each image must be 5 MB or smaller")
		}
		kind := detectDisputeImageType(file.Data)
		if kind == "" {
			return nil, common.NewMessage("Attachments must be PNG, JPG, or WebP")
		}
		checked = append(checked, file)
	}

	var created model.BillingStatementDispute
	err = model.DB.Transaction(func(tx *gorm.DB) error {
		ticket, err := model.NextDisputeTicket(tx, now)
		if err != nil {
			return err
		}
		created = model.BillingStatementDispute{
			TicketNo:     ticket,
			StatementID:  snap.ID,
			UserID:       userID,
			Month:        month,
			Capabilities: string(capsJSON),
			Type:         dtype,
			Description:  desc,
			Contact:      contact,
			RequestIDs:   strings.TrimSpace(input.RequestIDs),
			Status:       model.DisputeStatusOpen,
			CreatedAt:    now.Unix(),
			UpdatedAt:    now.Unix(),
		}
		if err := tx.Create(&created).Error; err != nil {
			return err
		}
		for _, file := range checked {
			att := model.BillingStatementAttachment{
				DisputeID:   created.ID,
				UserID:      userID,
				Filename:    file.Filename,
				ContentType: detectDisputeImageType(file.Data),
				Size:        len(file.Data),
				Data:        file.Data,
				CreatedAt:   now.Unix(),
			}
			if err := tx.Create(&att).Error; err != nil {
				return err
			}
		}
		return tx.Model(&model.MonthlyBillingStatement{}).Where("id = ?", snap.ID).Update("status", model.StatementStatusDisputed).Error
	})
	if err != nil {
		return nil, err
	}
	_ = start
	_ = end
	go SendDisputeReceivedEmail(userID, created.TicketNo, month, contact)
	return &created, nil
}

func detectDisputeImageType(data []byte) string {
	if len(data) >= 8 && bytes.Equal(data[:8], []byte{0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A}) {
		if _, _, err := image.DecodeConfig(bytes.NewReader(data)); err == nil {
			return "image/png"
		}
	}
	if len(data) >= 3 && data[0] == 0xFF && data[1] == 0xD8 && data[2] == 0xFF {
		if _, _, err := image.DecodeConfig(bytes.NewReader(data)); err == nil {
			return "image/jpeg"
		}
	}
	if len(data) >= 12 && string(data[:4]) == "RIFF" && string(data[8:12]) == "WEBP" {
		if _, _, err := image.DecodeConfig(bytes.NewReader(data)); err == nil {
			return "image/webp"
		}
	}
	sniff := http.DetectContentType(data)
	if sniff == "image/png" || sniff == "image/jpeg" || sniff == "image/webp" {
		if _, _, err := image.DecodeConfig(bytes.NewReader(data)); err == nil {
			return sniff
		}
	}
	return ""
}

func ResolveStatementDispute(adminID, adminRole int, disputeID int64, note, adjustmentUSD string) (*model.BillingStatementDispute, error) {
	note = strings.TrimSpace(note)
	if note == "" {
		return nil, common.NewMessage("Resolution note is required")
	}
	adjustmentUSD = strings.TrimSpace(adjustmentUSD)
	adjustmentQuota := 0
	if adjustmentUSD != "" {
		quota, usd, err := disputeAdjustmentQuota(adjustmentUSD)
		if err != nil {
			return nil, err
		}
		adjustmentQuota = quota
		adjustmentUSD = usd
	}
	dispute, err := model.GetDisputeByID(disputeID)
	if err != nil {
		return nil, err
	}
	if dispute == nil {
		return nil, gorm.ErrRecordNotFound
	}
	if dispute.Status != model.DisputeStatusOpen {
		return nil, common.NewMessage("Dispute is already resolved")
	}
	if adjustmentQuota != 0 {
		if err := model.ApplyDisputeQuotaAdjustment(dispute.UserID, adminRole, adjustmentQuota, dispute.ID, note); err != nil {
			return nil, err
		}
	}
	now := common.GetTimestamp()
	err = model.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&model.BillingStatementDispute{}).Where("id = ? AND status = ?", dispute.ID, model.DisputeStatusOpen).Updates(map[string]any{
			"status":            model.DisputeStatusResolved,
			"resolution_note":   note,
			"assigned_admin_id": adminID,
			"adjustment_quota":  adjustmentQuota,
			"adjustment_usd":    adjustmentUSD,
			"updated_at":        now,
			"resolved_at":       now,
		}).Error; err != nil {
			return err
		}
		var open int64
		if err := tx.Model(&model.BillingStatementDispute{}).
			Where("statement_id = ? AND status = ?", dispute.StatementID, model.DisputeStatusOpen).
			Count(&open).Error; err != nil {
			return err
		}
		if open == 0 {
			return tx.Model(&model.MonthlyBillingStatement{}).Where("id = ?", dispute.StatementID).
				Update("status", model.StatementStatusSettled).Error
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	dispute.Status = model.DisputeStatusResolved
	dispute.ResolutionNote = note
	dispute.AssignedAdminID = adminID
	dispute.ResolvedAt = now
	dispute.AdjustmentQuota = adjustmentQuota
	dispute.AdjustmentUSD = adjustmentUSD
	go SendDisputeResolvedEmail(dispute.UserID, dispute.TicketNo, dispute.Month, note, dispute.Contact, adjustmentUSD)
	return dispute, nil
}

func disputeAdjustmentQuota(raw string) (int, string, error) {
	amount, err := decimal.NewFromString(raw)
	if err != nil {
		return 0, "", common.NewMessage("Invalid adjustment amount")
	}
	if amount.IsZero() {
		return 0, "", common.NewMessage("Invalid adjustment amount")
	}
	if amount.Exponent() < -4 {
		return 0, "", common.NewMessage("Invalid adjustment amount")
	}
	quotaPerUnit := common.QuotaPerUnit
	if quotaPerUnit <= 0 {
		quotaPerUnit = 500 * 1000
	}
	quota, err := common.WalletQuotaFromDecimalStrict(amount.Mul(decimal.NewFromFloat(quotaPerUnit)))
	if err != nil || quota == 0 {
		return 0, "", common.NewMessage("Invalid adjustment amount")
	}
	return quota, amount.StringFixed(4), nil
}

func ReadDisputeUpload(r io.Reader, limit int64) ([]byte, error) {
	data, err := io.ReadAll(io.LimitReader(r, limit+1))
	if err != nil {
		return nil, err
	}
	if int64(len(data)) > limit {
		return nil, errors.New("file too large")
	}
	return data, nil
}
