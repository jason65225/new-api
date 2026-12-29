package controller

import (
	"bytes"
	"errors"
	"io"
	"strconv"
	"strings"
	"unicode"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/i18n"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/setting/operation_setting"

	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/shopspring/decimal"
)

const (
	topUpCentsPerUnit = 100

	topUpErrBelowMinimum      = "amount_below_minimum"
	topUpErrTooManyDecimals   = "amount_too_many_decimals"
	topUpErrInvalidFormat     = "amount_invalid_format"
	topUpErrMethodRequired    = "payment_method_required"
	topUpErrMethodDisabled    = "payment_method_disabled"
	topUpErrCashierFailed     = "cashier_creation_failed"
	topUpErrAboveMaximum      = "amount_above_maximum"
	topUpErrDecimalNotAllowed = "amount_decimal_not_allowed"
)

var (
	errTopUpAmountInvalidFormat   = errors.New("invalid top-up amount format")
	errTopUpAmountTooManyDecimals = errors.New("top-up amount has more than 2 decimal places")
)

type topUpClientError struct {
	code       string
	messageKey string
	params     map[string]any
	yamlKey    string
	yamlArgs   map[string]any
}

func (e *topUpClientError) Error() string {
	if e == nil {
		return ""
	}
	return common.NewMessage(e.messageKey, e.params).Error()
}

func newTopUpClientError(code, messageKey, yamlKey string, params map[string]any) *topUpClientError {
	return &topUpClientError{
		code:       code,
		messageKey: messageKey,
		params:     params,
		yamlKey:    yamlKey,
		yamlArgs:   yamlTemplateArgs(params),
	}
}

func yamlTemplateArgs(params map[string]any) map[string]any {
	if len(params) == 0 {
		return nil
	}
	args := make(map[string]any, len(params))
	for key, value := range params {
		if key == "" {
			continue
		}
		runes := []rune(key)
		runes[0] = unicode.ToUpper(runes[0])
		args[string(runes)] = value
	}
	return args
}

func topUpPaymentError(c *gin.Context, err *topUpClientError) {
	if err == nil {
		paymentError(c, common.NewMessage("Invalid parameters"))
		return
	}
	_ = i18n.Init()
	localized := i18n.T(c, err.yamlKey, err.yamlArgs)
	if localized == "" || localized == err.yamlKey {
		localized = err.Error()
	}
	body := gin.H{
		"message":     "error",
		"data":        localized,
		"error_code":  err.code,
		"message_key": err.messageKey,
	}
	if len(err.params) > 0 {
		body["message_params"] = err.params
	}
	c.JSON(http.StatusOK, body)
}

// ParseTopUpCents reads a USD amount as integer cents. The JSON value may be a
// number or a string. More than two decimal places is rejected. Parsing uses
// the original decimal text and never converts through float64.
func ParseTopUpCents(raw common.RawMessage) (int64, error) {
	if len(bytes.TrimSpace(raw)) == 0 || bytes.Equal(bytes.TrimSpace(raw), []byte("null")) {
		return 0, errTopUpAmountInvalidFormat
	}
	text := strings.TrimSpace(string(raw))
	if strings.HasPrefix(text, "\"") {
		var decoded string
		if err := common.Unmarshal(raw, &decoded); err != nil {
			return 0, errTopUpAmountInvalidFormat
		}
		text = strings.TrimSpace(decoded)
	}
	return ParseTopUpCentsText(text)
}

func ParseTopUpCentsText(text string) (int64, error) {
	text = strings.TrimSpace(text)
	if text == "" {
		return 0, errTopUpAmountInvalidFormat
	}
	if strings.HasPrefix(text, "+") {
		text = strings.TrimSpace(text[1:])
	}
	if text == "" || strings.HasPrefix(text, "-") || strings.ContainsAny(text, "eE") {
		return 0, errTopUpAmountInvalidFormat
	}

	whole, frac, hasDot := strings.Cut(text, ".")
	if whole == "" {
		whole = "0"
	}
	if !isDecimalDigits(whole) {
		return 0, errTopUpAmountInvalidFormat
	}
	if hasDot {
		if frac == "" || !isDecimalDigits(frac) {
			return 0, errTopUpAmountInvalidFormat
		}
		if len(frac) > 2 {
			return 0, errTopUpAmountTooManyDecimals
		}
		if len(frac) == 1 {
			frac += "0"
		}
	} else {
		frac = "00"
	}

	dollars, err := strconv.ParseInt(whole, 10, 64)
	if err != nil {
		return 0, errTopUpAmountInvalidFormat
	}
	fracCents, err := strconv.ParseInt(frac, 10, 64)
	if err != nil {
		return 0, errTopUpAmountInvalidFormat
	}
	if dollars > (int64(^uint64(0)>>1)-fracCents)/topUpCentsPerUnit {
		return 0, errTopUpAmountInvalidFormat
	}
	return dollars*topUpCentsPerUnit + fracCents, nil
}

