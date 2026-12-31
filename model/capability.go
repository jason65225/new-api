package model

import (
	"errors"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"gorm.io/gorm"
)

// CapabilitySkuPrice is one admin-managed SKU row for a capability.
type CapabilitySkuPrice struct {
	Value        string  `json:"value"`
	Label        string  `json:"label,omitempty"`
	PricePerUnit float64 `json:"price_per_unit"`
	IsDefault    bool    `json:"is_default,omitempty"`
}

const (
	CapabilityBillingPerCall   = "per_call"
	CapabilityBillingPerSecond = "per_second"
	CapabilityBillingPerToken  = "per_token"
)

type Capability struct {
	ID              int     `json:"id"`
	PublicID        string  `json:"public_id" gorm:"size:128;uniqueIndex;not null"`
	UpstreamModel   string  `json:"upstream_model" gorm:"size:191;index;not null"`
	ChannelID       int     `json:"channel_id" gorm:"index"`
	ProtocolType    string  `json:"protocol_type" gorm:"size:64;index;not null"`
	Category        string  `json:"category" gorm:"size:64;index;not null"`
	EndpointPath    string  `json:"endpoint_path" gorm:"size:191"`
	HTTPMethod      string  `json:"http_method" gorm:"size:16"`
	IsAsync         bool    `json:"is_async"`
	NameI18n        string  `json:"name_i18n" gorm:"type:text"`
	DescriptionI18n string  `json:"description_i18n" gorm:"type:text"`
	DocSchema       string  `json:"doc_schema" gorm:"type:text"`
	DocsLayout      string  `json:"docs_layout" gorm:"type:text"`
	IconURL         string  `json:"icon_url" gorm:"size:512"`
	CoverType       string  `json:"cover_type" gorm:"size:16"`
	CoverURL        string  `json:"cover_url" gorm:"size:512"`
	BillingMode     string  `json:"billing_mode" gorm:"size:32"`
	PriceUnit       string  `json:"price_unit" gorm:"size:32"`
	PricePerUnit    float64 `json:"price_per_unit"`
	InputPrice      float64 `json:"input_price"`
	OutputPrice     float64 `json:"output_price"`
	PricingTiers    string  `json:"pricing_tiers" gorm:"type:text"`
	SkuMatchKey     string  `json:"sku_match_key" gorm:"size:64"`
	SkuPrices       string  `json:"sku_prices" gorm:"type:text"`
	IsFree          bool    `json:"is_free"`
	ProtocolConfig  string  `json:"protocol_config" gorm:"type:text"`
	Enabled         bool    `json:"enabled" gorm:"index"`
	SortOrder       int     `json:"sort_order" gorm:"index"`
	ShowcaseEnabled bool    `json:"showcase_enabled"`
	DisplayPattern  string  `json:"display_pattern" gorm:"size:8"`
	CreatedTime     int64   `json:"created_time" gorm:"bigint"`
	UpdatedTime     int64   `json:"updated_time" gorm:"bigint"`
}

func (Capability) TableName() string {
	return "capabilities"
}

func CapabilityLocaleText(raw string, locale string) string {
	values := map[string]string{}
	if strings.TrimSpace(raw) != "" {
		_ = common.UnmarshalJsonStr(raw, &values)
	}
	for _, key := range capabilityLocaleFallbacks(locale) {
		if text := strings.TrimSpace(values[key]); text != "" {
			return text
		}
	}
	for _, text := range values {
		if strings.TrimSpace(text) != "" {
			return text
		}
	}
	return ""
}

