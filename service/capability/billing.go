package capability

import (
	"errors"
	"io"
	"math"
	"mime"
	"mime/multipart"
	"strconv"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	relaycommon "github.com/QuantumNous/new-api/relay/common"
	hosttypes "github.com/QuantumNous/new-api/types"
	"github.com/gin-gonic/gin"
)

const defaultCapabilitySeconds = 5

var (
	ErrPriceNotConfigured = errors.New("Capability price is not configured")
	ErrUnsupportedSKU     = errors.New("Unsupported capability SKU value")
)

// BillingUsage is the quantity snapshot used to price a capability request.
type BillingUsage struct {
	PromptTokens     int
	CompletionTokens int
	Seconds          float64
	Resolution       string
	SkuValue         string
}

func SnapshotFromCapability(capability *model.Capability, groupRatio float64, usage BillingUsage) *hosttypes.CapabilityBillingSnapshot {
	if capability == nil {
		return nil
	}
	if groupRatio == 0 {
		groupRatio = 1
	}
	skuPrices := make([]hosttypes.CapabilitySkuPrice, 0, len(capability.SkuPriceList()))
	for _, sku := range capability.SkuPriceList() {
		skuPrices = append(skuPrices, hosttypes.CapabilitySkuPrice{
			Value:        sku.Value,
			Label:        sku.Label,
			PricePerUnit: sku.PricePerUnit,
			IsDefault:    sku.IsDefault,
		})
	}
	skuValue := usage.SkuValue
	if skuValue == "" {
		skuValue = usage.Resolution
	}
	return &hosttypes.CapabilityBillingSnapshot{
		PublicID:     capability.PublicID,
		BillingMode:  capability.BillingMode,
		PricePerUnit: capability.PricePerUnit,
		InputPrice:   capability.InputPrice,
		OutputPrice:  capability.OutputPrice,
		PricingTiers: capability.PricingTierMap(),
		SkuMatchKey:  capability.SkuMatchKey,
		SkuPrices:    skuPrices,
		SkuValue:     skuValue,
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
	if price, ok := matchedSkuPrice(snapshot); ok {
		return price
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

func matchedSkuPrice(snapshot *hosttypes.CapabilityBillingSnapshot) (float64, bool) {
	if snapshot == nil || len(snapshot.SkuPrices) == 0 {
		return 0, false
	}
	wanted := strings.ToLower(strings.TrimSpace(snapshot.SkuValue))
	if wanted == "" {
		wanted = strings.ToLower(strings.TrimSpace(snapshot.Resolution))
	}
	var defaultPrice float64
	hasDefault := false
	for _, sku := range snapshot.SkuPrices {
		if strings.ToLower(strings.TrimSpace(sku.Value)) == wanted && wanted != "" {
			return sku.PricePerUnit, true
		}
		if sku.IsDefault && !hasDefault {
			defaultPrice = sku.PricePerUnit
			hasDefault = true
		}
	}
	if wanted == "" && hasDefault {
		return defaultPrice, true
	}
	return 0, false
}

func EffectivePriceIsZero(snapshot *hosttypes.CapabilityBillingSnapshot) bool {
	if snapshot == nil {
		return true
	}
	switch snapshot.BillingMode {
	case model.CapabilityBillingPerToken:
		return snapshot.InputPrice == 0 && snapshot.OutputPrice == 0
	case model.CapabilityBillingPerSecond, model.CapabilityBillingPerCall:
		if UnitPrice(snapshot) > 0 {
			return false
		}
		for _, sku := range snapshot.SkuPrices {
			if sku.PricePerUnit > 0 {
				return false
			}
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
	priced := *snapshot
	if usage.SkuValue != "" {
		priced.SkuValue = usage.SkuValue
	}
	if usage.Resolution != "" {
		priced.Resolution = usage.Resolution
		if priced.SkuValue == "" {
			priced.SkuValue = usage.Resolution
		}
	}
	if err := validateSnapshotSKU(&priced); err != nil {
		return 0, err
	}
	if EffectivePriceIsZero(&priced) && !priced.IsFree {
		return 0, ErrPriceNotConfigured
	}
	if priced.IsFree {
		return 0, nil
	}
	groupRatio := priced.GroupRatio
	if groupRatio == 0 {
		groupRatio = 1
	}
	switch priced.BillingMode {
	case model.CapabilityBillingPerCall:
		return UnitPrice(&priced) * groupRatio, nil
	case model.CapabilityBillingPerSecond:
		seconds := usage.Seconds
		if seconds <= 0 {
			seconds = priced.Seconds
		}
		seconds = boundSeconds(seconds)
		return UnitPrice(&priced) * seconds * groupRatio, nil
	case model.CapabilityBillingPerToken:
		prompt := max(usage.PromptTokens, 0)
		completion := max(usage.CompletionTokens, 0)
		usd := (float64(prompt)*priced.InputPrice + float64(completion)*priced.OutputPrice) / 1_000_000
		return usd * groupRatio, nil
	default:
		return 0, errors.New("unsupported capability billing mode")
	}
}

func validateSnapshotSKU(snapshot *hosttypes.CapabilityBillingSnapshot) error {
	if snapshot == nil || strings.TrimSpace(snapshot.SkuMatchKey) == "" || len(snapshot.SkuPrices) == 0 {
		return nil
	}
	wanted := strings.TrimSpace(snapshot.SkuValue)
	if wanted == "" {
		wanted = strings.TrimSpace(snapshot.Resolution)
	}
	if wanted == "" {
		for _, sku := range snapshot.SkuPrices {
			if sku.IsDefault {
				snapshot.SkuValue = sku.Value
				return nil
			}
		}
		return nil
	}
	if _, ok := matchedSkuPrice(snapshot); ok {
		return nil
	}
	return ErrUnsupportedSKU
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
	usage, _ := ReadBillingUsageForCapability(c, nil)
	return usage
}

func ReadBillingUsageForCapability(c *gin.Context, capability *model.Capability) (BillingUsage, error) {
	usage := BillingUsage{Seconds: defaultCapabilitySeconds}
	if c == nil {
		return usage, nil
	}
	payload, err := readRequestPayload(c)
	if err != nil {
		if capability != nil && isSubtitleTranslateCapability(capability.PublicID) {
			return usage, ErrSubtitleBodyUnreadable
		}
		if capability != nil && IsAudioDurationCapability(capability.PublicID) {
			return usage, ErrAudioDurationUnknown
		}
		if capability != nil && IsVideoDurationCapability(capability) {
			return usage, ErrVideoDurationUnknown
		}
		return usage, nil
	}
	if seconds := numberFromAny(payload["seconds"]); seconds > 0 {
		usage.Seconds = seconds
	} else if duration := numberFromAny(payload["duration"]); duration > 0 {
		usage.Seconds = duration
	}
	usage.Seconds = boundSeconds(usage.Seconds)
	if capability != nil && IsAudioDurationCapability(capability.PublicID) {
		// Measured from the submitted media or subtitle timeline. Request
		// fields such as seconds or duration are ignored for these capabilities.
		seconds, durationErr := resolveAudioBillingSeconds(c, capability, payload)
		if durationErr != nil {
			return usage, durationErr
		}
		usage.Seconds = seconds
	} else if capability != nil && IsVideoDurationCapability(capability) {
		// Measured from the submitted source video. Request fields such as
		// seconds or duration are ignored for per-second video capabilities.
		seconds, durationErr := resolveVideoBillingSeconds(c, payload)
		if durationErr != nil {
			return usage, durationErr
		}
		usage.Seconds = seconds
	}
	if resolution, ok := payload["resolution"].(string); ok {
		usage.Resolution = strings.ToLower(strings.TrimSpace(resolution))
	}
	if UsesSourceResolutionBilling(capability) {
		// The tier comes from the source video, never from the request.
		tier, tierErr := ResolveSourceResolutionTier(c.Request.Context(), capability, payload)
		if tierErr != nil {
			return usage, tierErr
		}
		usage.Resolution = tier
		usage.SkuValue = tier
		return usage, nil
	}
	matchKey := "resolution"
	if capability != nil && strings.TrimSpace(capability.SkuMatchKey) != "" {
		matchKey = strings.TrimSpace(capability.SkuMatchKey)
	}
	if value := stringifyPayloadValue(payload[matchKey]); value != "" {
		usage.SkuValue = value
		if matchKey == "resolution" {
			usage.Resolution = strings.ToLower(value)
		}
	} else if usage.Resolution != "" {
		usage.SkuValue = usage.Resolution
	}
	if capability != nil && capability.HasSkuPricing() {
		if usage.SkuValue != "" {
			if _, ok := capability.MatchSku(usage.SkuValue); !ok {
				return usage, ErrUnsupportedSKU
			}
		} else if sku, ok := capability.MatchSku(""); ok {
			usage.SkuValue = sku.Value
			if matchKey == "resolution" {
				usage.Resolution = strings.ToLower(sku.Value)
			}
		}
	}
	return usage, nil
}

func stringifyPayloadValue(value any) string {
	switch typed := value.(type) {
	case string:
		return strings.TrimSpace(typed)
	case float64:
		return strings.TrimSpace(strconv.FormatFloat(typed, 'f', -1, 64))
	case int:
		return strconv.Itoa(typed)
	default:
		return ""
	}
}

func readRequestPayload(c *gin.Context) (map[string]any, error) {
	body, err := common.GetBodyStorage(c)
	if err != nil || body == nil {
		return map[string]any{}, err
	}
	if _, err := body.Seek(0, io.SeekStart); err != nil {
		return map[string]any{}, err
	}
	raw, err := io.ReadAll(body)
	_, _ = body.Seek(0, io.SeekStart)
	if err != nil || len(raw) == 0 {
		return map[string]any{}, err
	}
	contentType := c.GetHeader("Content-Type")
	mediaType, params, _ := mime.ParseMediaType(contentType)
	if strings.HasPrefix(mediaType, "multipart/") {
		return readMultipartPayload(raw, params["boundary"])
	}
	payload := map[string]any{}
	if err := common.Unmarshal(raw, &payload); err != nil {
		return map[string]any{}, err
	}
	return payload, nil
}

func readMultipartPayload(raw []byte, boundary string) (map[string]any, error) {
	payload := map[string]any{}
	if boundary == "" {
		return payload, errors.New("multipart boundary is missing")
	}
	reader := multipart.NewReader(strings.NewReader(string(raw)), boundary)
	form, err := reader.ReadForm(32 << 20)
	if err != nil {
		return payload, err
	}
	defer form.RemoveAll()
	for key, values := range form.Value {
		if len(values) > 0 {
			payload[key] = values[0]
		}
	}
	return payload, nil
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
