package controller

import (
	"net/http"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service/publicapi"
	"github.com/gin-gonic/gin"
)

func GetPublicKey(c *gin.Context) {
	token, ok := publicAccountToken(c)
	if !ok {
		return
	}
	status := "disabled"
	if token.Status == common.TokenStatusEnabled {
		status = "enabled"
	}
	var expiresAt any
	if token.ExpiredTime > 0 {
		expiresAt = token.ExpiredTime
	}
	var lastUsed any
	if token.AccessedTime > 0 {
		lastUsed = token.AccessedTime
	}
	limit := gin.H{
		"unlimited":     token.UnlimitedQuota,
		"total_usd":     nil,
		"used_usd":      publicapi.QuotaUSD(token.UsedQuota, common.QuotaPerUnit),
		"remaining_usd": nil,
	}
	if !token.UnlimitedQuota {
		total := token.RemainQuota + token.UsedQuota
		limit["total_usd"] = publicapi.QuotaUSD(total, common.QuotaPerUnit)
		limit["remaining_usd"] = publicapi.QuotaUSD(token.RemainQuota, common.QuotaPerUnit)
	}
	c.JSON(http.StatusOK, gin.H{
		"object":       "api_key",
		"name":         token.Name,
		"status":       status,
		"created_at":   token.CreatedTime,
		"expires_at":   expiresAt,
		"last_used_at": lastUsed,
		"limit":        limit,
		"capabilities": publicKeyCapabilities(c, token),
	})
}

func GetPublicBalance(c *gin.Context) {
	userID := c.GetInt("id")
	quota, err := model.GetUserQuota(userID, false)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": gin.H{"message": "balance unavailable", "code": "service_unavailable"}})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"object":        "balance",
		"currency":      "USD",
		"available_usd": publicapi.QuotaUSD(quota, common.QuotaPerUnit),
	})
}

func GetPublicCapabilityList(c *gin.Context) {
	token, ok := publicAccountToken(c)
	if !ok {
		return
	}
	items, err := model.ListEnabledCapabilities()
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": gin.H{"message": "capabilities unavailable", "code": "service_unavailable"}})
		return
	}
	lang := c.GetHeader("Accept-Language")
	allowed := publicKeyCapabilitySet(token)
	data := make([]gin.H, 0, len(items))
	for _, item := range items {
		if allowed != nil && !allowed[item.PublicID] {
			continue
		}
		mode := "sync"
		if item.IsAsync {
			mode = "async"
		}
		billing := gin.H{"unit": item.PriceUnit}
		tiers := publicCapabilityTiers(item)
		if len(tiers) > 0 {
			billing["tiers"] = tiers
		} else {
			billing["price_usd"] = item.PricePerUnit
		}
		data = append(data, gin.H{
			"id":       item.PublicID,
			"name":     model.CapabilityLocaleText(item.NameI18n, lang),
			"category": item.Category,
			"mode":     mode,
			"method":   item.HTTPMethod,
			"endpoint": item.EndpointPath,
			"billing":  billing,
		})
	}
	c.JSON(http.StatusOK, gin.H{
		"object": "list",
		"data":   data,
	})
}

func publicAccountToken(c *gin.Context) (*model.Token, bool) {
	tokenID := c.GetInt("token_id")
	if tokenID <= 0 {
		tokenID = common.GetContextKeyInt(c, constant.ContextKeyTokenId)
	}
	token, err := model.GetTokenById(tokenID)
	if err != nil || token == nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": gin.H{"message": "Invalid API key", "code": "invalid_api_key"}})
		return nil, false
	}
	return token, true
}

func publicKeyCapabilities(c *gin.Context, token *model.Token) any {
	_ = c
	if !token.ModelLimitsEnabled {
		return "all"
	}
	allowed := publicKeyCapabilitySet(token)
	ids := make([]string, 0, len(allowed))
	items, err := model.ListEnabledCapabilities()
	if err != nil {
		return ids
	}
	for _, item := range items {
		if allowed[item.PublicID] {
			ids = append(ids, item.PublicID)
		}
	}
	return ids
}

func publicKeyCapabilitySet(token *model.Token) map[string]bool {
	if token == nil || !token.ModelLimitsEnabled {
		return nil
	}
	allowed := map[string]bool{}
	for _, name := range token.GetModelLimits() {
		name = strings.TrimSpace(name)
		if name != "" {
			allowed[name] = true
		}
	}
	return allowed
}
