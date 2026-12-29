package controller

import (
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestParseTopUpCents(t *testing.T) {
	accepted := []struct {
		raw  string
		want int64
	}{
		{raw: `0.1`, want: 10},
		{raw: `0.10`, want: 10},
		{raw: `1.5`, want: 150},
		{raw: `1.50`, want: 150},
		{raw: `10`, want: 1000},
		{raw: `"0.3"`, want: 30},
	}
	for _, tc := range accepted {
		cents, err := ParseTopUpCents(common.RawMessage(tc.raw))
		require.NoError(t, err, tc.raw)
		assert.Equal(t, tc.want, cents, tc.raw)
	}

	_, err := ParseTopUpCents(common.RawMessage(`1.234`))
	require.ErrorIs(t, err, errTopUpAmountTooManyDecimals)

	_, err = ParseTopUpCents(common.RawMessage(`-1`))
	require.ErrorIs(t, err, errTopUpAmountInvalidFormat)

	cents, err := ParseTopUpCents(common.RawMessage(`0.09`))
	require.NoError(t, err)
	assert.Equal(t, int64(9), cents)
	assert.Less(t, cents, int64(10))
}

func TestQuotaFromTopUpCentsMatchesWholeUnits(t *testing.T) {
	oldQuota := common.QuotaPerUnit
	oldDisplay := operation_setting.GetGeneralSetting().QuotaDisplayType
	common.QuotaPerUnit = 500000
	operation_setting.GetGeneralSetting().QuotaDisplayType = operation_setting.QuotaDisplayTypeUSD
	t.Cleanup(func() {
		common.QuotaPerUnit = oldQuota
		operation_setting.GetGeneralSetting().QuotaDisplayType = oldDisplay
	})

	whole, err := parseTopUpQuantity(10)
	require.NoError(t, err)
	fromCents, err := parseTopUpQuantityFromCents(1000)
	require.NoError(t, err)
	assert.Equal(t, whole.quota, fromCents.quota)
	assert.Equal(t, 5_000_000, fromCents.quota)

	quota, err := quotaFromTopUpCents(30)
	require.NoError(t, err)
	assert.Equal(t, 150_000, quota)

	quota, err = quotaFromTopUpCents(10)
	require.NoError(t, err)
	assert.Equal(t, 50_000, quota)
}

func TestFormatEpayMoneyFromCents(t *testing.T) {
	assert.Equal(t, "0.10", FormatEpayMoneyFromCents(10))
	assert.Equal(t, "0.30", FormatEpayMoneyFromCents(30))
	assert.Equal(t, "1.50", FormatEpayMoneyFromCents(150))
	assert.Equal(t, "10.00", FormatEpayMoneyFromCents(1000))
}

func TestEpayCallbackAmountMatchesAtCentPrecision(t *testing.T) {
	assert.True(t, EpayCallbackAmountMatches("1.50", 150))
	assert.True(t, EpayCallbackAmountMatches("1.5", 150))
	assert.True(t, EpayCallbackAmountMatches("0.30", 30))
	assert.False(t, EpayCallbackAmountMatches("1.51", 150))
	assert.False(t, EpayCallbackAmountMatches("1.49", 150))
	assert.False(t, EpayCallbackAmountMatches("1.500", 150))

	order := &model.TopUp{Money: 1.5}
	assert.Equal(t, int64(150), orderCheckoutCents(order))
	assert.True(t, EpayCallbackAmountMatches("1.50", orderCheckoutCents(order)))
}
