package service

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"math"
	"sort"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"gorm.io/gorm"
)

type StatementCapabilityItem struct {
	CapabilityID   string            `json:"capability_id"`
	Name           string            `json:"name"`
	NameI18n       map[string]string `json:"name_i18n,omitempty"`
	Calls          int               `json:"calls"`
	Success        int               `json:"success"`
	Failed         int               `json:"failed"`
	Pending        int               `json:"pending"`
	BilledQuantity float64           `json:"billed_quantity"`
	Unit           string            `json:"unit"`
	ConsumeQuota   int               `json:"consume_quota"`
	RefundQuota    int               `json:"refund_quota"`
	NetQuota       int               `json:"net_quota"`
	UnitPrice      float64           `json:"unit_price,omitempty"`
	Tier           string            `json:"tier,omitempty"`
}

type StatementDailyPoint struct {
	Date         string `json:"date"`
	ConsumeQuota int    `json:"consume_quota"`
}

type StatementLedgerLine struct {
	Date         string `json:"date"`
	Type         string `json:"type"`
	Description  string `json:"description"`
	AmountQuota  int    `json:"amount_quota"`
	BalanceQuota int    `json:"balance_quota"`
}

type StatementPayload struct {
	Items      []StatementCapabilityItem `json:"items"`
	Daily      []StatementDailyPoint     `json:"daily"`
	Ledger     []StatementLedgerLine     `json:"ledger"`
	TopupCount int                       `json:"topup_count"`
}

type StatementView struct {
	Month           string                    `json:"month"`
	Timezone        string                    `json:"timezone"`
	Currency        string                    `json:"currency"`
	Status          string                    `json:"status"`
	StatementNo     string                    `json:"statement_no"`
	AsOf            string                    `json:"as_of"`
	PeriodStart     string                    `json:"period_start"`
	PeriodEnd       string                    `json:"period_end"`
	DisputeDeadline string                    `json:"dispute_deadline,omitempty"`
	DisputeOpen     bool                      `json:"dispute_open"`
	DisputeExpired  bool                      `json:"dispute_expired"`
	TicketNo        string                    `json:"ticket_no,omitempty"`
	QuotaPerUnit    float64                   `json:"quota_per_unit"`
	OpeningQuota    int                       `json:"opening_quota"`
	TopupQuota      int                       `json:"topup_quota"`
	ConsumeQuota    int                       `json:"consume_quota"`
	RefundQuota     int                       `json:"refund_quota"`
	AdjustmentQuota int                       `json:"adjustment_quota"`
	ClosingQuota    int                       `json:"closing_quota"`
	Items           []StatementCapabilityItem `json:"items"`
	Daily           []StatementDailyPoint     `json:"daily"`
	Ledger          []StatementLedgerLine     `json:"ledger,omitempty"`
	TopupCount      int                       `json:"topup_count"`
	AccountName     string                    `json:"account_name,omitempty"`
	AccountEmail    string                    `json:"account_email,omitempty"`
	AccountPublicID string                    `json:"account_public_id,omitempty"`
	UserID          int                       `json:"user_id,omitempty"`
	Sample          bool                      `json:"sample,omitempty"`
	SettledAt       string                    `json:"settled_at,omitempty"`
	SnapshotAt      string                    `json:"snapshot_at,omitempty"`
	TopupCaption    string                    `json:"topup_caption,omitempty"`
}

func quotaToUSD(quota int, quotaPerUnit float64) string {
	if quotaPerUnit <= 0 {
		quotaPerUnit = common.QuotaPerUnit
	}
	return fmt.Sprintf("%.4f", float64(quota)/quotaPerUnit)
}

func StatementUSD(quota int, quotaPerUnit float64) string {
	return quotaToUSD(quota, quotaPerUnit)
}

