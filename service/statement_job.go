package service

import (
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
)

const monthlyStatementLockType = "monthly_statement"

// StartMonthlyStatementSettler settles the previous UTC month at 00:00 UTC on
// the 1st. A DB lease keeps multiple replicas from writing duplicate snapshots.
func StartMonthlyStatementSettler() {
	go func() {
		trySettlePreviousMonth()
		for {
			now := time.Now().UTC()
			next := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.UTC)
			if !now.Before(next) {
				next = next.AddDate(0, 1, 0)
			}
			timer := time.NewTimer(time.Until(next) + 2*time.Second)
			<-timer.C
			trySettlePreviousMonth()
		}
	}()
}

func trySettlePreviousMonth() {
	now := time.Now().UTC()
	month := model.PreviousStatementMonth(now)
	ok, err := acquireMonthlyStatementLock(month)
	if err != nil {
		common.SysError(common.LogText("monthly statement lock failed: %s", err.Error()))
		return
	}
	if !ok {
		return
	}
	// Existing snapshots are left unchanged, so a restart does not email a user twice.
	created, err := SettleStatementMonth(month, now)
	if err != nil {
		common.SysError(common.LogText("monthly statement settlement failed for %s: %s", month, err.Error()))
		return
	}
	common.SysLog(common.LogText("monthly statement settlement finished for %s, created %d", month, created))
}

func acquireMonthlyStatementLock(month string) (bool, error) {
	now := common.GetTimestamp()
	lockUntil := now + 30*60
	lock := &model.SystemTaskLock{
		Type:        monthlyStatementLockType,
		TaskID:      month,
		LockedBy:    "statement-settler",
		LockedUntil: lockUntil,
		UpdatedAt:   now,
	}
	if err := model.DB.Create(lock).Error; err == nil {
		return true, nil
	}
	var existing model.SystemTaskLock
	if err := model.DB.Where("type = ?", monthlyStatementLockType).First(&existing).Error; err != nil {
		return false, err
	}
	if existing.LockedUntil >= now && existing.TaskID == month {
		return false, nil
	}
	result := model.DB.Model(&model.SystemTaskLock{}).
		Where("type = ? AND locked_until < ?", monthlyStatementLockType, now).
		Updates(map[string]any{
			"task_id":      month,
			"locked_by":    "statement-settler",
			"locked_until": lockUntil,
			"updated_at":   now,
		})
	return result.RowsAffected == 1, result.Error
}
