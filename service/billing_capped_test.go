package service

import (
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	relaycommon "github.com/QuantumNous/new-api/relay/common"
	hosttypes "github.com/QuantumNous/new-api/types"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestAudioDurationSettlementCapsSupplementalCharge(t *testing.T) {
	truncate(t)
	oldRedis, oldBatch := common.RedisEnabled, common.BatchUpdateEnabled
	common.RedisEnabled, common.BatchUpdateEnabled = false, false
	t.Cleanup(func() { common.RedisEnabled, common.BatchUpdateEnabled = oldRedis, oldBatch })

	cases := []struct {
		name       string
		capability string
		initial    int
		actual     int
		balance    int
		charged    int
	}{
		{"audio asr caps at zero", "audio-asr", 130, 200, 0, 130},
		{"audio subtitles caps at zero", "audio-subtitles-auto", 100, 150, 0, 100},
		{"enough balance", "audio-asr", 300, 200, 100, 200},
		{"refund unchanged", "audio-asr", 130, 60, 70, 60},
		{"other capability unchanged", "video-upscale", 130, 200, -70, 200},
	}
	for i, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			id := 1200 + i
			model.DB.Exec("DELETE FROM users")
			model.DB.Exec("DELETE FROM tokens")
			key := "cap-token-" + common.GetRandomString(8)
			seedUser(t, id, tc.initial)
			seedToken(t, id, id, key, tc.initial)
			seedChannel(t, id)
			ctx := newBillingTestContext(t)
			info := &relaycommon.RelayInfo{
				UserId: id, TokenId: id, TokenKey: key,
				ChannelMeta:       &relaycommon.ChannelMeta{ChannelId: id},
				StartTime:         time.Now(),
				CapabilityBilling: &hosttypes.CapabilityBillingSnapshot{PublicID: tc.capability},
			}
			info.UserSetting.BillingPreference = "wallet_only"
			info.UserSetting.QuotaWarningEnabled = common.GetPointer(false)
			require.Nil(t, PreConsumeBilling(ctx, 100, info))
			require.Equal(t, 100, info.Billing.GetPreConsumedQuota())

			charged, _ := settleUsageQuota(ctx, info, tc.actual, true)
			assert.Equal(t, tc.charged, charged)
			assert.Equal(t, tc.balance, getUserQuota(t, id))
			assert.Equal(t, tc.charged, getTokenUsedQuota(t, id))
		})
	}
}
