package operation_setting

import "github.com/QuantumNous/new-api/setting/config"

// KeyAlertSetting controls API key anomaly email alerts.
type KeyAlertSetting struct {
	Enabled         bool    `json:"enabled"`
	SpendMultiplier float64 `json:"spend_multiplier"`
	BaselineDays    int     `json:"baseline_days"`
	MinDays         int     `json:"min_days"`
}

var keyAlertSetting = KeyAlertSetting{
	Enabled:         true,
	SpendMultiplier: 3,
	BaselineDays:    14,
	MinDays:         7,
}

func init() {
	config.GlobalConfig.Register("key_alert_setting", &keyAlertSetting)
}

func GetKeyAlertSetting() *KeyAlertSetting {
	if keyAlertSetting.SpendMultiplier <= 0 {
		keyAlertSetting.SpendMultiplier = 3
	}
	if keyAlertSetting.BaselineDays <= 0 {
		keyAlertSetting.BaselineDays = 14
	}
	if keyAlertSetting.MinDays <= 0 {
		keyAlertSetting.MinDays = 7
	}
	return &keyAlertSetting
}
