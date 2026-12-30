package controller

import (
	"strconv"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"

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

func adminTargetUser(c *gin.Context) (*model.User, bool) {
	userId, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		common.ApiError(c, err)
		return nil, false
	}
	user, err := model.GetUserById(userId, false)
	if err != nil {
		common.ApiError(c, err)
		return nil, false
	}
	if !canManageTargetRole(c.GetInt("role"), user.Role) {
		common.ApiErrorT(c, "No permission to access users of same or higher level")
		return nil, false
	}
	return user, true
}

func AdminGetUserTokens(c *gin.Context) {
	user, ok := adminTargetUser(c)
	if !ok {
		return
	}
	tokens, err := model.GetAllUserTokens(user.Id, 0, 100)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	items := make([]gin.H, 0, len(tokens))
	for _, token := range tokens {
		token.Clean()
		items = append(items, gin.H{
			"id":     token.Id,
			"name":   token.Name,
			"status": token.Status,
		})
	}
	common.ApiSuccess(c, items)
}

func AdminGetUserSourceIPs(c *gin.Context) {
	user, ok := adminTargetUser(c)
	if !ok {
		return
	}
	tokenId, _ := strconv.Atoi(c.Query("token_id"))
	pageInfo := common.GetPageQuery(c)
	if pageInfo.PageSize <= 0 || pageInfo.PageSize > 50 {
		pageInfo.PageSize = 20
	}
	rows, total, err := model.ListTokenIpStatsForUser(user.Id, tokenId, pageInfo.GetStartIdx(), pageInfo.PageSize)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	for i := range rows {
		rows[i].TokenName = service.MaskAlertKeyName(rows[i].TokenName)
	}
	pageInfo.SetTotal(int(total))
	pageInfo.SetItems(rows)
	common.ApiSuccess(c, pageInfo)
}

func writeTokenSourceIPs(c *gin.Context, tokenId int) {
	rows, err := model.ListTokenIpStats(tokenId, 20)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, rows)
}