func capabilityLocaleFallbacks(locale string) []string {
	normalized := strings.TrimSpace(locale)
	lower := strings.ToLower(strings.ReplaceAll(normalized, "_", "-"))
	switch {
	case lower == "zh-tw" || lower == "zhtw" || lower == "zh-hk" || lower == "zh-mo" || strings.HasPrefix(lower, "zh-hant"):
		return []string{"zh-TW", "en"}
	case lower == "zh" || lower == "zh-cn" || lower == "zhcn" || lower == "zh-hans" || strings.HasPrefix(lower, "zh-hans"):
		// Public catalog prefers Traditional Chinese when Simplified is absent.
		return []string{"zh-TW", "zh-CN", "zh", "en"}
	case lower == "en" || strings.HasPrefix(lower, "en-"):
		return []string{"en", "zh-TW"}
	case lower == "es" || strings.HasPrefix(lower, "es-"):
		return []string{"es", "en", "zh-TW"}
	case lower == "fr" || strings.HasPrefix(lower, "fr-"):
		return []string{"fr", "en", "zh-TW"}
	case lower == "ru" || strings.HasPrefix(lower, "ru-"):
		return []string{"ru", "en", "zh-TW"}
	case lower == "ja" || strings.HasPrefix(lower, "ja-"):
		return []string{"ja", "en", "zh-TW"}
	case lower == "vi" || strings.HasPrefix(lower, "vi-"):
		return []string{"vi", "en", "zh-TW"}
	}
	if normalized == "" {
		return []string{"en", "zh-TW"}
	}
	return []string{normalized, "en", "zh-TW"}
}

func (capability *Capability) Normalize() {
	capability.PublicID = strings.TrimSpace(capability.PublicID)
	capability.UpstreamModel = strings.TrimSpace(capability.UpstreamModel)
	capability.ProtocolType = strings.TrimSpace(capability.ProtocolType)
	capability.Category = strings.TrimSpace(capability.Category)
	capability.EndpointPath = strings.TrimSpace(capability.EndpointPath)
	capability.HTTPMethod = strings.ToUpper(strings.TrimSpace(capability.HTTPMethod))
	capability.CoverType = strings.TrimSpace(capability.CoverType)
	capability.BillingMode = strings.TrimSpace(capability.BillingMode)
	capability.PriceUnit = strings.TrimSpace(capability.PriceUnit)
	capability.PricingTiers = strings.TrimSpace(capability.PricingTiers)
	capability.SkuMatchKey = strings.TrimSpace(capability.SkuMatchKey)
	capability.SkuPrices = strings.TrimSpace(capability.SkuPrices)
	capability.DocsLayout = strings.TrimSpace(capability.DocsLayout)
	capability.migrateLegacyPricingTiers()
	if capability.HTTPMethod == "" {
		capability.HTTPMethod = "POST"
	}
	if capability.BillingMode == "" {
		capability.BillingMode = CapabilityBillingPerCall
	}
	capability.DisplayPattern = strings.ToUpper(strings.TrimSpace(capability.DisplayPattern))
	if capability.DisplayPattern == "" {
		capability.DisplayPattern = SuggestDisplayPattern(capability)
	}
	if IsWatermarkCapability(capability.PublicID) {
		capability.DisplayPattern = "P1"
	}
}

func (capability *Capability) migrateLegacyPricingTiers() {
	if capability.SkuPrices != "" || capability.PricingTiers == "" {
		return
	}
	tiers := map[string]float64{}
	if err := common.UnmarshalJsonStr(capability.PricingTiers, &tiers); err != nil {
		return
	}
	prices := make([]CapabilitySkuPrice, 0, len(tiers))
	for value, price := range tiers {
		value = strings.TrimSpace(value)
		if value == "" {
			continue
		}
		prices = append(prices, CapabilitySkuPrice{Value: value, PricePerUnit: price})
	}
	if len(prices) == 0 {
		return
	}
	encoded, err := common.Marshal(prices)
	if err != nil {
		return
	}
	capability.SkuPrices = string(encoded)
	if capability.SkuMatchKey == "" {
		capability.SkuMatchKey = "resolution"
	}
}