func LoadStatementView(userID int, month, lang string, liveNow time.Time) (*StatementView, error) {
	start, end, err := model.ParseStatementMonth(month)
	if err != nil {
		return nil, err
	}
	now := liveNow.UTC()
	current := model.CurrentStatementMonth(now)
	if month > current {
		return nil, gorm.ErrRecordNotFound
	}

	existed, err := userExistedDuringStatementMonth(userID, end)
	if err != nil {
		return nil, err
	}
	if !existed {
		return nil, gorm.ErrRecordNotFound
	}

	if month < current {
		snap, err := model.GetStatementByUserMonth(userID, month)
		if err != nil {
			return nil, err
		}
		if snap != nil {
			return statementViewFromSnapshot(snap, lang, now)
		}
	}
	return computeLiveStatement(userID, month, start, end, lang, now)
}

// userExistedDuringStatementMonth is true when the account was created before
// the statement month ended (UTC). A missing created_at is treated as existing
// so legacy rows keep their statements.
func userExistedDuringStatementMonth(userID int, periodEnd time.Time) (bool, error) {
	user, err := model.GetUserById(userID, false)
	if err != nil {
		return false, err
	}
	if user == nil || user.Id == 0 {
		return false, gorm.ErrRecordNotFound
	}
	if user.CreatedAt <= 0 {
		return true, nil
	}
	return user.CreatedAt < periodEnd.Unix(), nil
}

func userStatementCreationMonth(userID int) (string, error) {
	user, err := model.GetUserById(userID, false)
	if err != nil {
		return "", err
	}
	if user == nil || user.CreatedAt <= 0 {
		return "", nil
	}
	return time.Unix(user.CreatedAt, 0).UTC().Format("2006-01"), nil
}

func statementViewFromSnapshot(snap *model.MonthlyBillingStatement, lang string, now time.Time) (*StatementView, error) {
	payload := StatementPayload{}
	if err := common.UnmarshalJsonStr(snap.Payload, &payload); err != nil {
		return nil, err
	}
	localizeStatementItems(payload.Items, lang)
	view := &StatementView{
		Month:           snap.Month,
		Timezone:        snap.Timezone,
		Currency:        snap.Currency,
		Status:          snap.Status,
		StatementNo:     snap.StatementNo,
		AsOf:            time.Unix(snap.ClosedAt, 0).UTC().Format(time.RFC3339),
		PeriodStart:     time.Unix(snap.PeriodStart, 0).UTC().Format(time.RFC3339),
		PeriodEnd:       time.Unix(snap.PeriodEnd, 0).UTC().Format(time.RFC3339),
		DisputeDeadline: time.Unix(snap.EffectiveDisputeDeadline(), 0).UTC().Format("2006-01-02 15:04"),
		QuotaPerUnit:    snap.QuotaPerUnit,
		OpeningQuota:    snap.OpeningQuota,
		TopupQuota:      snap.TopupQuota,
		ConsumeQuota:    snap.ConsumeQuota,
		RefundQuota:     snap.RefundQuota,
		AdjustmentQuota: snap.AdjustmentQuota,
		ClosingQuota:    snap.ClosingQuota,
		Items:           payload.Items,
		Daily:           payload.Daily,
		Ledger:          payload.Ledger,
		TopupCount:      payload.TopupCount,
		UserID:          snap.UserID,
		SettledAt:       time.Unix(snap.PeriodEnd, 0).UTC().Format("2006-01-02 15:04") + " (UTC)",
		SnapshotAt:      time.Unix(snap.ClosedAt, 0).UTC().Format("2006-01-02 15:04") + " (UTC)",
	}
	if snap.Status == model.StatementStatusDisputed {
		if open, _ := model.GetOpenDisputeForStatement(snap.ID); open != nil {
			view.TicketNo = open.TicketNo
			view.DisputeOpen = true
		}
	}
	view.DisputeExpired = now.Unix() >= snap.EffectiveDisputeDeadline()
	if view.Status == model.StatementStatusInProgress {
		view.Status = model.StatementStatusSettled
	}
	return view, nil
}

