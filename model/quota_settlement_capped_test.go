package model

import (
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestCappedWalletSettlementUsesLiveRedisBalance(t *testing.T) {
	for _, batch := range []bool{false, true} {
		name := "direct"
		if batch {
			name = "batch"
		}
		t.Run(name, func(t *testing.T) {
			truncateTables(t)
			resetBatchUpdateTestState(t)
			useUserCacheMiniRedis(t)
			common.BatchUpdateEnabled = batch

			user := createReserveTestUser(t, 100)
			token := createReserveTestToken(t, 100)
			require.NoError(t, populateUserCache(user))
			_, err := cacheInitToken(token)
			require.NoError(t, err)

			reserved, err := TryReserveUserQuota(user.Id, 70)
			require.NoError(t, err)
			require.True(t, reserved)

			charged, err := SettleWalletQuotaCapped(user.Id, 50, &SettlementToken{ID: token.Id, Key: token.Key})
			require.NoError(t, err)
			assert.Equal(t, 30, charged)

			charged, err = SettleWalletQuotaCapped(user.Id, 10, &SettlementToken{ID: token.Id, Key: token.Key})
			require.NoError(t, err)
			assert.Equal(t, 0, charged)

			cached, err := GetUserCache(user.Id)
			require.NoError(t, err)
			assert.Equal(t, 0, cached.Quota)
			if batch {
				require.NoError(t, batchUpdate())
			}
			assert.Equal(t, 0, getUserQuotaFromDB(t, user.Id))
			assert.Equal(t, 70, getTokenFromDB(t, token.Id).RemainQuota)
		})
	}
}
