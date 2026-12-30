package controller

import (
	"fmt"
	"net/http"
	"strconv"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
)

func publicShowcaseSamplesFor(item *model.Capability, locale string) []model.PublicShowcaseSample {
	if item == nil || !item.ShowcaseEnabled {
		return []model.PublicShowcaseSample{}
	}
	samples, err := model.ListPublishedShowcaseSamples(item.ID)
	if err != nil {
		return []model.PublicShowcaseSample{}
	}
	out := make([]model.PublicShowcaseSample, 0, len(samples))
	for _, sample := range samples {
		pub := model.ToPublicShowcaseSample(sample, locale)
		pub.ChargeFormula = model.ShowcaseChargeFormula(item, sample)
		out = append(out, pub)
	}
	return out
}

func GetPublicHomeFeatured(c *gin.Context) {
	locale := capabilityRequestLocale(c)
	common.ApiSuccess(c, model.ListPublicHomeFeatured(locale))
}

func GetPublicCapabilityShowcase(c *gin.Context) {
	publicID := strings.TrimSpace(c.Param("public_id"))
	item, err := model.GetEnabledCapabilityByPublicID(publicID)
	if err != nil || item == nil {
		common.ApiErrorT(c, "Capability not found")
		return
	}
	locale := capabilityRequestLocale(c)
	common.ApiSuccess(c, gin.H{
		"public_id":        item.PublicID,
		"showcase_enabled": item.ShowcaseEnabled,
		"display_pattern":  item.DisplayPattern,
		"samples":          publicShowcaseSamplesFor(item, locale),
	})
}

func GetCapabilityShowcaseAdmin(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		common.ApiError(c, err)
		return
	}
	capability, err := model.GetCapabilityByID(id)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	samples, err := model.ListShowcaseSamples(id)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{
		"capability":        capability,
		"samples":           samples,
		"suggested_pattern": model.SuggestDisplayPattern(capability),
		"locked_pattern":    model.IsWatermarkCapability(capability.PublicID),
	})
}

func CreateCapabilityShowcaseSample(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		common.ApiError(c, err)
		return
	}
	capability, err := model.GetCapabilityByID(id)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	var sample model.CapabilityShowcaseSample
	if err := c.ShouldBindJSON(&sample); err != nil {
		common.ApiError(c, err)
		return
	}
	sample.ID = 0
	sample.CapabilityID = capability.ID
	sample.CreatedBy = c.GetInt("id")
	sample.UpdatedBy = sample.CreatedBy
	publishing := sample.Status == model.ShowcaseStatusPublished
	if err := model.ValidateShowcaseSample(&sample, capability, publishing); err != nil {
		common.ApiError(c, err)
		return
	}
	if err := sample.Insert(); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, sample)
}

func UpdateCapabilityShowcaseSample(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("sample_id"))
	if err != nil {
		common.ApiError(c, err)
		return
	}
	existing, err := model.GetShowcaseSampleByID(id)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	capability, err := model.GetCapabilityByID(existing.CapabilityID)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	var sample model.CapabilityShowcaseSample
	if err := c.ShouldBindJSON(&sample); err != nil {
		common.ApiError(c, err)
		return
	}
	sample.ID = existing.ID
	sample.CapabilityID = existing.CapabilityID
	sample.CreatedBy = existing.CreatedBy
	sample.CreatedTime = existing.CreatedTime
	sample.UpdatedBy = c.GetInt("id")
	if sample.SourceLogRef == "" {
		sample.SourceLogRef = existing.SourceLogRef
	}
	publishing := sample.Status == model.ShowcaseStatusPublished
	if err := model.ValidateShowcaseSample(&sample, capability, publishing); err != nil {
		common.ApiError(c, err)
		return
	}
	if err := sample.Update(); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, sample)
}

func DeleteCapabilityShowcaseSample(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("sample_id"))
	if err != nil {
		common.ApiError(c, err)
		return
	}
	if err := model.DeleteShowcaseSample(id); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, nil)
}

func ReorderCapabilityShowcaseSamples(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		common.ApiError(c, err)
		return
	}
	var payload struct {
		IDs []int `json:"ids"`
	}
	if err := c.ShouldBindJSON(&payload); err != nil {
		common.ApiError(c, err)
		return
	}
	if err := model.ReorderShowcaseSamples(id, payload.IDs); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, nil)
}

