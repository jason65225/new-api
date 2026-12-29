package controller

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func setupPendingTopUpControllerTest(t *testing.T) *model.User {
	t.Helper()
	oldQuota := common.QuotaPerUnit
	common.QuotaPerUnit = 500000
	t.Cleanup(func() { common.QuotaPerUnit = oldQuota })

	db := setupModelListControllerTestDB(t)
	require.NoError(t, db.AutoMigrate(&model.TopUp{}, &model.Log{}, &model.WalletLedger{}))
	user := &model.User{Username: "pending-topup-user", Group: "default", Quota: 7, Status: common.UserStatusEnabled, AffCode: "pend1"}
	require.NoError(t, db.Create(user).Error)
	return user
}

func insertPendingEpayOrder(t *testing.T, userId int, tradeNo string, status string, createTime int64) model.TopUp {
	t.Helper()
	order := model.TopUp{
		UserId:          userId,
		Amount:          2,
		Money:           10,
		MoneyType:       "USD",
		TradeNo:         tradeNo,
		PaymentMethod:   "alipay",
		PaymentProvider: model.PaymentProviderEpay,
		CreateTime:      createTime,
		Status:          status,
	}
	require.NoError(t, model.DB.Create(&order).Error)
	return order
}

func userQuota(t *testing.T, userId int) int {
	t.Helper()
	var user model.User
	require.NoError(t, model.DB.Select("quota").Where("id = ?", userId).First(&user).Error)
	return user.Quota
}

func TestRechargeEpayCreditsExpiredAndCancelledOrdersOnce(t *testing.T) {
	user := setupPendingTopUpControllerTest(t)

	expired := insertPendingEpayOrder(t, user.Id, "EPAYLATEEXPIRED", common.TopUpStatusExpired, common.GetTimestamp()-common.EpayPendingTopUpTTLSeconds-1)
	alreadyDone, err := model.RechargeEpay(expired.TradeNo, "alipay", "127.0.0.1")
	require.NoError(t, err)
	assert.False(t, alreadyDone)
	assert.Equal(t, 7+2*500000, userQuota(t, user.Id))
	reloaded := model.GetTopUpByTradeNo(expired.TradeNo)
	require.NotNil(t, reloaded)
	assert.Equal(t, common.TopUpStatusSuccess, reloaded.Status)

	alreadyDone, err = model.RechargeEpay(expired.TradeNo, "alipay", "127.0.0.1")
	require.NoError(t, err)
	assert.True(t, alreadyDone)
	assert.Equal(t, 7+2*500000, userQuota(t, user.Id))

	cancelled := insertPendingEpayOrder(t, user.Id, "EPAYLATECANCELLED", common.TopUpStatusCancelled, common.GetTimestamp())
	alreadyDone, err = model.RechargeEpay(cancelled.TradeNo, "alipay", "127.0.0.1")
	require.NoError(t, err)
	assert.False(t, alreadyDone)
	assert.Equal(t, 7+4*500000, userQuota(t, user.Id))
	reloaded = model.GetTopUpByTradeNo(cancelled.TradeNo)
	require.NotNil(t, reloaded)
	assert.Equal(t, common.TopUpStatusSuccess, reloaded.Status)

	alreadyDone, err = model.RechargeEpay(cancelled.TradeNo, "alipay", "127.0.0.1")
	require.NoError(t, err)
	assert.True(t, alreadyDone)
	assert.Equal(t, 7+4*500000, userQuota(t, user.Id))
}