func computeLiveStatement(userID int, month string, start, end time.Time, lang string, now time.Time) (*StatementView, error) {
	quotaPerUnit := common.QuotaPerUnit
	opening, err := statementOpeningQuota(userID, month, start)
	if err != nil {
		return nil, err
	}
	rows, err := model.ListWalletLedger(userID, start.Unix(), end.Unix())
	if err != nil {
		return nil, err
	}
	payload, totals := aggregateLedger(userID, rows, start, end, lang)
	closing := opening + totals.topup - totals.consume + totals.refund + totals.adjust
	if month == model.CurrentStatementMonth(now) {
		if live, liveErr := model.GetUserQuota(userID, false); liveErr == nil {
			closing = live
		}
	}
	status := model.StatementStatusInProgress
	view := &StatementView{
		Month:           month,
		Timezone:        "UTC",
		Currency:        "USD",
		Status:          status,
		StatementNo:     model.FormatStatementNo(month, userID),
		AsOf:            now.Format(time.RFC3339),
		PeriodStart:     start.Format(time.RFC3339),
		PeriodEnd:       end.Format(time.RFC3339),
		QuotaPerUnit:    quotaPerUnit,
		OpeningQuota:    opening,
		TopupQuota:      totals.topup,
		ConsumeQuota:    totals.consume,
		RefundQuota:     totals.refund,
		AdjustmentQuota: totals.adjust,
		ClosingQuota:    closing,
		Items:           payload.Items,
		Daily:           payload.Daily,
		Ledger:          payload.Ledger,
		TopupCount:      payload.TopupCount,
		UserID:          userID,
	}
	return view, nil
}

type ledgerTotals struct {
	topup, consume, refund, adjust, topupCount int
}

func statementOpeningQuota(userID int, month string, start time.Time) (int, error) {
	prev := start.AddDate(0, -1, 0).Format("2006-01")
	if snap, err := model.GetStatementByUserMonth(userID, prev); err != nil {
		return 0, err
	} else if snap != nil {
		return snap.ClosingQuota, nil
	}
	if quota, ok, err := model.WalletBaselineQuota(userID); err != nil {
		return 0, err
	} else if ok {
		// If the baseline was recorded during this month, opening is the baseline
		// balance; later months without a snapshot fall back to live reconstruction.
		return quota, nil
	}
	var first model.WalletLedger
	err := model.DB.Where("user_id = ? AND created_at < ?", userID, start.Unix()).
		Order("created_at DESC, id DESC").First(&first).Error
	if err == nil {
		return first.BalanceAfter, nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return 0, err
	}
	// No earlier snapshot, baseline, or ledger row: the wallet started at 0.
	// Live quota is the current balance, not the opening of a past month.
	return 0, nil
}

