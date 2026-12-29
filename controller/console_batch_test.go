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

func TestChangeGeneratedUsernameOnce(t *testing.T) {
	db := setupManageUserTestDB(t)
	user := &model.User{
		Username:    "oidc_4",
		Password:    "placeholder",
		Role:        common.RoleCommonUser,
		Status:      common.UserStatusEnabled,
		Group:       "default",
		OidcId:      "oidc-user",
		AuthVersion: 1,
		AffCode:     "oidc4",
	}
	require.NoError(t, db.Create(user).Error)

	gin.SetMode(gin.TestMode)
	change := func(id int, username string) *httptest.ResponseRecorder {
		response := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(response)
		c.Request = httptest.NewRequest(http.MethodPut, "/api/user/self/username", strings.NewReader(`{"username":"`+username+`"}`))
		c.Set("id", id)
		ChangeUsername(c)
		return response
	}

	first := change(user.Id, "chosen-name")
	require.Equal(t, http.StatusOK, first.Code, first.Body.String())
	assert.Contains(t, first.Body.String(), `"success":true`)

	var stored model.User
	require.NoError(t, db.First(&stored, user.Id).Error)
	assert.Equal(t, "chosen-name", stored.Username)
	assert.True(t, stored.GetSetting().UsernameChanged)

	second := change(user.Id, "another-name")
	assert.Contains(t, second.Body.String(), `"success":false`)
	require.NoError(t, db.First(&stored, user.Id).Error)
	assert.Equal(t, "chosen-name", stored.Username)

	chosen := &model.User{
		Username:    "signup-user",
		Password:    "placeholder",
		Role:        common.RoleCommonUser,
		Status:      common.UserStatusEnabled,
		Group:       "default",
		AuthVersion: 1,
		AffCode:     "signup",
	}
	require.NoError(t, db.Create(chosen).Error)
	denied := change(chosen.Id, "other-name")
	assert.Contains(t, denied.Body.String(), `"success":false`)
}

func TestCreateAccessTokenRejectedWhenDisabled(t *testing.T) {
	user, identity := setupSecurityEnrollmentTest(t)
	previous := common.NoctoUserAccessTokensEnabled
	common.NoctoUserAccessTokensEnabled = false
	t.Cleanup(func() { common.NoctoUserAccessTokensEnabled = previous })

	response := securityEnrollmentRequest("POST", "/api/user/access_tokens", `{"name":"ci","scopes":["profile:read"],"expires_at":0}`, "", identity, CreateAccessToken)
	assert.Equal(t, http.StatusForbidden, response.Code, response.Body.String())
	assert.Contains(t, response.Body.String(), "ACCESS_TOKEN_DISABLED")

	tokens, err := model.ListUserAccessTokens(user.Id)
	require.NoError(t, err)
	assert.Empty(t, tokens)
}

func TestRegisterCreatesLoginSession(t *testing.T) {
	setupManageUserTestDB(t)
	previousRegister, previousPassword := common.RegisterEnabled, common.PasswordRegisterEnabled
	previousVerify, previousSecret := common.EmailVerificationEnabled, common.SessionSecret
	common.RegisterEnabled, common.PasswordRegisterEnabled = true, true
	common.EmailVerificationEnabled = false
	common.SessionSecret = "register-session-test-secret"
	t.Cleanup(func() {
		common.RegisterEnabled, common.PasswordRegisterEnabled = previousRegister, previousPassword
		common.EmailVerificationEnabled = previousVerify
		common.SessionSecret = previousSecret
	})

	response := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(response)
	c.Request = httptest.NewRequest(http.MethodPost, "/api/user/register", strings.NewReader(`{"username":"new-user","password":"Test-password-123"}`))
	Register(c)
	require.Equal(t, http.StatusOK, response.Code, response.Body.String())
	assert.Contains(t, response.Body.String(), `"success":true`)
	assert.Contains(t, response.Body.String(), `"access_token"`)
}

func TestWalletAdjustmentsExcludeTopupLedgerRows(t *testing.T) {
	db := setupManageUserTestDB(t)
	user := &model.User{Username: "wallet-user", Password: "placeholder", Role: common.RoleCommonUser, Status: common.UserStatusEnabled, Group: "default", AuthVersion: 1, Quota: 1000, AffCode: "wallet"}
	require.NoError(t, db.Create(user).Error)
	now := common.GetTimestamp()
	require.NoError(t, db.Create(&model.WalletLedger{
		UserID: user.Id, CreatedAt: now, EventType: model.LedgerEventTopup, Amount: 500000,
		BalanceBefore: 1000, BalanceAfter: 501000, RefType: "topup", RefID: "", IdempotencyKey: "topup-old",
	}).Error)
	require.NoError(t, db.Create(&model.WalletLedger{
		UserID: user.Id, CreatedAt: now, EventType: model.LedgerEventAdminAdd, Amount: 100,
		BalanceBefore: 501000, BalanceAfter: 501100, RefType: "admin", IdempotencyKey: "admin-add",
	}).Error)

	response := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(response)
	c.Request = httptest.NewRequest(http.MethodGet, "/api/billing/statements/adjustments?start=1&end=9999999999", nil)
	c.Set("id", user.Id)
	GetWalletAdjustments(c)
	require.Equal(t, http.StatusOK, response.Code, response.Body.String())
	assert.Contains(t, response.Body.String(), `"kind":"adjustment"`)
	assert.NotContains(t, response.Body.String(), `"amount":500000`)
}

func TestTopupLedgerWritesTradeNo(t *testing.T) {
	db := setupManageUserTestDB(t)
	require.NoError(t, db.AutoMigrate(&model.TopUp{}))
	user := &model.User{Username: "topup-user", Password: "placeholder", Role: common.RoleCommonUser, Status: common.UserStatusEnabled, Group: "default", AuthVersion: 1, Quota: 0, AffCode: "topup"}
	require.NoError(t, db.Create(user).Error)
	credit := 500000
	order := &model.TopUp{
		UserId:          user.Id,
		Amount:          1,
		CreditQuota:     &credit,
		TradeNo:         "trade-123",
		PaymentProvider: model.PaymentProviderEpay,
		Status:          common.TopUpStatusPending,
		CreateTime:      common.GetTimestamp(),
	}
	require.NoError(t, db.Create(order).Error)
	_, err := model.RechargeEpay("trade-123", "", "127.0.0.1")
	require.NoError(t, err)

	var row model.WalletLedger
	require.NoError(t, db.Where("user_id = ? AND event_type = ?", user.Id, model.LedgerEventTopup).First(&row).Error)
	assert.Equal(t, "trade-123", row.RefID)
}

func TestQuotaRemindThresholdMigratesOldDefault(t *testing.T) {
	db := setupManageUserTestDB(t)
	require.NoError(t, db.AutoMigrate(&model.Option{}))
	previous := common.QuotaRemindThreshold
	t.Cleanup(func() { common.QuotaRemindThreshold = previous })

	common.QuotaRemindThreshold = 1000
	require.NoError(t, db.Where(&model.Option{Key: "QuotaRemindThreshold"}).Delete(&model.Option{}).Error)
	require.NoError(t, db.Create(&model.Option{Key: "QuotaRemindThreshold", Value: "1000"}).Error)
	model.InitOptionMap()
	assert.Equal(t, 2500000, common.QuotaRemindThreshold)
	model.InitOptionMap()
	assert.Equal(t, 2500000, common.QuotaRemindThreshold)

	require.NoError(t, model.UpdateOption("QuotaRemindThreshold", "8000"))
	model.InitOptionMap()
	assert.Equal(t, 8000, common.QuotaRemindThreshold)
}