func (capability *Capability) Validate() error {
	capability.Normalize()
	if capability.PublicID == "" {
		return errors.New("public_id is required")
	}
	if strings.Contains(capability.PublicID, "/") {
		return errors.New("public_id must not contain '/'")
	}
	if capability.UpstreamModel == "" {
		return errors.New("upstream_model is required")
	}
	if capability.ProtocolType == "" {
		return errors.New("protocol_type is required")
	}
	if capability.Category == "" {
		return errors.New("category is required")
	}
	switch capability.CoverType {
	case "", "image", "video":
	default:
		return errors.New("cover_type must be empty, image, or video")
	}
	switch capability.BillingMode {
	case CapabilityBillingPerCall, CapabilityBillingPerSecond, CapabilityBillingPerToken:
	default:
		return errors.New("billing_mode must be per_call, per_second, or per_token")
	}
	switch capability.DisplayPattern {
	case "", "P1", "P2", "P3", "P4", "P5":
	default:
		return errors.New("display_pattern must be P1, P2, P3, P4, or P5")
	}
	if capability.PricePerUnit < 0 || capability.InputPrice < 0 || capability.OutputPrice < 0 {
		return errors.New("price fields must not be negative")
	}
	if !capability.IsFree && !capabilityHasExplicitPrice(capability) {
		return errors.New("price must be greater than 0 unless the capability is free")
	}
	if capability.PricingTiers != "" {
		tiers := map[string]float64{}
		if err := common.UnmarshalJsonStr(capability.PricingTiers, &tiers); err != nil {
			return errors.New("pricing_tiers must be a JSON object of dimension prices")
		}
		for key, price := range tiers {
			if strings.TrimSpace(key) == "" {
				return errors.New("pricing_tiers keys must not be empty")
			}
			if price < 0 {
				return errors.New("pricing_tiers prices must not be negative")
			}
		}
	}
	if capability.SkuPrices != "" {
		prices := capability.SkuPriceList()
		if prices == nil {
			return errors.New("sku_prices must be a JSON array of SKU rows")
		}
		seen := map[string]struct{}{}
		defaults := 0
		for _, sku := range prices {
			if strings.TrimSpace(sku.Value) == "" {
				return errors.New("sku_prices values must not be empty")
			}
			if sku.PricePerUnit < 0 {
				return errors.New("sku_prices prices must not be negative")
			}
			key := strings.ToLower(strings.TrimSpace(sku.Value))
			if _, ok := seen[key]; ok {
				return errors.New("sku_prices values must be unique")
			}
			seen[key] = struct{}{}
			if sku.IsDefault {
				defaults++
			}
		}
		if defaults > 1 {
			return errors.New("sku_prices can have only one default SKU")
		}
		if capability.SkuMatchKey == "" {
			return errors.New("sku_match_key is required when sku_prices are configured")
		}
	}
	return nil
}

func capabilityHasExplicitPrice(capability *Capability) bool {
	if capability.PricePerUnit > 0 || capability.InputPrice > 0 || capability.OutputPrice > 0 {
		return true
	}
	for _, sku := range capability.SkuPriceList() {
		if sku.PricePerUnit > 0 {
			return true
		}
	}
	for _, price := range capability.PricingTierMap() {
		if price > 0 {
			return true
		}
	}
	return false
}

func (capability *Capability) PricingTierMap() map[string]float64 {
	tiers := map[string]float64{}
	if capability == nil {
		return tiers
	}
	for _, sku := range capability.SkuPriceList() {
		tiers[strings.ToLower(strings.TrimSpace(sku.Value))] = sku.PricePerUnit
	}
	if len(tiers) > 0 {
		return tiers
	}
	if strings.TrimSpace(capability.PricingTiers) == "" {
		return tiers
	}
	_ = common.UnmarshalJsonStr(capability.PricingTiers, &tiers)
	return tiers
}

func (capability *Capability) SkuPriceList() []CapabilitySkuPrice {
	if capability == nil || strings.TrimSpace(capability.SkuPrices) == "" {
		return nil
	}
	var prices []CapabilitySkuPrice
	if err := common.UnmarshalJsonStr(capability.SkuPrices, &prices); err != nil {
		return nil
	}
	return prices
}

func (capability *Capability) HasSkuPricing() bool {
	return capability != nil && strings.TrimSpace(capability.SkuMatchKey) != "" && len(capability.SkuPriceList()) > 0
}

func (capability *Capability) MatchSku(value string) (CapabilitySkuPrice, bool) {
	wanted := strings.ToLower(strings.TrimSpace(value))
	var fallback CapabilitySkuPrice
	hasDefault := false
	for _, sku := range capability.SkuPriceList() {
		if strings.ToLower(strings.TrimSpace(sku.Value)) == wanted && wanted != "" {
			return sku, true
		}
		if sku.IsDefault && !hasDefault {
			fallback = sku
			hasDefault = true
		}
	}
	if wanted == "" && hasDefault {
		return fallback, true
	}
	return CapabilitySkuPrice{}, false
}