func TestCancelTopUpRejectsOtherUsersAndNonPendingOrders(t *testing.T) {
	user := setupPendingTopUpControllerTest(t)
	other := &model.User{Username: "other-topup-user", Group: "default", Quota: 0, Status: common.UserStatusEnabled, AffCode: "pend2"}
	require.NoError(t, model.DB.Create(other).Error)

	foreign := insertPendingEpayOrder(t, other.Id, "EPAYFOREIGNCANCEL", common.TopUpStatusPending, common.GetTimestamp())
	success := insertPendingEpayOrder(t, user.Id, "EPAYSUCCESSCANCEL", common.TopUpStatusSuccess, common.GetTimestamp())
	pending := insertPendingEpayOrder(t, user.Id, "EPAYPENDINGCANCEL", common.TopUpStatusPending, common.GetTimestamp())

	recorder := httptest.NewRecorder()
	ctx, _ := gin.CreateTestContext(recorder)
	ctx.Set("id", user.Id)
	ctx.Request = httptest.NewRequest(http.MethodPost, "/api/user/topup/cancel", strings.NewReader(`{"trade_no":"EPAYFOREIGNCANCEL"}`))
	ctx.Request.Header.Set("Content-Type", "application/json")
	CancelTopUp(ctx)
	assert.Equal(t, http.StatusNotFound, recorder.Code)
	assert.Equal(t, common.TopUpStatusPending, model.GetTopUpByTradeNo(foreign.TradeNo).Status)

	recorder = httptest.NewRecorder()
	ctx, _ = gin.CreateTestContext(recorder)
	ctx.Set("id", user.Id)
	ctx.Request = httptest.NewRequest(http.MethodPost, "/api/user/topup/cancel", strings.NewReader(`{"trade_no":"EPAYSUCCESSCANCEL"}`))
	ctx.Request.Header.Set("Content-Type", "application/json")
	CancelTopUp(ctx)
	assert.Equal(t, http.StatusOK, recorder.Code)
	assert.Contains(t, recorder.Body.String(), "This order is no longer pending payment")
	assert.Equal(t, common.TopUpStatusSuccess, model.GetTopUpByTradeNo(success.TradeNo).Status)

	recorder = httptest.NewRecorder()
	ctx, _ = gin.CreateTestContext(recorder)
	ctx.Set("id", user.Id)
	ctx.Request = httptest.NewRequest(http.MethodPost, "/api/user/topup/cancel", strings.NewReader(`{"trade_no":"EPAYPENDINGCANCEL"}`))
	ctx.Request.Header.Set("Content-Type", "application/json")
	CancelTopUp(ctx)
	assert.Equal(t, http.StatusOK, recorder.Code)
	assert.Contains(t, recorder.Body.String(), `"success":true`)
	assert.Equal(t, common.TopUpStatusCancelled, model.GetTopUpByTradeNo(pending.TradeNo).Status)
	assert.Equal(t, 7, userQuota(t, user.Id))
}

func TestCashierAndStatusExpireStalePendingOrders(t *testing.T) {
	user := setupPendingTopUpControllerTest(t)
	stale := insertPendingEpayOrder(t, user.Id, "EPAYSTALECASHIER", common.TopUpStatusPending, common.GetTimestamp()-common.EpayPendingTopUpTTLSeconds-5)

	recorder := httptest.NewRecorder()
	ctx, _ := gin.CreateTestContext(recorder)
	ctx.Set("id", user.Id)
	ctx.Request = httptest.NewRequest(http.MethodGet, "/api/user/topup/cashier?trade_no=EPAYSTALECASHIER", nil)
	GetTopUpCashier(ctx)
	assert.Equal(t, http.StatusOK, recorder.Code)
	assert.Contains(t, recorder.Body.String(), "Payment request failed")
	assert.Equal(t, common.TopUpStatusExpired, model.GetTopUpByTradeNo(stale.TradeNo).Status)

	recorder = httptest.NewRecorder()
	ctx, _ = gin.CreateTestContext(recorder)
	ctx.Set("id", user.Id)
	ctx.Request = httptest.NewRequest(http.MethodGet, "/api/user/topup/status?trade_no=EPAYSTALECASHIER", nil)
	GetTopUpStatus(ctx)
	assert.Equal(t, http.StatusOK, recorder.Code)
	assert.Contains(t, recorder.Body.String(), `"status":"expired"`)
}
