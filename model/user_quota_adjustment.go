package model

import (
	"errors"
	"strconv"

	"github.com/QuantumNous/new-api/common"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

var (
	ErrInvalidUserQuotaAdjustment = errors.New("invalid user quota adjustment")
	ErrUserQuotaPermission        = errors.New("cannot adjust quota for this user role")
)

// UserQuotaAdjustment is the immutable database snapshot of a committed manual
// adjustment. Pending relay deductions in the quota cache are not part of it.
type UserQuotaAdjustment struct {
	UserID   int
	Username string
	Before   int
	After    int
}

// ApplyDisputeQuotaAdjustment credits or debits the wallet once for a dispute.
// A repeated call with the same dispute id leaves the balance unchanged.
func ApplyDisputeQuotaAdjustment(userID, operatorRole, delta int, disputeID int64, note string) error {
	if userID <= 0 || delta == 0 || disputeID <= 0 {
		return ErrInvalidUserQuotaAdjustment
	}
	if delta > common.MaxWalletQuota || delta < -common.MaxWalletQuota {
		return ErrWalletQuotaLimitExceeded
	}
	key := "statement-dispute-adjust:" + strconv.FormatInt(disputeID, 10)
	var existing WalletLedger
	err := DB.Where("idempotency_key = ?", key).First(&existing).Error
	if err == nil {
		return nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return err
	}

	var before, after int
	err = DB.Transaction(func(tx *gorm.DB) error {
		var user User
		if err := lockForUpdate(tx).First(&user, userID).Error; err != nil {
			return err
		}
		if operatorRole != common.RoleRootUser && operatorRole <= user.Role {
			return ErrUserQuotaPermission
		}
		next, convErr := common.WalletQuotaFromDecimalStrict(decimal.NewFromInt(int64(user.Quota)).Add(decimal.NewFromInt(int64(delta))))
		if convErr != nil {
			return ErrWalletQuotaLimitExceeded
		}
		result := tx.Model(&User{}).Where("id = ?", userID).Update("quota", next)
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected != 1 {
			return gorm.ErrRecordNotFound
		}
		eventType := LedgerEventAdminAdd
		if delta < 0 {
			eventType = LedgerEventAdminSubtract
		}
		RecordWalletLedgerTx(tx, user.Id, delta, user.Quota, WalletLedgerMeta{
			EventType:      eventType,
			RefType:        "statement_dispute",
			RefID:          strconv.FormatInt(disputeID, 10),
			IdempotencyKey: key,
			Note:           note,
		})
		before, after = user.Quota, next
		return nil
	})
	if err != nil {
		return err
	}
	delta64 := int64(after) - int64(before)
	if delta64 != 0 {
		if cacheErr := cacheIncrUserQuota(userID, delta64); cacheErr != nil {
			common.SysError(common.LogText("failed to sync dispute quota adjustment for user %d: %s", userID, cacheErr))
		}
		if delta64 > 0 {
			rearmWalletQuotaReminderIfRecovered(userID)
		}
	}
	return nil
}

func AdjustUserQuota(userID, operatorRole int, mode string, value int, reason string) (*UserQuotaAdjustment, error) {
	if userID <= 0 || (mode != "add" && mode != "subtract" && mode != "override") {
		return nil, ErrInvalidUserQuotaAdjustment
	}
	if mode != "override" && value <= 0 {
		return nil, ErrInvalidUserQuotaAdjustment
	}
	if value > common.MaxWalletQuota || value < -common.MaxWalletQuota {
		return nil, ErrWalletQuotaLimitExceeded
	}

	var adjustment UserQuotaAdjustment
	err := DB.Transaction(func(tx *gorm.DB) error {
		var user User
		if err := lockForUpdate(tx).First(&user, userID).Error; err != nil {
			return err
		}
		if operatorRole != common.RoleRootUser && operatorRole <= user.Role {
			return ErrUserQuotaPermission
		}
		if user.Quota > common.MaxWalletQuota || user.Quota < -common.MaxWalletQuota {
			return ErrWalletQuotaLimitExceeded
		}
		quota := decimal.NewFromInt(int64(value))
		switch mode {
		case "add":
			quota = decimal.NewFromInt(int64(user.Quota)).Add(quota)
		case "subtract":
			quota = decimal.NewFromInt(int64(user.Quota)).Sub(quota)
		}
		after, err := common.WalletQuotaFromDecimalStrict(quota)
		if err != nil {
			return ErrWalletQuotaLimitExceeded
		}
		// An unchanged override is a successful operation, including on MySQL
		// configurations that count only changed rows in RowsAffected.
		if after != user.Quota {
			result := tx.Model(&User{}).Where("id = ?", userID).Update("quota", after)
			if result.Error != nil {
				return result.Error
			}
			if result.RowsAffected != 1 {
				return gorm.ErrRecordNotFound
			}
		}
		adjustment = UserQuotaAdjustment{UserID: user.Id, Username: user.Username, Before: user.Quota, After: after}
		if after != user.Quota {
			eventType := LedgerEventAdminOverride
			switch mode {
			case "add":
				eventType = LedgerEventAdminAdd
			case "subtract":
				eventType = LedgerEventAdminSubtract
			}
			RecordWalletLedgerTx(tx, user.Id, after-user.Quota, user.Quota, WalletLedgerMeta{EventType: eventType, RefType: "admin", Note: reason})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	// Apply only the committed difference, preserving outstanding reservations.
	// Both balances are bounded above, so their difference fits in int64.
	delta := int64(adjustment.After) - int64(adjustment.Before)
	if delta != 0 {
		if err := cacheIncrUserQuota(userID, delta); err != nil {
			common.SysError(common.LogText("failed to sync manual quota adjustment for user %d: %s", userID, err))
		}
		if delta > 0 {
			rearmWalletQuotaReminderIfRecovered(userID)
		}
	}
	return &adjustment, nil
}