func aggregateLedger(userID int, rows []model.WalletLedger, start, end time.Time, lang string) (StatementPayload, ledgerTotals) {
	caps := map[string]*StatementCapabilityItem{}
	dailyMap := map[string]int{}
	var totals ledgerTotals
	ledger := make([]StatementLedgerLine, 0, len(rows)+2)
	days := int(end.Sub(start).Hours() / 24)
	for i := 0; i < days; i++ {
		day := start.AddDate(0, 0, i).Format("2006-01-02")
		dailyMap[day] = 0
	}

	for _, row := range rows {
		if row.EventType == model.LedgerEventBaseline {
			continue
		}
		switch row.EventType {
		case model.LedgerEventTopup, model.LedgerEventRedemption:
			if row.Amount > 0 {
				totals.topup += row.Amount
				totals.topupCount++
			} else {
				totals.adjust += row.Amount
			}
		case model.LedgerEventAdminAdd, model.LedgerEventAdminSubtract, model.LedgerEventAdminOverride:
			totals.adjust += row.Amount
		case model.LedgerEventReserve, model.LedgerEventConsume, model.LedgerEventOtherDebit:
			if row.Amount < 0 {
				totals.consume += -row.Amount
				day := time.Unix(row.CreatedAt, 0).UTC().Format("2006-01-02")
				dailyMap[day] += -row.Amount
				item := capabilityBucket(caps, row.CapabilityID)
				item.ConsumeQuota += -row.Amount
				if row.EventType != model.LedgerEventOtherDebit {
					item.Calls++
					item.Success++
				}
				if row.BillingQuantity > 0 {
					item.BilledQuantity += row.BillingQuantity
				} else if row.EventType != model.LedgerEventOtherDebit {
					item.BilledQuantity++
					if item.Unit == "" {
						item.Unit = "call"
					}
				}
				if row.BillingUnit != "" {
					item.Unit = row.BillingUnit
				}
				if row.UnitPrice > 0 {
					item.UnitPrice = row.UnitPrice
				}
			} else {
				totals.adjust += row.Amount
			}
		case model.LedgerEventRefund, model.LedgerEventReserveRelease:
			if row.Amount > 0 {
				totals.refund += row.Amount
				item := capabilityBucket(caps, row.CapabilityID)
				item.RefundQuota += row.Amount
			} else {
				totals.adjust += row.Amount
			}
		default:
			totals.adjust += row.Amount
		}
		ledger = append(ledger, StatementLedgerLine{
			Date:         time.Unix(row.CreatedAt, 0).UTC().Format("2006-01-02"),
			Type:         row.EventType,
			Description:  row.Note,
			AmountQuota:  row.Amount,
			BalanceQuota: row.BalanceAfter,
		})
	}

	enrichCapabilityStats(userID, caps, start, end)
	items := make([]StatementCapabilityItem, 0, len(caps))
	for _, item := range caps {
		item.NetQuota = item.ConsumeQuota - item.RefundQuota
		if item.Unit == "" {
			item.Unit = "call"
		}
		items = append(items, *item)
	}
	sort.Slice(items, func(i, j int) bool { return items[i].CapabilityID < items[j].CapabilityID })
	localizeStatementItems(items, lang)

	daily := make([]StatementDailyPoint, 0, days)
	for i := 0; i < days; i++ {
		day := start.AddDate(0, 0, i).Format("2006-01-02")
		daily = append(daily, StatementDailyPoint{Date: day, ConsumeQuota: dailyMap[day]})
	}
	return StatementPayload{Items: items, Daily: daily, Ledger: ledger, TopupCount: totals.topupCount}, totals
}

func capabilityBucket(caps map[string]*StatementCapabilityItem, capabilityID string) *StatementCapabilityItem {
	id := strings.TrimSpace(capabilityID)
	if id == "" || strings.Contains(id, "/") {
		id = "other"
	}
	if item, ok := caps[id]; ok {
		return item
	}
	item := &StatementCapabilityItem{CapabilityID: id, Unit: "call"}
	caps[id] = item
	return item
}

func localizeStatementItems(items []StatementCapabilityItem, lang string) {
	for i := range items {
		if items[i].CapabilityID == "other" {
			if strings.HasPrefix(strings.ToLower(lang), "zh") {
				items[i].Name = "其他"
			} else {
				items[i].Name = "Other"
			}
			continue
		}
		if items[i].Name != "" && lang == "" {
			continue
		}
		cap, err := getCapabilityAny(items[i].CapabilityID)
		if err != nil || cap == nil {
			if items[i].Name == "" {
				items[i].Name = items[i].CapabilityID
			}
			continue
		}
		items[i].Name = model.CapabilityLocaleText(cap.NameI18n, lang)
		if items[i].Name == "" {
			items[i].Name = cap.PublicID
		}
		if cap.BillingMode == model.CapabilityBillingPerSecond {
			items[i].Unit = "second"
		} else if cap.BillingMode == model.CapabilityBillingPerToken {
			items[i].Unit = "token"
		} else if items[i].Unit == "" {
			items[i].Unit = "call"
		}
		if items[i].UnitPrice == 0 {
			items[i].UnitPrice = cap.PricePerUnit
		}
	}
}

func getCapabilityAny(publicID string) (*model.Capability, error) {
	var capability model.Capability
	err := model.DB.Where("public_id = ?", publicID).First(&capability).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	return &capability, err
}

