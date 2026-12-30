package operation_setting

import (
	"fmt"
	"math"
	"strconv"
	"strings"

	"github.com/QuantumNous/new-api/setting/config"
)

const (
	KeyAlertMinBaselineDays    = 7
	KeyAlertMaxBaselineDays    = 60
	KeyAlertMinSpendMultiplier = 1.5
	KeyAlertMaxSpendMultiplier = 20
	KeyAlertMinHistoryDays     = 3
)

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

func clampKeyAlertSetting(setting *KeyAlertSetting) {
	if setting.BaselineDays < KeyAlertMinBaselineDays {
		setting.BaselineDays = KeyAlertMinBaselineDays
	}
	if setting.BaselineDays > KeyAlertMaxBaselineDays {
		setting.BaselineDays = KeyAlertMaxBaselineDays
	}
	if math.IsNaN(setting.SpendMultiplier) || math.IsInf(setting.SpendMultiplier, 0) || setting.SpendMultiplier < KeyAlertMinSpendMultiplier {
		setting.SpendMultiplier = KeyAlertMinSpendMultiplier
	}
	if setting.SpendMultiplier > KeyAlertMaxSpendMultiplier {
		setting.SpendMultiplier = KeyAlertMaxSpendMultiplier
	}
	if setting.MinDays < KeyAlertMinHistoryDays {
		setting.MinDays = KeyAlertMinHistoryDays
	}
	if setting.MinDays > setting.BaselineDays {
		setting.MinDays = setting.BaselineDays
	}
}

func GetKeyAlertSetting() *KeyAlertSetting {
	clampKeyAlertSetting(&keyAlertSetting)
	return &keyAlertSetting
}

func ValidateKeyAlertOption(key, value string) error {
	switch key {
	case "key_alert_setting.enabled":
		if value != "true" && value != "false" && value != "1" && value != "0" {
			return fmt.Errorf("key alert enabled must be true or false")
		}
	case "key_alert_setting.spend_multiplier":
		parsed, err := strconv.ParseFloat(strings.TrimSpace(value), 64)
		if err != nil || math.IsNaN(parsed) || math.IsInf(parsed, 0) || parsed < KeyAlertMinSpendMultiplier || parsed > KeyAlertMaxSpendMultiplier {
			return fmt.Errorf("spend multiplier must be between %.1f and %d", KeyAlertMinSpendMultiplier, KeyAlertMaxSpendMultiplier)
		}
	case "key_alert_setting.baseline_days":
		parsed, err := strconv.Atoi(strings.TrimSpace(value))
		if err != nil || parsed < KeyAlertMinBaselineDays || parsed > KeyAlertMaxBaselineDays {
			return fmt.Errorf("baseline days must be between %d and %d", KeyAlertMinBaselineDays, KeyAlertMaxBaselineDays)
		}
	case "key_alert_setting.min_days":
		parsed, err := strconv.Atoi(strings.TrimSpace(value))
		setting := GetKeyAlertSetting()
		if err != nil || parsed < KeyAlertMinHistoryDays || parsed > setting.BaselineDays {
			return fmt.Errorf("minimum days must be between %d and the baseline window", KeyAlertMinHistoryDays)
		}
	}
	return nil
}
