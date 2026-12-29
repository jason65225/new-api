package model

import (
	"sync"
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestTouchTokenAccessedTimeThrottlesRepeatWrites(t *testing.T) {
	truncateTables(t)
	tokenAccessedTimeTouches = sync.Map{}

	token := Token{
		UserId:         1,
		Key:            "accessed-time-throttle-key",
		Name:           "throttle",
		Status:         common.TokenStatusEnabled,
		ExpiredTime:    -1,
		UnlimitedQuota: true,
		AccessedTime:   0,
	}
	require.NoError(t, token.Insert())

	TouchTokenAccessedTime(&token)
	require.Eventually(t, func() bool {
		return tokenAccessedTime(t, token.Id) > 0
	}, time.Second, 10*time.Millisecond)
	firstWrite := tokenAccessedTime(t, token.Id)

	recent := Token{Id: token.Id, AccessedTime: firstWrite}
	require.NoError(t, DB.Model(&Token{}).Where("id = ?", token.Id).Update("accessed_time", int64(1)).Error)
	TouchTokenAccessedTime(&recent)
	assertAccessedTimeUnchanged(t, token.Id, 1)

	staleAccessedTime := firstWrite - tokenAccessedTimeTouchInterval - 1
	stale := Token{Id: token.Id, AccessedTime: staleAccessedTime}
	require.NoError(t, DB.Model(&Token{}).Where("id = ?", token.Id).Update("accessed_time", staleAccessedTime).Error)
	TouchTokenAccessedTime(&stale)
	assertAccessedTimeUnchanged(t, token.Id, staleAccessedTime)

	tokenAccessedTimeTouches.Store(token.Id, common.GetTimestamp()-tokenAccessedTimeTouchInterval)
	TouchTokenAccessedTime(&stale)
	require.Eventually(t, func() bool {
		return tokenAccessedTime(t, token.Id) > staleAccessedTime
	}, time.Second, 10*time.Millisecond)
}

func tokenAccessedTime(t *testing.T, id int) int64 {
	t.Helper()
	var stored Token
	require.NoError(t, DB.First(&stored, id).Error)
	return stored.AccessedTime
}

func assertAccessedTimeUnchanged(t *testing.T, id int, want int64) {
	t.Helper()
	deadline := time.Now().Add(150 * time.Millisecond)
	for time.Now().Before(deadline) {
		assert.Equal(t, want, tokenAccessedTime(t, id))
		time.Sleep(10 * time.Millisecond)
	}
}