func isDecimalDigits(value string) bool {
	if value == "" {
		return false
	}
	for i := range value {
		if value[i] < '0' || value[i] > '9' {
			return false
		}
	}
	return true
}

func FormatTopUpCents(cents int64) string {
	sign := ""
	if cents < 0 {
		sign = "-"
		cents = -cents
	}
	return sign + strconv.FormatInt(cents/topUpCentsPerUnit, 10) + "." + padCents(cents%topUpCentsPerUnit)
}

func padCents(frac int64) string {
	if frac < 10 {
		return "0" + strconv.FormatInt(frac, 10)
	}
	return strconv.FormatInt(frac, 10)
}

func FormatEpayMoneyFromCents(cents int64) string {
	return FormatTopUpCents(cents)
}

func moneyDecimalToCents(amount decimal.Decimal) int64 {
	return amount.Round(2).Mul(decimal.NewFromInt(topUpCentsPerUnit)).IntPart()
}

func EpayCallbackAmountMatches(received string, expectedCents int64) bool {
	cents, err := ParseTopUpCentsText(strings.TrimSpace(received))
	return err == nil && cents == expectedCents
}

func orderCheckoutCents(order *model.TopUp) int64 {
	if order == nil {
		return 0
	}
	formatted := decimal.NewFromFloat(order.Money).StringFixed(2)
	cents, err := ParseTopUpCentsText(formatted)
	if err != nil {
		return 0
	}
	return cents
}

func quotaFromTopUpCents(cents int64) (int, error) {
	q, err := parseTopUpQuantityFromCents(cents)
	if err != nil {
		return 0, err
	}
	return q.quota, nil
}

func parseTopUpQuantityFromCents(cents int64) (topUpQuantity, error) {
	if cents <= 0 || !(common.QuotaPerUnit > 0) {
		return topUpQuantity{}, common.NewMessage("Invalid top-up amount")
	}
	rate := decimal.NewFromFloat(common.QuotaPerUnit)
	units := decimal.NewFromInt(cents).Div(decimal.NewFromInt(topUpCentsPerUnit))
	credit := units.Mul(rate)
	if operation_setting.GetQuotaDisplayType() == operation_setting.QuotaDisplayTypeTokens {
		credit = units
		units = credit.Div(rate)
	}
	quota, err := common.WalletQuotaFromDecimalStrict(credit)
	if err != nil {
		maximum := decimal.NewFromInt(common.MaxWalletQuota)
		if operation_setting.GetQuotaDisplayType() != operation_setting.QuotaDisplayTypeTokens {
			maximum = maximum.Div(decimal.NewFromFloat(common.QuotaPerUnit)).Floor()
		}
		return topUpQuantity{}, newTopUpClientError(
			topUpErrAboveMaximum,
			"Top-up amount cannot exceed {{max}}",
			"topup.amount_above_maximum",
			map[string]any{"max": maximum.IntPart()},
		)
	}
	if quota <= 0 {
		return topUpQuantity{}, common.NewMessage("Invalid top-up amount")
	}
	requested := int64(0)
	if cents%topUpCentsPerUnit == 0 {
		requested = cents / topUpCentsPerUnit
	}
	return topUpQuantity{
		requested:      requested,
		cents:          cents,
		units:          units,
		unroundedQuota: credit,
		quota:          quota,
	}, nil
}

func noctoWalletMinTopUpCents() int64 {
	raw := ""
	if common.OptionMap != nil {
		common.OptionMapRWMutex.RLock()
		raw = strings.TrimSpace(common.OptionMap["NoctoWalletMinTopup"])
		common.OptionMapRWMutex.RUnlock()
	}
	if raw != "" {
		cents, err := ParseTopUpCentsText(raw)
		if err == nil && cents > 0 {
			return cents
		}
	}
	return minimumTopUp(operation_setting.MinTopUp) * topUpCentsPerUnit
}

func noctoWalletMinTopUpAmount() string {
	return FormatTopUpCents(noctoWalletMinTopUpCents())
}

