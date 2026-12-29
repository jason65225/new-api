package service

import (
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

func setupStatementTestDB(t *testing.T) {
	t.Helper()
	previousDB := model.DB
	previousLogDB := model.LOG_DB
	previousRedis := common.RedisEnabled
	previousMemory := common.MemoryCacheEnabled
	database, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	require.NoError(t, err)
	sqlDB, err := database.DB()
	require.NoError(t, err)
	sqlDB.SetMaxOpenConns(1)
	t.Cleanup(func() {
		model.DB = previousDB
		model.LOG_DB = previousLogDB
		common.RedisEnabled = previousRedis
		common.MemoryCacheEnabled = previousMemory
		require.NoError(t, sqlDB.Close())
	})
	require.NoError(t, database.AutoMigrate(
		&model.User{},
		&model.MonthlyBillingStatement{},
		&model.WalletLedger{},
		&model.Task{},
		&model.Capability{},
	))
	model.DB = database
	model.LOG_DB = nil
	common.RedisEnabled = false
	common.MemoryCacheEnabled = false
}

func insertStatementUser(t *testing.T, username string, createdAt time.Time, quota int) *model.User {
	t.Helper()
	user := &model.User{
		Username:  username,
		Password:  "password12",
		Status:    common.UserStatusEnabled,
		Quota:     quota,
		AffCode:   username,
		CreatedAt: createdAt.Unix(),
		Email:     username + "@example.com",
	}
	require.NoError(t, model.DB.Create(user).Error)
	require.NoError(t, model.DB.Model(user).Update("created_at", createdAt.Unix()).Error)
	return user
}

func TestSettleSkipsUsersCreatedAfterStatementMonth(t *testing.T) {
	setupStatementTestDB(t)
	now := time.Date(2026, 12, 15, 12, 0, 0, 0, time.UTC)
	prevMonth := model.PreviousStatementMonth(now)
	_, monthEnd, err := model.ParseStatementMonth(prevMonth)
	require.NoError(t, err)

	existing := insertStatementUser(t, "olduser", monthEnd.AddDate(0, -1, 10), 500000)
	newUser := insertStatementUser(t, "newuser", now.Add(-24*time.Hour), 500000)

	emailed := map[int]int{}
	previousDispatch := statementReadyEmailDispatch
	statementReadyEmailDispatch = func(userID int, view *StatementView) {
		emailed[userID]++
	}
	t.Cleanup(func() { statementReadyEmailDispatch = previousDispatch })

	created, err := SettleStatementMonth(prevMonth, now)
	require.NoError(t, err)
	assert.Equal(t, 1, created)

	oldSnap, err := model.GetStatementByUserMonth(existing.Id, prevMonth)
	require.NoError(t, err)
	require.NotNil(t, oldSnap)

	newSnap, err := model.GetStatementByUserMonth(newUser.Id, prevMonth)
	require.NoError(t, err)
	assert.Nil(t, newSnap)
	assert.Equal(t, 1, emailed[existing.Id])
	assert.Zero(t, emailed[newUser.Id])

	createdAgain, err := SettleStatementMonth(prevMonth, now)
	require.NoError(t, err)
	assert.Zero(t, createdAgain)
	assert.Equal(t, 1, emailed[existing.Id])
	assert.Zero(t, emailed[newUser.Id])
}

func TestSettleIncludesUserCreatedDuringPreviousMonth(t *testing.T) {
	setupStatementTestDB(t)
	now := time.Date(2026, 12, 2, 0, 0, 0, 0, time.UTC)
	prevMonth := model.PreviousStatementMonth(now)
	start, _, err := model.ParseStatementMonth(prevMonth)
	require.NoError(t, err)

	user := insertStatementUser(t, "midmonth", start.AddDate(0, 0, 14), 0)
	created, err := SettleStatementMonth(prevMonth, now)
	require.NoError(t, err)
	assert.Equal(t, 1, created)

	snap, err := model.GetStatementByUserMonth(user.Id, prevMonth)
	require.NoError(t, err)
	require.NotNil(t, snap)
}

func TestStatementOpeningQuotaWithoutEarlierLedgerIsZero(t *testing.T) {
	setupStatementTestDB(t)
	now := time.Date(2026, 12, 10, 0, 0, 0, 0, time.UTC)
	user := insertStatementUser(t, "nolog", now.AddDate(0, -2, 0), 750000)
	start, _, err := model.ParseStatementMonth("2026-11")
	require.NoError(t, err)

	opening, err := statementOpeningQuota(user.Id, "2026-11", start)
	require.NoError(t, err)
	assert.Zero(t, opening)

	require.NoError(t, model.DB.Create(&model.WalletLedger{
		UserID:         user.Id,
		CreatedAt:      start.Add(-time.Hour).Unix(),
		EventType:      model.LedgerEventBaseline,
		Amount:         0,
		BalanceBefore:  250000,
		BalanceAfter:   250000,
		IdempotencyKey: "baseline:nolog",
	}).Error)
	opening, err = statementOpeningQuota(user.Id, "2026-11", start)
	require.NoError(t, err)
	assert.Equal(t, 250000, opening)
}

func TestNewUserCannotLoadPreviousMonthStatement(t *testing.T) {
	setupStatementTestDB(t)
	now := time.Date(2026, 12, 20, 8, 0, 0, 0, time.UTC)
	user := insertStatementUser(t, "fresh", now, 100000)

	months, err := ListStatementMonthsForUser(user.Id, now)
	require.NoError(t, err)
	require.Len(t, months, 1)
	assert.Equal(t, "2026-12", months[0]["month"])

	_, err = LoadStatementView(user.Id, "2026-11", "en", now)
	require.Error(t, err)
}
