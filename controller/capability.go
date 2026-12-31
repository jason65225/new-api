package controller

import (
	"bytes"
	"io"
	"strconv"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service/capability"
	"github.com/gin-gonic/gin"
)

func GetCapabilityProtocols(c *gin.Context) {
	common.ApiSuccess(c, capability.List())
}

func GetCapabilityDocsCheck(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		common.ApiError(c, err)
		return
	}
	row, err := model.GetCapabilityByID(id)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, capability.CheckCapabilityDocs(row, capabilityRequestLocale(c)))
}

func GetCapabilitiesAdmin(c *gin.Context) {
	pageInfo := common.GetPageQuery(c)
	query := model.CapabilityQuery{
		Keyword:      c.Query("keyword"),
		Category:     c.Query("category"),
		ProtocolType: c.Query("protocol_type"),
	}
	if enabled := c.Query("enabled"); enabled != "" {
		value := enabled == "true" || enabled == "1"
		query.Enabled = &value
	}
	items, total, err := model.ListCapabilities(query, pageInfo.GetStartIdx(), pageInfo.GetPageSize())
	if err != nil {
		common.ApiError(c, err)
		return
	}
	pageInfo.SetTotal(int(total))
	pageInfo.SetItems(items)
	common.ApiSuccess(c, pageInfo)
}

func CreateCapability(c *gin.Context) {
	rawBody, err := io.ReadAll(c.Request.Body)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	normalizedBody, err := normalizeCapabilityWriteBody(rawBody)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	c.Request.Body = io.NopCloser(bytes.NewReader(normalizedBody))
	var capabilityRow model.Capability
	if err := c.ShouldBindJSON(&capabilityRow); err != nil {
		common.ApiError(c, err)
		return
	}
	if id := strings.TrimSpace(capabilityRow.PublicID); id == "." || id == ".." {
		common.ApiErrorT(c, "Invalid public_id")
		return
	}
	if !capability.Known(capabilityRow.ProtocolType) {
		common.ApiErrorT(c, "Unknown protocol type")
		return
	}
	applyProtocolDefaults(&capabilityRow, true)
	if err := applyDocsLayoutFromRaw(&capabilityRow, nil); err != nil {
		common.ApiError(c, err)
		return
	}
	capabilityRow.Enabled = false
	if capabilityRow.Enabled {
		if check := capability.CheckCapabilityDocs(&capabilityRow, capabilityRequestLocale(c)); !check.Complete {
			common.ApiErrorT(c, "Capability docs are incomplete")
			return
		}
	}
	if err := capabilityRow.Insert(); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, capabilityRow)
}

func UpdateCapability(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		common.ApiError(c, err)
		return
	}
	existing, err := model.GetCapabilityByID(id)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	rawBody, err := io.ReadAll(c.Request.Body)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	var rawMap map[string]any
	if err := common.Unmarshal(rawBody, &rawMap); err != nil {
		common.ApiError(c, err)
		return
	}
	normalizedBody, err := normalizeCapabilityWriteBody(rawBody)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	c.Request.Body = io.NopCloser(bytes.NewReader(normalizedBody))
	var capabilityRow model.Capability
	if err := c.ShouldBindJSON(&capabilityRow); err != nil {
		common.ApiError(c, err)
		return
	}
	capabilityRow.ID = existing.ID
	capabilityRow.CreatedTime = existing.CreatedTime
	if _, present := rawMap["docs_layout"]; !present {
		capabilityRow.DocsLayout = existing.DocsLayout
	}
	if id := strings.TrimSpace(capabilityRow.PublicID); id != existing.PublicID && (id == "." || id == "..") {
		common.ApiErrorT(c, "Invalid public_id")
		return
	}
	if !capability.Known(capabilityRow.ProtocolType) {
		common.ApiErrorT(c, "Unknown protocol type")
		return
	}
	applyProtocolDefaults(&capabilityRow, false)
	if err := capability.ValidateDocsLayout(capabilityRow.DocsLayout); err != nil {
		common.ApiError(c, err)
		return
	}
	if capabilityRow.Enabled {
		check := capability.CheckCapabilityDocs(&capabilityRow, capabilityRequestLocale(c))
		if !check.Complete {
			common.ApiErrorStatus(c, 200, common.NewMessage(capabilityDocsIncompleteMessage(capabilityRequestLocale(c))), gin.H{"data": check})
			return
		}
	}
	if err := capabilityRow.Update(); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, capabilityRow)
}

func applyDocsLayoutFromRaw(capabilityRow *model.Capability, raw any) error {
	if raw != nil {
		normalized, err := capability.NormalizeDocsLayoutJSON(raw)
		if err != nil {
			return err
		}
		if normalized == "{}" {
			normalized = ""
		}
		capabilityRow.DocsLayout = normalized
	}
	if capabilityRow.DocsLayout == "{}" {
		capabilityRow.DocsLayout = ""
	}
	return capability.ValidateDocsLayout(capabilityRow.DocsLayout)
}

func normalizeCapabilityWriteBody(rawBody []byte) ([]byte, error) {
	var rawMap map[string]any
	if err := common.Unmarshal(rawBody, &rawMap); err != nil {
		return nil, err
	}
	if rawMap == nil {
		return rawBody, nil
	}
	if value, ok := rawMap["docs_layout"]; ok {
		normalized, err := capability.NormalizeDocsLayoutJSON(value)
		if err != nil {
			return nil, err
		}
		if normalized == "{}" {
			normalized = ""
		}
		rawMap["docs_layout"] = normalized
		encoded, err := common.Marshal(rawMap)
		if err != nil {
			return nil, err
		}
		return encoded, nil
	}
	return rawBody, nil
}