func GetEnabledCapabilityByPublicID(publicID string) (*Capability, error) {
	publicID = strings.TrimSpace(publicID)
	if publicID == "" || DB == nil {
		return nil, nil
	}
	var capability Capability
	err := DB.Where("public_id = ? AND enabled = ?", publicID, true).First(&capability).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &capability, nil
}

func GetCapabilityByID(id int) (*Capability, error) {
	var capability Capability
	if err := DB.First(&capability, id).Error; err != nil {
		return nil, err
	}
	return &capability, nil
}

type CapabilityQuery struct {
	Keyword      string
	Category     string
	ProtocolType string
	Enabled      *bool
}

func ListCapabilities(query CapabilityQuery, startIdx int, pageSize int) ([]*Capability, int64, error) {
	tx := DB.Model(&Capability{})
	if keyword := strings.TrimSpace(query.Keyword); keyword != "" {
		like := "%" + keyword + "%"
		tx = tx.Where("public_id LIKE ? OR upstream_model LIKE ? OR name_i18n LIKE ?", like, like, like)
	}
	if query.Category != "" {
		tx = tx.Where("category = ?", query.Category)
	}
	if query.ProtocolType != "" {
		tx = tx.Where("protocol_type = ?", query.ProtocolType)
	}
	if query.Enabled != nil {
		tx = tx.Where("enabled = ?", *query.Enabled)
	}
	var total int64
	if err := tx.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	var items []*Capability
	err := tx.Order("sort_order asc, id asc").Offset(startIdx).Limit(pageSize).Find(&items).Error
	return items, total, err
}

func ListEnabledCapabilities() ([]*Capability, error) {
	var items []*Capability
	err := DB.Where("enabled = ?", true).Order("sort_order asc, id asc").Find(&items).Error
	return items, err
}

func (capability *Capability) Insert() error {
	if err := capability.Validate(); err != nil {
		return err
	}
	now := common.GetTimestamp()
	capability.CreatedTime = now
	capability.UpdatedTime = now
	return DB.Create(capability).Error
}

func (capability *Capability) Update() error {
	if capability.ID <= 0 {
		return errors.New("id is required")
	}
	if err := capability.Validate(); err != nil {
		return err
	}
	capability.UpdatedTime = common.GetTimestamp()
	return DB.Model(&Capability{}).Where("id = ?", capability.ID).Updates(map[string]any{
		"public_id":        capability.PublicID,
		"upstream_model":   capability.UpstreamModel,
		"channel_id":       capability.ChannelID,
		"protocol_type":    capability.ProtocolType,
		"category":         capability.Category,
		"endpoint_path":    capability.EndpointPath,
		"http_method":      capability.HTTPMethod,
		"is_async":         capability.IsAsync,
		"name_i18n":        capability.NameI18n,
		"description_i18n": capability.DescriptionI18n,
		"doc_schema":       capability.DocSchema,
		"docs_layout":      capability.DocsLayout,
		"icon_url":         capability.IconURL,
		"cover_type":       capability.CoverType,
		"cover_url":        capability.CoverURL,
		"billing_mode":     capability.BillingMode,
		"price_unit":       capability.PriceUnit,
		"price_per_unit":   capability.PricePerUnit,
		"input_price":      capability.InputPrice,
		"output_price":     capability.OutputPrice,
		"pricing_tiers":    capability.PricingTiers,
		"sku_match_key":    capability.SkuMatchKey,
		"sku_prices":       capability.SkuPrices,
		"is_free":          capability.IsFree,
		"protocol_config":  capability.ProtocolConfig,
		"enabled":          capability.Enabled,
		"sort_order":       capability.SortOrder,
		"showcase_enabled": capability.ShowcaseEnabled,
		"display_pattern":  capability.DisplayPattern,
		"updated_time":     capability.UpdatedTime,
	}).Error
}

func DeleteCapability(id int) error {
	return DB.Delete(&Capability{}, id).Error
}