func parseEpayTopUpAmount(raw common.RawMessage) (topUpQuantity, *topUpClientError) {
	if operation_setting.GetQuotaDisplayType() == operation_setting.QuotaDisplayTypeTokens {
		cents, err := ParseTopUpCents(raw)
		if errors.Is(err, errTopUpAmountTooManyDecimals) {
			return topUpQuantity{}, newTopUpClientError(topUpErrTooManyDecimals, "Top-up amount can have at most 2 decimal places", "topup.amount_too_many_decimals", nil)
		}
		if err != nil || cents%topUpCentsPerUnit != 0 {
			return topUpQuantity{}, newTopUpClientError(topUpErrInvalidFormat, "Invalid top-up amount format", "topup.amount_invalid_format", nil)
		}
		amount := cents / topUpCentsPerUnit
		if minimum := minimumTopUp(operation_setting.MinTopUp); amount < minimum {
			return topUpQuantity{}, newTopUpClientError(
				topUpErrBelowMinimum,
				"Top-up amount cannot be less than {{min}}",
				"topup.amount_below_minimum",
				map[string]any{"min": minimum, "amount": FormatTopUpCents(minimum * topUpCentsPerUnit)},
			)
		}
		q, qErr := parseTopUpQuantity(amount)
		if qErr != nil {
			return topUpQuantity{}, wrapTopUpQuantityError(qErr)
		}
		return q, nil
	}

	cents, err := ParseTopUpCents(raw)
	if errors.Is(err, errTopUpAmountTooManyDecimals) {
		return topUpQuantity{}, newTopUpClientError(topUpErrTooManyDecimals, "Top-up amount can have at most 2 decimal places", "topup.amount_too_many_decimals", nil)
	}
	if err != nil {
		return topUpQuantity{}, newTopUpClientError(topUpErrInvalidFormat, "Invalid top-up amount format", "topup.amount_invalid_format", nil)
	}
	if cents < noctoWalletMinTopUpCents() {
		min := noctoWalletMinTopUpAmount()
		return topUpQuantity{}, newTopUpClientError(
			topUpErrBelowMinimum,
			"Minimum top-up ${{amount}}",
			"topup.amount_below_minimum",
			map[string]any{"amount": min},
		)
	}
	q, qErr := parseTopUpQuantityFromCents(cents)
	if qErr != nil {
		return topUpQuantity{}, wrapTopUpQuantityError(qErr)
	}
	return q, nil
}

func wrapTopUpQuantityError(err error) *topUpClientError {
	var clientErr *topUpClientError
	if errors.As(err, &clientErr) {
		return clientErr
	}
	var message *common.Message
	if errors.As(err, &message) && strings.Contains(message.Key, "cannot exceed") {
		return newTopUpClientError(topUpErrAboveMaximum, message.Key, "topup.amount_above_maximum", message.Params)
	}
	return newTopUpClientError(topUpErrInvalidFormat, "Invalid top-up amount format", "topup.amount_invalid_format", nil)
}

func checkedEpayTopUpQuantity(c *gin.Context, userID int, raw common.RawMessage) (topUpQuantity, bool) {
	q, clientErr := parseEpayTopUpAmount(raw)
	if clientErr != nil {
		topUpPaymentError(c, clientErr)
		return topUpQuantity{}, false
	}
	if err := model.ValidateTopUpQuotaCapacity(userID, q.quota); err != nil {
		paymentError(c, err)
		return topUpQuantity{}, false
	}
	return q, true
}

func peekTopUpAmountRaw(c *gin.Context) common.RawMessage {
	if c.Request == nil || c.Request.Body == nil {
		return nil
	}
	body, err := io.ReadAll(c.Request.Body)
	if err != nil {
		return nil
	}
	c.Request.Body = io.NopCloser(bytes.NewReader(body))
	var envelope struct {
		Amount common.RawMessage `json:"amount"`
	}
	if err := common.Unmarshal(body, &envelope); err != nil {
		return nil
	}
	return envelope.Amount
}

func rejectNonWholeTopUpAmount(c *gin.Context) bool {
	raw := peekTopUpAmountRaw(c)
	if len(bytes.TrimSpace(raw)) == 0 {
		return false
	}
	cents, err := ParseTopUpCents(raw)
	if errors.Is(err, errTopUpAmountTooManyDecimals) {
		topUpPaymentError(c, newTopUpClientError(topUpErrTooManyDecimals, "Top-up amount can have at most 2 decimal places", "topup.amount_too_many_decimals", nil))
		return true
	}
	if err != nil {
		return false
	}
	if cents%topUpCentsPerUnit != 0 {
		topUpPaymentError(c, newTopUpClientError(topUpErrDecimalNotAllowed, "This payment method only accepts whole amounts", "topup.amount_decimal_not_allowed", nil))
		return true
	}
	return false
}

func (q topUpQuantity) payMoneyCents(unitPrice float64, group string) (int64, decimal.Decimal) {
	_, total := q.paymentTerms(unitPrice, group)
	if !total.IsPositive() {
		return 0, decimal.Zero
	}
	rounded := total.Round(2)
	return moneyDecimalToCents(rounded), rounded
}

func epayCheckoutNameFromCents(cents int64, moneyType string) string {
	charged := decimal.NewFromInt(cents).Div(decimal.NewFromInt(topUpCentsPerUnit))
	if !strings.EqualFold(moneyType, "USD") && operation_setting.Price > 0 {
		charged = charged.Div(decimal.NewFromFloat(operation_setting.Price))
	}
	return "Nocto Top-up $" + charged.StringFixed(2)
}