func DeleteCapability(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		common.ApiError(c, err)
		return
	}
	if err := model.DeleteCapability(id); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, nil)
}

func GetPublicCapabilities(c *gin.Context) {
	items, err := model.ListEnabledCapabilities()
	if err != nil {
		common.ApiError(c, err)
		return
	}
	locale := capabilityRequestLocale(c)
	result := make([]gin.H, 0, len(items))
	for _, item := range items {
		result = append(result, gin.H{
			"public_id":        item.PublicID,
			"name":             model.CapabilityLocaleText(item.NameI18n, locale),
			"description":      model.CapabilityLocaleText(item.DescriptionI18n, locale),
			"name_i18n":        decodeCapabilityJSON(item.NameI18n),
			"description_i18n": decodeCapabilityJSON(item.DescriptionI18n),
			"category":         item.Category,
			"icon_url":         item.IconURL,
			"cover_type":       item.CoverType,
			"cover_url":        item.CoverURL,
			"endpoint_path":    item.EndpointPath,
			"http_method":      item.HTTPMethod,
			"is_async":         item.IsAsync,
			"billing_mode":     item.BillingMode,
			"price_unit":       item.PriceUnit,
			"price_per_unit":   item.PricePerUnit,
			"input_price":      item.InputPrice,
			"output_price":     item.OutputPrice,
			"pricing_tiers":    publicPricingTiers(item),
			"tiers":            publicCapabilityTiers(item),
			"is_free":          item.IsFree,
			"doc_schema":       decodeCapabilityJSON(item.DocSchema),
			"docs_layout":      capability.DecodeDocsLayout(item.DocsLayout),
			"protocol_type":    sanitizePublicProtocolType(item.ProtocolType),
			"showcase_enabled": item.ShowcaseEnabled,
			"display_pattern":  item.DisplayPattern,
			"showcase_samples": publicShowcaseSamplesFor(item, locale),
		})
	}
	common.ApiSuccess(c, result)
}

func applyProtocolDefaults(capabilityRow *model.Capability, fillAsync bool) {
	adapter, ok := capability.Get(capabilityRow.ProtocolType)
	if !ok {
		return
	}
	template := adapter.Template()
	if strings.TrimSpace(capabilityRow.EndpointPath) == "" {
		capabilityRow.EndpointPath = template.EndpointPath
	}
	if strings.TrimSpace(capabilityRow.HTTPMethod) == "" {
		capabilityRow.HTTPMethod = template.HTTPMethod
	}
	if fillAsync && !capabilityRow.IsAsync {
		capabilityRow.IsAsync = template.IsAsync
	}
	if strings.TrimSpace(capabilityRow.DocSchema) == "" {
		capabilityRow.DocSchema = template.DefaultDocSchema
	}
}

func publicCapabilityTiers(item *model.Capability) []gin.H {
	param := strings.TrimSpace(item.SkuMatchKey)
	if param == "" || strings.EqualFold(param, "sku") {
		param = "resolution"
	}
	tiers := make([]gin.H, 0)
	for _, sku := range item.SkuPriceList() {
		tiers = append(tiers, gin.H{
			"param":     param,
			"value":     sku.Value,
			"price_usd": sku.PricePerUnit,
		})
	}
	if len(tiers) > 0 {
		return tiers
	}
	for value, price := range item.PricingTierMap() {
		tiers = append(tiers, gin.H{
			"param":     param,
			"value":     value,
			"price_usd": price,
		})
	}
	return tiers
}

func publicPricingTiers(item *model.Capability) map[string]float64 {
	tiers := map[string]float64{}
	for _, tier := range publicCapabilityTiers(item) {
		value, _ := tier["value"].(string)
		price, _ := tier["price_usd"].(float64)
		if value != "" {
			tiers[value] = price
		}
	}
	if len(tiers) > 0 {
		return tiers
	}
	return item.PricingTierMap()
}

func decodeCapabilityJSON(raw string) any {
	if strings.TrimSpace(raw) == "" {
		return gin.H{}
	}
	var value any
	if err := common.UnmarshalJsonStr(raw, &value); err != nil {
		return raw
	}
	return value
}

func capabilityDocsIncompleteMessage(lang string) string {
	switch {
	case strings.HasPrefix(strings.ToLower(lang), "zh-tw") || strings.HasPrefix(strings.ToLower(lang), "zh-hant"):
		return "能力文件尚未完整，無法啟用"
	case strings.HasPrefix(strings.ToLower(lang), "zh"):
		return "能力文档尚未完整，无法启用"
	default:
		return "Capability docs are incomplete"
	}
}

func capabilityRequestLocale(c *gin.Context) string {
	if locale := strings.TrimSpace(c.Query("locale")); locale != "" {
		return locale
	}
	if locale := strings.TrimSpace(c.GetHeader("X-Language")); locale != "" {
		return locale
	}
	return c.GetHeader("Accept-Language")
}

func sanitizePublicProtocolType(protocolType string) string {
	trimmed := strings.TrimSpace(protocolType)
	switch strings.ToLower(trimmed) {
	case "xingjian_sync_tool":
		return "sync_tool"
	case "xingjian_async_task":
		return "async_task"
	}
	lower := strings.ToLower(trimmed)
	if strings.Contains(lower, "xingjian") {
		cleaned := strings.ReplaceAll(lower, "xingjian_", "")
		cleaned = strings.ReplaceAll(cleaned, "xingjian-", "")
		cleaned = strings.ReplaceAll(cleaned, "xingjian", "")
		cleaned = strings.Trim(cleaned, "_- ")
		if cleaned != "" {
			return cleaned
		}
		return "tool"
	}
	return trimmed
}
