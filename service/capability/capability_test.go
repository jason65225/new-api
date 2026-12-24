package capability_test

import (
	"testing"

	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service/capability"
	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

func TestProtocolRegistryAndPublicIDResolve(t *testing.T) {
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	require.NoError(t, err)
	previous := model.DB
	model.DB = db
	t.Cleanup(func() {
		model.DB = previous
		sqlDB, dbErr := db.DB()
		if dbErr == nil {
			_ = sqlDB.Close()
		}
	})
	require.NoError(t, db.AutoMigrate(&model.Capability{}))
	require.NoError(t, model.SeedCapabilitiesIfEmpty())

	templates := capability.List()
	require.Len(t, templates, 3)
	assert.Equal(t, capability.ProtocolOpenAIStandard, templates[0].Key)
	assert.Equal(t, "/v1/chat/completions", templates[0].EndpointPath)
	assert.Equal(t, capability.ProtocolXingjianAsyncTask, templates[1].Key)
	assert.True(t, templates[1].IsAsync)
	assert.Equal(t, capability.ProtocolXingjianSyncTool, templates[2].Key)

	resolved, ok := capability.Resolve("video-watermark-remove")
	require.True(t, ok)
	assert.Equal(t, "video-watermark-remove", resolved.PublicID)
	assert.Equal(t, "xj/video_remove_watermark", resolved.UpstreamModel)

	_, ok = capability.Resolve("xj/video_remove_watermark")
	assert.False(t, ok)
}

func TestCapabilityBillingChargeModes(t *testing.T) {
	quotaPerUnit := 500000.0

	perCall := capability.SnapshotFromCapability(&model.Capability{
		PublicID:     "moderation-multimodal",
		BillingMode:  model.CapabilityBillingPerCall,
		PricePerUnit: 0.02,
	}, 1, capability.BillingUsage{})
	usd, err := capability.ChargeUSD(perCall, capability.BillingUsage{})
	require.NoError(t, err)
	assert.InDelta(t, 0.02, usd, 1e-9)
	quota, _, err := capability.ChargeQuota(perCall, capability.BillingUsage{})
	require.NoError(t, err)
	assert.Equal(t, int(0.02*quotaPerUnit), quota)

	discounted := capability.SnapshotFromCapability(&model.Capability{
		PublicID:     "moderation-multimodal",
		BillingMode:  model.CapabilityBillingPerCall,
		PricePerUnit: 0.02,
	}, 0.5, capability.BillingUsage{})
	usd, err = capability.ChargeUSD(discounted, capability.BillingUsage{})
	require.NoError(t, err)
	assert.InDelta(t, 0.01, usd, 1e-9)

	perSecond := capability.SnapshotFromCapability(&model.Capability{
		PublicID:     "video-watermark-remove",
		BillingMode:  model.CapabilityBillingPerSecond,
		PricePerUnit: 0.01,
		PricingTiers: `{"480p":0.01,"720p":0.02,"1080p":0.04}`,
	}, 1, capability.BillingUsage{Seconds: 5, Resolution: "720p"})
	usd, err = capability.ChargeUSD(perSecond, capability.BillingUsage{Seconds: 5, Resolution: "720p"})
	require.NoError(t, err)
	assert.InDelta(t, 0.10, usd, 1e-9)

	usd, err = capability.ChargeUSD(perSecond, capability.BillingUsage{Seconds: 8, Resolution: "720p"})
	require.NoError(t, err)
	assert.InDelta(t, 0.16, usd, 1e-9)

	usd, err = capability.ChargeUSD(perSecond, capability.BillingUsage{Seconds: 3, Resolution: "480p"})
	require.NoError(t, err)
	assert.InDelta(t, 0.03, usd, 1e-9)

	skuCall := capability.SnapshotFromCapability(&model.Capability{
		PublicID:     "sku-call",
		BillingMode:  model.CapabilityBillingPerCall,
		PricePerUnit: 0.01,
		SkuMatchKey:  "quality",
		SkuPrices:    `[{"value":"standard","price_per_unit":0.02,"is_default":true},{"value":"hd","price_per_unit":0.05}]`,
	}, 0.5, capability.BillingUsage{SkuValue: "hd"})
	usd, err = capability.ChargeUSD(skuCall, capability.BillingUsage{SkuValue: "hd"})
	require.NoError(t, err)
	assert.InDelta(t, 0.025, usd, 1e-9)

	defaultSku := capability.SnapshotFromCapability(&model.Capability{
		PublicID:     "sku-call",
		BillingMode:  model.CapabilityBillingPerCall,
		PricePerUnit: 0.01,
		SkuMatchKey:  "quality",
		SkuPrices:    `[{"value":"standard","price_per_unit":0.02,"is_default":true},{"value":"hd","price_per_unit":0.05}]`,
	}, 0.5, capability.BillingUsage{})
	usd, err = capability.ChargeUSD(defaultSku, capability.BillingUsage{})
	require.NoError(t, err)
	assert.InDelta(t, 0.01, usd, 1e-9)

	_, err = capability.ChargeUSD(skuCall, capability.BillingUsage{SkuValue: "ultra"})
	require.ErrorIs(t, err, capability.ErrUnsupportedSKU)

	freeSku := capability.SnapshotFromCapability(&model.Capability{
		PublicID:    "free-sku",
		BillingMode: model.CapabilityBillingPerCall,
		SkuMatchKey: "quality",
		SkuPrices:   `[{"value":"hd","price_per_unit":0.05,"is_default":true}]`,
		IsFree:      true,
	}, 1, capability.BillingUsage{SkuValue: "hd"})
	usd, err = capability.ChargeUSD(freeSku, capability.BillingUsage{SkuValue: "hd"})
	require.NoError(t, err)
	assert.Equal(t, 0.0, usd)

	perToken := capability.SnapshotFromCapability(&model.Capability{
		PublicID:    "chat-white-label",
		BillingMode: model.CapabilityBillingPerToken,
		InputPrice:  1,
		OutputPrice: 2,
	}, 1, capability.BillingUsage{})
	usd, err = capability.ChargeUSD(perToken, capability.BillingUsage{PromptTokens: 1000, CompletionTokens: 500})
	require.NoError(t, err)
	assert.InDelta(t, 0.002, usd, 1e-9)

	free := capability.SnapshotFromCapability(&model.Capability{
		PublicID:     "free-tool",
		BillingMode:  model.CapabilityBillingPerCall,
		PricePerUnit: 0,
		IsFree:       true,
	}, 1, capability.BillingUsage{})
	usd, err = capability.ChargeUSD(free, capability.BillingUsage{})
	require.NoError(t, err)
	assert.Equal(t, 0.0, usd)

	unpriced := capability.SnapshotFromCapability(&model.Capability{
		PublicID:     "unpriced-tool",
		BillingMode:  model.CapabilityBillingPerCall,
		PricePerUnit: 0,
		IsFree:       false,
	}, 1, capability.BillingUsage{})
	_, err = capability.ChargeUSD(unpriced, capability.BillingUsage{})
	require.ErrorIs(t, err, capability.ErrPriceNotConfigured)
}

func TestCoreChannelTypesIncludeXingjianAndOpenAICompatible(t *testing.T) {
	types := capability.CoreChannelTypes()
	require.Len(t, types, 2)
	assert.Equal(t, 64, types[0].Type)
	assert.Equal(t, "https://nova.miaojiang.ai", types[0].DefaultBaseURL)
	assert.Equal(t, 1, types[1].Type)
	assert.True(t, capability.IsCoreChannelType(64))
	assert.True(t, capability.IsCoreChannelType(1))
	assert.False(t, capability.IsCoreChannelType(14))
}
