package service

import (
	"strconv"
	"testing"

	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestShouldSendTokenKeyAlert(t *testing.T) {
	now := int64(1_800_000_000)
	assert.True(t, ShouldSendTokenKeyAlert(7, 7, 31, 10, 3, true, false, 0, now))
	assert.False(t, ShouldSendTokenKeyAlert(6, 7, 31, 10, 3, true, false, 0, now), "new keys skip alerts")
	assert.False(t, ShouldSendTokenKeyAlert(7, 7, 30, 10, 3, true, false, 0, now), "spend must exceed baseline times multiplier")
	assert.False(t, ShouldSendTokenKeyAlert(7, 7, 31, 10, 3, false, false, 0, now), "existing countries do not alert")
	assert.False(t, ShouldSendTokenKeyAlert(7, 7, 31, 10, 3, true, true, 0, now), "allowlisted keys are exempt")
	assert.False(t, ShouldSendTokenKeyAlert(7, 7, 31, 10, 3, true, false, now-60, now), "one email per 24 hours")
	assert.True(t, ShouldSendTokenKeyAlert(7, 7, 31, 10, 3, true, false, now-24*60*60, now))
}

func TestMaskAlertKeyName(t *testing.T) {
	assert.Equal(t, "***", MaskAlertKeyName("ab"))
	assert.Equal(t, "***", MaskAlertKeyName("a"))
	assert.Equal(t, "p***r", MaskAlertKeyName("prod-video-worker"))
}

func TestKeyAlertMultiplierRejectsNonFiniteValues(t *testing.T) {
	assert.Error(t, operation_setting.ValidateKeyAlertOption("key_alert_setting.spend_multiplier", "NaN"))
	assert.Error(t, operation_setting.ValidateKeyAlertOption("key_alert_setting.spend_multiplier", "+Inf"))
	require.NoError(t, operation_setting.ValidateKeyAlertOption("key_alert_setting.spend_multiplier", "3"))
}

func TestRecordTokenClientIPDropsWhenBufferStaysFull(t *testing.T) {
	tokenIPMu.Lock()
	tokenIPBuffer = map[string]*tokenIPHit{}
	for i := range tokenIPBufferLimit {
		tokenIPBuffer[tokenIPKey(1, "203.0.113."+strconv.Itoa(i))] = &tokenIPHit{TokenId: 1, Ip: "203.0.113.1", Count: 1, SeenAt: 1}
	}
	tokenIPMu.Unlock()
	tokenIPFlushing.Store(true)
	RecordTokenClientIP(2, "198.51.100.9")
	tokenIPMu.Lock()
	_, stored := tokenIPBuffer[tokenIPKey(2, "198.51.100.9")]
	size := len(tokenIPBuffer)
	tokenIPBuffer = map[string]*tokenIPHit{}
	tokenIPMu.Unlock()
	tokenIPFlushing.Store(false)
	assert.False(t, stored)
	assert.Equal(t, tokenIPBufferLimit, size)
}

func TestRecordTokenClientIPAggregatesInMemory(t *testing.T) {
	tokenIPMu.Lock()
	tokenIPBuffer = map[string]*tokenIPHit{}
	tokenIPMu.Unlock()
	RecordTokenClientIP(9, "203.0.113.10")
	RecordTokenClientIP(9, "203.0.113.10")
	RecordTokenClientIP(9, "198.51.100.8")
	tokenIPMu.Lock()
	defer tokenIPMu.Unlock()
	assert.Equal(t, int64(2), tokenIPBuffer[tokenIPKey(9, "203.0.113.10")].Count)
	assert.Equal(t, int64(1), tokenIPBuffer[tokenIPKey(9, "198.51.100.8")].Count)
}