func enrichCapabilityStats(userID int, caps map[string]*StatementCapabilityItem, start, end time.Time) {
	if len(caps) == 0 || userID <= 0 {
		return
	}
	type logRow struct {
		Type      int
		ModelName string
		RequestId string
		Other     string
	}
	var logs []logRow
	if model.LOG_DB != nil {
		_ = model.LOG_DB.Table("logs").
			Select("type, model_name, request_id, other").
			Where("user_id = ? AND created_at >= ? AND created_at < ? AND type IN ?", userID, start.Unix(), end.Unix(), []int{model.LogTypeConsume, model.LogTypeError, model.LogTypeRefund}).
			Find(&logs).Error
	}

	seenCall := map[string]struct{}{}
	seenFail := map[string]struct{}{}
	for _, row := range logs {
		id := strings.TrimSpace(row.ModelName)
		if id == "" || strings.Contains(id, "/") {
			id = "other"
		}
		item, ok := caps[id]
		if !ok {
			continue
		}
		key := id + ":" + row.RequestId
		if row.RequestId == "" {
			key = id + ":" + row.Other
		}
		switch row.Type {
		case model.LogTypeError:
			if _, exists := seenFail[key]; !exists {
				seenFail[key] = struct{}{}
				item.Failed++
				if item.Success > 0 {
					item.Success--
				}
			}
		case model.LogTypeConsume:
			if _, exists := seenCall[key]; !exists {
				seenCall[key] = struct{}{}
			}
		}
	}

	var tasks []model.Task
	_ = model.DB.Where("user_id = ? AND created_at >= ? AND created_at < ?", userID, start.Unix(), end.Unix()).Find(&tasks).Error
	pendingByCap := map[string]int{}
	successByCap := map[string]int{}
	failByCap := map[string]int{}
	qtyByCap := map[string]float64{}
	unitByCap := map[string]string{}
	callsByCap := map[string]int{}
	for i := range tasks {
		id := taskCapabilityID(&tasks[i])
		if id == "" || strings.Contains(id, "/") {
			id = "other"
		}
		callsByCap[id]++
		switch tasks[i].Status {
		case model.TaskStatusSuccess:
			successByCap[id]++
		case model.TaskStatusFailure:
			failByCap[id]++
		default:
			pendingByCap[id]++
		}
		if tasks[i].PrivateData.BillingContext != nil && tasks[i].PrivateData.BillingContext.CapabilityBilling != nil {
			snap := tasks[i].PrivateData.BillingContext.CapabilityBilling
			if snap.Seconds > 0 {
				qtyByCap[id] += snap.Seconds
				unitByCap[id] = "second"
			} else {
				qtyByCap[id]++
				if unitByCap[id] == "" {
					unitByCap[id] = "call"
				}
			}
		}
	}
	for id, item := range caps {
		if callsByCap[id] > 0 {
			item.Calls = callsByCap[id]
			item.Success = successByCap[id]
			item.Failed = failByCap[id]
			item.Pending = pendingByCap[id]
		}
		if qtyByCap[id] > 0 {
			item.BilledQuantity = qtyByCap[id]
		}
		if unitByCap[id] != "" {
			item.Unit = unitByCap[id]
		}
	}
}

func statementChecksum(view *StatementView) string {
	raw, _ := common.Marshal(view)
	sum := sha256.Sum256(raw)
	return hex.EncodeToString(sum[:])
}

func SettleStatementMonth(month string, now time.Time) (int, error) {
	return settleStatementMonth(month, now, false)
}

func RegenerateStatementMonth(month string, now time.Time) (int, error) {
	return settleStatementMonth(month, now, true)
}