func importedRequestParams(raw any) map[string]any {
	switch value := raw.(type) {
	case map[string]any:
		return value
	case string:
		parsed := map[string]any{}
		if err := common.UnmarshalJsonStr(value, &parsed); err == nil {
			return parsed
		}
	}
	return map[string]any{}
}

func publicCapabilityIDForLog(modelName string) string {
	modelName = strings.TrimSpace(modelName)
	if modelName == "" {
		return ""
	}
	var items []model.Capability
	if err := model.DB.Find(&items).Error; err != nil {
		return ""
	}
	for i := range items {
		item := items[i]
		if item.PublicID == modelName || item.UpstreamModel == modelName {
			return item.PublicID
		}
	}
	if strings.Contains(modelName, "/") {
		return ""
	}
	return modelName
}

func ImportCapabilityShowcaseFromLog(c *gin.Context) {
	ref := strings.TrimSpace(c.Query("ref"))
	if ref == "" {
		var payload struct {
			Ref string `json:"ref"`
		}
		_ = c.ShouldBindJSON(&payload)
		ref = strings.TrimSpace(payload.Ref)
	}
	log, err := model.GetLogByIDOrRequestID(ref)
	if err != nil {
		common.ApiErrorT(c, "API call log not found")
		return
	}
	charge := 0.0
	if common.QuotaPerUnit > 0 {
		charge = float64(log.Quota) / common.QuotaPerUnit
	}
	var elapsed *int
	if log.UseTime > 0 {
		ms := log.UseTime * 1000
		elapsed = &ms
	}
	requestParams := map[string]any{}
	responseSnapshot := gin.H{}
	if strings.TrimSpace(log.Other) != "" {
		var other map[string]any
		if err := common.UnmarshalJsonStr(log.Other, &other); err == nil {
			if raw, ok := other["request"]; ok {
				requestParams = importedRequestParams(raw)
			}
			if raw, ok := other["response"]; ok {
				if mapped, ok := raw.(map[string]any); ok {
					responseSnapshot = mapped
				}
			}
		}
	}
	publicModel := publicCapabilityIDForLog(log.ModelName)
	if publicModel != "" {
		requestParams["model"] = publicModel
	} else {
		delete(requestParams, "model")
	}
	common.ApiSuccess(c, gin.H{
		"request_params":    requestParams,
		"response_snapshot": responseSnapshot,
		"charge_usd":        charge,
		"charged_at":        log.CreatedAt,
		"elapsed_ms":        elapsed,
		"source_log_ref":    fmt.Sprintf("%d", log.Id),
		"request_id":        log.RequestId,
	})
}

func GetHomeFeaturedAdmin(c *gin.Context) {
	common.ApiSuccess(c, model.GetHomeFeaturedConfig())
}

func UpdateHomeFeaturedAdmin(c *gin.Context) {
	var items []model.HomeFeaturedItem
	if err := c.ShouldBindJSON(&items); err != nil {
		common.ApiError(c, err)
		return
	}
	if err := model.SaveHomeFeaturedConfig(items); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, model.GetHomeFeaturedConfig())
}

func UpdateCapabilityShowcaseSettings(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		common.ApiError(c, err)
		return
	}
	capability, err := model.GetCapabilityByID(id)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	var payload struct {
		ShowcaseEnabled bool   `json:"showcase_enabled"`
		DisplayPattern  string `json:"display_pattern"`
	}
	if err := c.ShouldBindJSON(&payload); err != nil {
		common.ApiError(c, err)
		return
	}
	capability.ShowcaseEnabled = payload.ShowcaseEnabled
	capability.DisplayPattern = payload.DisplayPattern
	capability.Normalize()
	if model.IsWatermarkCapability(capability.PublicID) {
		capability.DisplayPattern = "P1"
	}
	samples, err := model.ListShowcaseSamples(capability.ID)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	for _, sample := range samples {
		if err := model.ValidateShowcaseSample(sample, capability, sample.Status == model.ShowcaseStatusPublished); err != nil {
			common.ApiErrorStatus(c, http.StatusBadRequest, common.NewMessage("Existing samples are not compatible with this display pattern: "+err.Error()))
			return
		}
	}
	if err := capability.Update(); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, capability)
}