func SeedCapabilitiesIfEmpty() error {
	if DB == nil {
		return nil
	}
	var count int64
	if err := DB.Model(&Capability{}).Count(&count).Error; err != nil {
		return err
	}
	now := common.GetTimestamp()
	seeds := defaultCapabilitySeeds()
	if count == 0 {
		for i := range seeds {
			seeds[i].CreatedTime = now
			seeds[i].UpdatedTime = now
			seeds[i].Enabled = true
		}
		return DB.Create(&seeds).Error
	}
	for i := range seeds {
		var existing Capability
		err := DB.Where("public_id = ?", seeds[i].PublicID).First(&existing).Error
		if err == nil {
			continue
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		seeds[i].CreatedTime = now
		seeds[i].UpdatedTime = now
		seeds[i].Enabled = true
		if err := DB.Create(&seeds[i]).Error; err != nil {
			return err
		}
	}
	return nil
}

func defaultCapabilitySeeds() []Capability {
	return []Capability{
		seedCapability("moderation-multimodal", "xj/moderation", "xingjian_sync_tool", "moderation", "/v1/moderations", false, 10, CapabilityBillingPerCall, "call",
			`{"zh-CN":"多模态审核","zh-TW":"多模態審核","en":"Multimodal moderation"}`,
			`{"zh-CN":"审核文本与多模态内容是否合规","zh-TW":"審核文字與多模態內容是否合規","en":"Check text and multimodal content for policy compliance"}`,
			seedDoc("/v1/moderations", "moderation-multimodal", `{"model":"moderation-multimodal","input":"example"}`)),
		seedCapability("video-watermark-remove", "xj/video_remove_watermark", "xingjian_async_task", "video", "/v1/videos", true, 20, CapabilityBillingPerSecond, "second",
			`{"zh-CN":"视频去水印","zh-TW":"影片去浮水印","en":"Video watermark removal"}`,
			`{"zh-CN":"去除视频中的水印并返回处理后的视频","zh-TW":"去除影片中的浮水印並返回處理後的影片","en":"Remove watermarks from a video and return the processed file"}`,
			seedDoc("/v1/videos", "video-watermark-remove", `{"model":"video-watermark-remove","video_url":"https://cdn.example.com/sample.mp4","resolution":"480p"}`)),
		seedCapability("video-watermark-remove-audit", "xj/video_remove_watermark_audit", "xingjian_async_task", "video", "/v1/videos", true, 25, CapabilityBillingPerSecond, "second",
			`{"zh-CN":"视频去水印局部重绘","zh-TW":"影片去浮水印局部重繪","en":"Video watermark removal inpaint"}`,
			`{"zh-CN":"通过局部重绘去除视频中的水印","zh-TW":"透過局部重繪去除影片中的浮水印","en":"Remove watermarks from a video by inpainting the marked region"}`,
			seedDoc("/v1/videos", "video-watermark-remove-audit", `{"model":"video-watermark-remove-audit","video_url":"https://cdn.example.com/sample.mp4","resolution":"480p"}`)),
		seedCapability("video-watermark-remove-vsr", "xj/video_remove_watermark_vsr", "xingjian_async_task", "video", "/v1/videos", true, 30, CapabilityBillingPerSecond, "second",
			`{"zh-CN":"视频去水印增强","zh-TW":"影片去浮水印增強","en":"Video watermark removal VSR"}`,
			`{"zh-CN":"去水印同时提升画面清晰度","zh-TW":"去浮水印同時提升畫面清晰度","en":"Remove watermarks while enhancing video resolution"}`,
			seedDoc("/v1/videos", "video-watermark-remove-vsr", `{"model":"video-watermark-remove-vsr","video_url":"https://cdn.example.com/sample.mp4","resolution":"480p"}`)),
		seedCapability("video-upscale", "xj/video_upscale", "xingjian_async_task", "video", "/v1/videos", true, 40, CapabilityBillingPerSecond, "second",
			`{"zh-CN":"视频超清放大","zh-TW":"影片超清放大","en":"Video upscale"}`,
			`{"zh-CN":"提升视频分辨率与清晰度","zh-TW":"提升影片解析度與清晰度","en":"Increase video resolution and clarity"}`,
			seedDoc("/v1/videos", "video-upscale", `{"model":"video-upscale","video_url":"https://cdn.example.com/sample.mp4","resolution":"480p"}`)),
		seedCapability("video-subtitle-render", "xj/xingjian_subtitle_render", "xingjian_async_task", "video", "/v1/videos", true, 50, CapabilityBillingPerSecond, "second",
			`{"zh-CN":"视频字幕压制","zh-TW":"影片字幕壓製","en":"Video subtitle render"}`,
			`{"zh-CN":"将字幕压制到视频画面中","zh-TW":"將字幕壓製到影片畫面中","en":"Burn subtitles into a video"}`,
			seedDoc("/v1/videos", "video-subtitle-render", `{"model":"video-subtitle-render","video_url":"https://cdn.example.com/sample.mp4","resolution":"480p"}`)),
		seedCapability("image-watermark-remove", "xj/image_remove_watermark", "xingjian_sync_tool", "image", "/v1/images/edits", false, 60, CapabilityBillingPerCall, "call",
			`{"zh-CN":"图片去水印","zh-TW":"圖片去浮水印","en":"Image watermark removal"}`,
			`{"zh-CN":"去除图片中的水印","zh-TW":"去除圖片中的浮水印","en":"Remove watermarks from an image"}`,
			seedDoc("/v1/images/edits", "image-watermark-remove", `{"model":"image-watermark-remove","image_url":"https://cdn.example.com/sample.png"}`)),
		seedCapability("audio-asr", "xj/audio_subtitles_asr", "xingjian_sync_tool", "audio", "/v1/audio/transcriptions", false, 70, CapabilityBillingPerCall, "call",
			`{"zh-CN":"音频转写","zh-TW":"音訊轉寫","en":"Audio transcription"}`,
			`{"zh-CN":"将音频转写为文本","zh-TW":"將音訊轉寫為文字","en":"Transcribe audio into text"}`,
			seedDoc("/v1/audio/transcriptions", "audio-asr", `{"model":"audio-asr"}`)),
		seedCapability("audio-subtitles-auto", "xj/audio_subtitles_auto", "xingjian_sync_tool", "audio", "/v1/audio/transcriptions", false, 80, CapabilityBillingPerCall, "call",
			`{"zh-CN":"音频自动字幕","zh-TW":"音訊自動字幕","en":"Automatic audio subtitles"}`,
			`{"zh-CN":"根据音频自动生成字幕","zh-TW":"根據音訊自動產生字幕","en":"Generate subtitles from audio automatically"}`,
			seedDoc("/v1/audio/transcriptions", "audio-subtitles-auto", `{"model":"audio-subtitles-auto"}`)),
		seedCapability("audio-subtitles-translate", "xj/audio_subtitles_translate", "xingjian_sync_tool", "audio", "/v1/chat/completions", false, 90, CapabilityBillingPerCall, "call",
			`{"zh-CN":"字幕翻译","zh-TW":"字幕翻譯","en":"Subtitle translation"}`,
			`{"zh-CN":"将字幕翻译为目标语言","zh-TW":"將字幕翻譯為目標語言","en":"Translate subtitles into the target language"}`,
			seedDoc("/v1/chat/completions", "audio-subtitles-translate", `{"model":"audio-subtitles-translate","messages":[{"role":"user","content":"{}"}]}`)),
	}
}

func seedCapability(publicID, upstream, protocol, category, endpoint string, async bool, sortOrder int, billingMode, priceUnit, nameI18n, descriptionI18n, docSchema string) Capability {
	method := "POST"
	return Capability{
		PublicID:        publicID,
		UpstreamModel:   upstream,
		ProtocolType:    protocol,
		Category:        category,
		EndpointPath:    endpoint,
		HTTPMethod:      method,
		IsAsync:         async,
		NameI18n:        nameI18n,
		DescriptionI18n: descriptionI18n,
		DocSchema:       docSchema,
		BillingMode:     billingMode,
		PriceUnit:       priceUnit,
		SortOrder:       sortOrder,
		Enabled:         true,
	}
}

func seedDoc(endpoint, publicID, example string) string {
	return `{"endpoint":"` + endpoint + `","parameters":[{"name":"model","in":"body","required":true,"description_i18n":{"zh-CN":"能力公开 ID","zh-TW":"能力公開 ID","en":"Capability public ID"}}],"example_request":` + example + `,"example_response":{"model":"` + publicID + `"}}`
}