func settleStatementMonth(month string, now time.Time, regenerate bool) (int, error) {
	start, end, err := model.ParseStatementMonth(month)
	if err != nil {
		return 0, err
	}
	if err := model.FlushBatchUpdate(context.Background()); err != nil {
		common.SysError(common.LogText("statement settlement flush failed: %s", err.Error()))
	}
	ids, err := model.ListEnabledUserIDs()
	if err != nil {
		return 0, err
	}
	created := 0
	for _, userID := range ids {
		existing, err := model.GetStatementByUserMonth(userID, month)
		if err != nil {
			return created, err
		}
		if existing != nil && !regenerate {
			continue
		}
		existed, existErr := userExistedDuringStatementMonth(userID, end)
		if existErr != nil {
			common.SysError(common.LogText("statement user lookup failed for user %d month %s: %s", userID, month, existErr.Error()))
			continue
		}
		if !existed {
			continue
		}
		view, err := computeLiveStatement(userID, month, start, end, "zh-TW", now)
		if err != nil {
			common.SysError(common.LogText("statement compute failed for user %d month %s: %s", userID, month, err.Error()))
			continue
		}
		live, liveErr := model.GetUserQuota(userID, true)
		if liveErr == nil && live != view.ClosingQuota {
			common.SysError(common.LogText("statement balance mismatch user %d month %s snapshot %d ledger-close %d live %d", userID, month, view.ClosingQuota, view.ClosingQuota, live))
			// Keep the ledger equation; do not rewrite amounts to match a drifted wallet.
		}
		closedAt := now.UTC().Unix()
		if existing != nil && existing.ClosedAt > 0 {
			closedAt = existing.ClosedAt
		}
		deadline := model.StatementDisputeDeadline(time.Unix(closedAt, 0).UTC())
		view.DisputeDeadline = time.Unix(deadline, 0).UTC().Format("2006-01-02 15:04")
		payload, err := common.Marshal(StatementPayload{Items: view.Items, Daily: view.Daily, Ledger: view.Ledger, TopupCount: view.TopupCount})
		if err != nil {
			return created, err
		}
		row := &model.MonthlyBillingStatement{
			UserID:          userID,
			Month:           month,
			Timezone:        "UTC",
			PeriodStart:     start.Unix(),
			PeriodEnd:       end.Unix(),
			Currency:        "USD",
			QuotaPerUnit:    view.QuotaPerUnit,
			OpeningQuota:    view.OpeningQuota,
			TopupQuota:      view.TopupQuota,
			ConsumeQuota:    view.ConsumeQuota,
			RefundQuota:     view.RefundQuota,
			AdjustmentQuota: view.AdjustmentQuota,
			ClosingQuota:    view.ClosingQuota,
			Payload:         string(payload),
			Status:          model.StatementStatusSettled,
			DisputeDeadline: deadline,
			SchemaVersion:   model.StatementSchemaVersion,
			ClosedAt:        closedAt,
			Checksum:        statementChecksum(view),
			StatementNo:     model.FormatStatementNo(month, userID),
		}
		if existing != nil {
			row.ID = existing.ID
			row.Status = existing.Status
			row.StatementNo = existing.StatementNo
			if err := model.UpdateStatementSnapshot(row); err != nil {
				return created, err
			}
			created++
			continue
		}
		inserted, err := model.InsertStatementIgnoreConflict(row)
		if err != nil {
			return created, err
		}
		if inserted {
			created++
			if !regenerate {
				statementReadyEmailDispatch(userID, view)
			}
		}
	}
	return created, nil
}

func ListStatementMonthsForUser(userID int, now time.Time) ([]map[string]any, error) {
	current := model.CurrentStatementMonth(now)
	createdMonth, err := userStatementCreationMonth(userID)
	if err != nil {
		return nil, err
	}
	snaps, err := model.ListUserStatementMonths(userID)
	if err != nil {
		return nil, err
	}
	seen := map[string]struct{}{}
	out := make([]map[string]any, 0, len(snaps)+1)
	if createdMonth == "" || current >= createdMonth {
		out = append(out, map[string]any{"month": current, "status": model.StatementStatusInProgress})
		seen[current] = struct{}{}
	}
	for _, snap := range snaps {
		if _, ok := seen[snap.Month]; ok {
			continue
		}
		if createdMonth != "" && snap.Month < createdMonth {
			continue
		}
		out = append(out, map[string]any{
			"month":            snap.Month,
			"status":           snap.Status,
			"statement_no":     snap.StatementNo,
			"dispute_deadline": snap.EffectiveDisputeDeadline(),
		})
		seen[snap.Month] = struct{}{}
	}
	return out, nil
}

// statementReadyEmailDispatch sends the statement-ready email. Tests replace
// it so settlement can assert whether a message would be sent.
var statementReadyEmailDispatch = func(userID int, view *StatementView) {
	go SendStatementReadyEmail(userID, view)
}

func absInt(v int) int {
	return int(math.Abs(float64(v)))
}
