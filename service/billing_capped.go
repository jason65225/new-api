package service

import (
	"github.com/QuantumNous/new-api/common"
	relaycommon "github.com/QuantumNous/new-api/relay/common"
)

// Only audio capabilities whose final charge follows the completed media
// duration cap supplemental wallet charges. Other capabilities are unchanged.
func capsDurationSettlement(info *relaycommon.RelayInfo) bool {
	if info == nil || info.CapabilityBilling == nil {
		return false
	}
	id := info.CapabilityBilling.PublicID
	return id == "audio-asr" || id == "audio-subtitles-auto"
}

func logCappedDurationSettlement(info *relaycommon.RelayInfo, expected, charged int) {
	if charged >= expected {
		return
	}
	common.SysLog(common.LogText(
		"audio settlement supplemental charge capped by wallet balance: user_id=%d capability=%s expected_quota=%d charged_quota=%d shortfall_quota=%d",
		info.UserId, info.CapabilityBilling.PublicID, expected, charged, expected-charged,
	))
}
