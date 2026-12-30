package controller

import (
	"strconv"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"

	"github.com/gin-gonic/gin"
)

func GetTokenSourceIPs(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		common.ApiError(c, err)
		return
	}
	userId := c.GetInt("id")
	token, err := model.GetTokenByIds(id, userId)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	writeTokenSourceIPs(c, token.Id)
}

func AdminGetUserTokens(c *gin.Context) {
	userId, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		common.ApiError(c, err)
		return
	}
	tokens, err := model.GetAllUserTokens(userId, 0, 100)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	tokenIds := make([]int, 0, len(tokens))
	for i := range tokens {
		tokenIds = append(tokenIds, tokens[i].Id)
		tokens[i].Clean()
	}
	stats, err := model.ListTokenIpStatsForTokens(tokenIds)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	ipsByToken := map[int][]model.TokenIpStat{}
	for _, stat := range stats {
		if len(ipsByToken[stat.TokenId]) >= 20 {
			continue
		}
		ipsByToken[stat.TokenId] = append(ipsByToken[stat.TokenId], stat)
	}
	items := make([]gin.H, 0, len(tokens))
	for _, token := range tokens {
		items = append(items, gin.H{
			"id":         token.Id,
			"name":       token.Name,
			"status":     token.Status,
			"source_ips": ipsByToken[token.Id],
		})
	}
	common.ApiSuccess(c, items)
}

func writeTokenSourceIPs(c *gin.Context, tokenId int) {
	rows, err := model.ListTokenIpStats(tokenId, 20)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, rows)
}
