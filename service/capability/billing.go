package capability

import (
	"errors"
	"io"
	"math"
	"strconv"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	relaycommon "github.com/QuantumNous/new-api/relay/common"
	hosttypes "github.com/QuantumNous/new-api/types"
	"github.com/gin-gonic/gin"
)

const defaultCapabilitySeconds = 5

var ErrPriceNotConfigured = errors.New("Capability price is not configured")

// BillingUsage is the quantity snapshot used to price a capability request.
type BillingUsage struct {
	PromptTokens     int
	CompletionTokens int
	Seconds          float64
	Resolution       string
}

func SnapshotFromCapability(capability *model.Capability, groupRatio float64, usage BillingUsage) *hosttypes.CapabilityBillingSnapshot {
	if capability == nil {
		return nil
	}
	if groupRatio == 0 {
		groupRatio = 1
	}
	return &hosttypes.CapabilityBillingSnapshot{
		PublicID:     capability.PublicID,
		BillingMode:  capability.BillingMode,
		PricePerUnit: capability.PricePerUnit,
		InputPrice:   capability.InputPrice,
		OutputPrice:  capability.OutputPrice,
		PricingTiers: capability.PricingTierMap(),
		IsFree:       capability.IsFree,
		GroupRatio:   groupRatio,
		Seconds:      usage.Seconds,
		Resolution:   usage.Resolution,
	}
}

func UnitPrice(snapshot *hosttypes.CapabilityBillingSnapshot) float64 {
	if snapshot == nil {
		return 0
	}
	if snapshot.BillingMode == model.CapabilityBillingPerSecond {
		resolution := strings.ToLower(strings.TrimSpace(snapshot.Resolution))
		if resolution != "" {
			if price, ok := snapshot.PricingTiers[resolution]; ok {
				return price
			}
		}
	}
	return snapshot.PricePerUnit
}

func EffectivePriceIsZero(snapshot *hosttypes.CapabilityBillingSnapshot) bool {
	if snapshot == nil {
		return true
	}
	switch snapshot.BillingMode {
	case model.CapabilityBillingPerToken:
		return snapshot.InputPrice == 0 && snapshot.OutputPrice == 0
	case model.CapabilityBillingPerSecond:
		if UnitPrice(snapshot) > 0 {
			return false
		}
		for _, price := range snapshot.PricingTiers {
			if price > 0 {
				return false
			}
		}
		return snapshot.PricePerUnit == 0
	default:
		return snapshot.PricePerUnit == 0
	}
}

func ChargeUSD(snapshot *hosttypes.CapabilityBillingSnapshot, usage BillingUsage) (float64, error) {
	if snapshot == nil {
		return 0, errors.New("capability billing snapshot is missing")
	}
	if EffectivePriceIsZero(snapshot) && !snapshot.IsFree {
		return 0, ErrPriceNotConfigured
	}
	if snapshot.IsFree {
		return 0, nil
	}
	groupRatio := snapshot.GroupRatio
	if groupRatio == 0 {
		groupRatio = 1
	}
	switch snapshot.BillingMode {
	case model.CapabilityBillingPerCall:
		return snapshot.PricePerUnit * groupRatio, nil
	case model.CapabilityBillingPerSecond:
		seconds := usage.Seconds
		if seconds <= 0 {
			seconds = snapshot.Seconds
		}
		seconds = boundSeconds(seconds)
		priced := *snapshot
		if usage.Resolution != "" {
			priced.Resolution = usage.Resolution
		}
		return UnitPrice(&priced) * seconds * groupRatio, nil
	case model.CapabilityBillingPerToken:
		prompt := max(usage.PromptTokens, 0)
		completion := max(usage.CompletionTokens, 0)
		usd := (float64(prompt)*snapshot.InputPrice + float64(completion)*snapshot.OutputPrice) / 1_000_000
		return usd * groupRatio, nil
	default:
		return 0, errors.New("unsupported capability billing mode")
	}
}

func ChargeQuota(snapshot *hosttypes.CapabilityBillingSnapshot, usage BillingUsage) (int, *common.QuotaClamp, error) {
	usd, err := ChargeUSD(snapshot, usage)
	if err != nil {
		return 0, nil, err
	}
	quota, clamp := common.QuotaFromFloatChecked(usd * common.QuotaPerUnit)
	return quota, clamp, nil
}

func ReadBillingUsage(c *gin.Context) BillingUsage {
	usage := BillingUsage{Seconds: defaultCapabilitySeconds}
	if c == nil {
		return usage
	}
	body, err := common.GetBodyStorage(c)
	if err != nil || body == nil {
		return usage
	}
	if _, err := body.Seek(0, io.SeekStart); err != nil {
		return usage
	}
	raw, err := io.ReadAll(body)
	_, _ = body.Seek(0, io.SeekStart)
	if err != nil || len(raw) == 0 {
		return usage
	}
	payload := map[string]any{}
	if err := common.Unmarshal(raw, &payload); err != nil {
		return usage
	}
	if seconds := numberFromAny(payload["seconds"]); seconds > 0 {
		usage.Seconds = seconds
	} else if duration := numberFromAny(payload["duration"]); duration > 0 {
		usage.Seconds = duration
	}
	usage.Seconds = boundSeconds(usage.Seconds)
	if resolution, ok := payload["resolution"].(string); ok {
		usage.Resolution = strings.ToLower(strings.TrimSpace(resolution))
	}
	return usage
}

func boundSeconds(seconds float64) float64 {
	if seconds <= 0 || math.IsNaN(seconds) || math.IsInf(seconds, 0) {
		return defaultCapabilitySeconds
	}
	maxSeconds := float64(relaycommon.MaxTaskDurationSeconds)
	if seconds > maxSeconds {
		return maxSeconds
	}
	return seconds
}

func numberFromAny(value any) float64 {
	switch typed := value.(type) {
	case float64:
		return typed
	case float32:
		return float64(typed)
	case int:
		return float64(typed)
	case int64:
		return float64(typed)
	case string:
		parsed, err := strconv.ParseFloat(strings.TrimSpace(typed), 64)
		if err != nil {
			return 0
		}
		return parsed
	default:
		return 0
	}
}
