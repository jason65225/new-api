package model

import (
	"errors"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"gorm.io/gorm"
)

const (
	LedgerEventBaseline       = "baseline"
	LedgerEventTopup          = "topup"
	LedgerEventRedemption     = "redemption"
	LedgerEventAdminAdd       = "admin_add"
	LedgerEventAdminSubtract  = "admin_subtract"
	LedgerEventAdminOverride  = "admin_override"
	LedgerEventConsume        = "consume"
	LedgerEventReserve        = "reserve"
	LedgerEventReserveRelease = "reserve_release"
	LedgerEventRefund         = "refund"
	LedgerEventRegisterReward = "register_reward"
	LedgerEventInviteeReward  = "invitee_reward"
	LedgerEventCheckinReward  = "checkin_reward"
	LedgerEventAffTransfer    = "aff_transfer"
	LedgerEventSubscription   = "subscription"
	LedgerEventOtherCredit    = "other_credit"
	LedgerEventOtherDebit     = "other_debit"
)

// WalletLedger is an append-only record of every wallet balance change.
type WalletLedger struct {
	ID              int64   `json:"id" gorm:"primaryKey"`
	UserID          int     `json:"user_id" gorm:"index:idx_wallet_ledger_user_time,priority:1;not null"`
	CreatedAt       int64   `json:"created_at" gorm:"bigint;index:idx_wallet_ledger_user_time,priority:2;not null"`
	EventType       string  `json:"event_type" gorm:"size:32;index;not null"`
	Amount          int     `json:"amount" gorm:"not null"`
	BalanceBefore   int     `json:"balance_before" gorm:"not null"`
	BalanceAfter    int     `json:"balance_after" gorm:"not null"`
	CapabilityID    string  `json:"capability_id" gorm:"size:128;index"`
	RequestID       string  `json:"request_id" gorm:"size:64;index"`
	TaskID          string  `json:"task_id" gorm:"size:64;index"`
	BillingQuantity float64 `json:"billing_quantity"`
	BillingUnit     string  `json:"billing_unit" gorm:"size:16"`
	UnitPrice       float64 `json:"unit_price"`
	RefType         string  `json:"ref_type" gorm:"size:32"`
	RefID           string  `json:"ref_id" gorm:"size:64"`
	IdempotencyKey  string  `json:"idempotency_key" gorm:"size:128;uniqueIndex"`
	Note            string  `json:"note" gorm:"size:255"`
}

func (WalletLedger) TableName() string { return "wallet_ledger" }

// WalletLedgerMeta is optional context attached to a balance change.
type WalletLedgerMeta struct {
	EventType       string
	CapabilityID    string
	RequestID       string
	TaskID          string
	BillingQuantity float64
	BillingUnit     string
	UnitPrice       float64
	RefType         string
	RefID           string
	IdempotencyKey  string
	Note            string
}

func RecordWalletLedger(tx *gorm.DB, userID, amount, before, after int, meta WalletLedgerMeta) {
	if userID <= 0 {
		return
	}
	if amount == 0 && strings.TrimSpace(meta.EventType) != LedgerEventBaseline {
		return
	}
	if tx == nil {
		tx = DB
	}
	if tx == nil {
		return
	}
	eventType := strings.TrimSpace(meta.EventType)
	if eventType == "" {
		if amount > 0 {
			eventType = LedgerEventOtherCredit
		} else {
			eventType = LedgerEventOtherDebit
		}
	}
	key := strings.TrimSpace(meta.IdempotencyKey)
	if key == "" {
		key = eventType + ":" + common.GetUUID()
	}
	entry := WalletLedger{
		UserID:          userID,
		CreatedAt:       common.GetTimestamp(),
		EventType:       eventType,
		Amount:          amount,
		BalanceBefore:   before,
		BalanceAfter:    after,
		CapabilityID:    strings.TrimSpace(meta.CapabilityID),
		RequestID:       strings.TrimSpace(meta.RequestID),
		TaskID:          strings.TrimSpace(meta.TaskID),
		BillingQuantity: meta.BillingQuantity,
		BillingUnit:     strings.TrimSpace(meta.BillingUnit),
		UnitPrice:       meta.UnitPrice,
		RefType:         strings.TrimSpace(meta.RefType),
		RefID:           strings.TrimSpace(meta.RefID),
		IdempotencyKey:  key,
		Note:            strings.TrimSpace(meta.Note),
	}
	if err := tx.Create(&entry).Error; err != nil {
		if isDuplicateKeyError(err) {
			return
		}
		common.SysError(common.LogText("failed to write wallet ledger for user %d: %s", userID, err.Error()))
	}
}

func RecordWalletLedgerAfterChange(userID, amount int, meta WalletLedgerMeta) {
	if userID <= 0 || amount == 0 {
		return
	}
	after, err := GetUserQuota(userID, !(common.RedisEnabled || common.BatchUpdateEnabled))
	if err != nil {
		after, _ = GetUserQuota(userID, true)
	}
	RecordWalletLedger(DB, userID, amount, after-amount, after, meta)
}

func RecordWalletLedgerTx(tx *gorm.DB, userID, amount, before int, meta WalletLedgerMeta) {
	RecordWalletLedger(tx, userID, amount, before, before+amount, meta)
}

func ListWalletLedger(userID int, start, end int64) ([]WalletLedger, error) {
	var rows []WalletLedger
	tx := DB.Where("user_id = ? AND created_at >= ? AND created_at < ?", userID, start, end).
		Order("created_at ASC, id ASC")
	if err := tx.Find(&rows).Error; err != nil {
		return nil, err
	}
	return rows, nil
}

func EnsureWalletBaselines() error {
	if DB == nil {
		return nil
	}
	var users []User
	if err := DB.Select("id", "quota").Find(&users).Error; err != nil {
		return err
	}
	now := common.GetTimestamp()
	for i := range users {
		var count int64
		if err := DB.Model(&WalletLedger{}).Where("user_id = ?", users[i].Id).Count(&count).Error; err != nil {
			return err
		}
		if count > 0 {
			continue
		}
		entry := WalletLedger{
			UserID:         users[i].Id,
			CreatedAt:      now,
			EventType:      LedgerEventBaseline,
			Amount:         0,
			BalanceBefore:  users[i].Quota,
			BalanceAfter:   users[i].Quota,
			IdempotencyKey: "baseline:" + itoa(users[i].Id),
			Note:           "opening baseline at ledger go-live",
		}
		if err := DB.Create(&entry).Error; err != nil && !isDuplicateKeyError(err) {
			return err
		}
	}
	return nil
}

func WalletBaselineQuota(userID int) (int, bool, error) {
	var entry WalletLedger
	err := DB.Where("user_id = ? AND event_type = ?", userID, LedgerEventBaseline).
		Order("id ASC").First(&entry).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return 0, false, nil
	}
	if err != nil {
		return 0, false, err
	}
	return entry.BalanceAfter, true, nil
}

func itoa(v int) string {
	if v == 0 {
		return "0"
	}
	neg := v < 0
	if neg {
		v = -v
	}
	var buf [20]byte
	i := len(buf)
	for v > 0 {
		i--
		buf[i] = byte('0' + v%10)
		v /= 10
	}
	if neg {
		i--
		buf[i] = '-'
	}
	return string(buf[i:])
}

func isDuplicateKeyError(err error) bool {
	if err == nil {
		return false
	}
	msg := strings.ToLower(err.Error())
	return strings.Contains(msg, "duplicate") || strings.Contains(msg, "unique")
}
