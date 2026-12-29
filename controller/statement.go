package controller

import (
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func statementLang(c *gin.Context) string {
	if lang := strings.TrimSpace(c.Query("lang")); lang != "" {
		return lang
	}
	if lang := model.GetUserLanguage(c.GetInt("id")); lang != "" {
		return lang
	}
	return "en"
}

func GetStatementMonths(c *gin.Context) {
	rows, err := service.ListStatementMonthsForUser(c.GetInt("id"), time.Now().UTC())
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, rows)
}

func GetStatement(c *gin.Context) {
	view, err := service.LoadStatementView(c.GetInt("id"), c.Param("month"), statementLang(c), time.Now().UTC())
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Statement not found"})
			return
		}
		common.ApiError(c, err)
		return
	}
	attachStatementAccount(view, c.GetInt("id"))
	payload := presentStatement(view)
	if snap, snapErr := model.GetStatementByUserMonth(c.GetInt("id"), c.Param("month")); snapErr == nil && snap != nil {
		if disputes, disputeErr := model.ListDisputesForStatement(snap.ID); disputeErr == nil {
			items := make([]gin.H, 0, len(disputes))
			for _, dispute := range disputes {
				items = append(items, gin.H{
					"ticket_no":       dispute.TicketNo,
					"status":          dispute.Status,
					"created_at":      dispute.CreatedAt,
					"resolved_at":     dispute.ResolvedAt,
					"resolution_note": dispute.ResolutionNote,
				})
			}
			payload["disputes"] = items
		}
	}
	common.ApiSuccess(c, payload)
}

func ExportStatementCSV(c *gin.Context) {
	view, err := service.LoadStatementView(c.GetInt("id"), c.Param("month"), statementLang(c), time.Now().UTC())
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Statement not found"})
			return
		}
		common.ApiError(c, err)
		return
	}
	data := service.ExportStatementCSV(view, statementLang(c))
	c.Header("Content-Type", "text/csv; charset=utf-8")
	c.Header("Content-Disposition", `attachment; filename="`+service.StatementDownloadName(view.Month, "csv")+`"`)
	c.Data(http.StatusOK, "text/csv; charset=utf-8", data)
}

func ExportStatementPDF(c *gin.Context) {
	view, err := service.LoadStatementView(c.GetInt("id"), c.Param("month"), statementLang(c), time.Now().UTC())
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Statement not found"})
			return
		}
		common.ApiError(c, err)
		return
	}
	attachStatementAccount(view, c.GetInt("id"))
	data, err := service.ExportStatementPDF(view, statementLang(c))
	if err != nil {
		common.ApiError(c, err)
		return
	}
	c.Header("Content-Disposition", `attachment; filename="`+service.StatementDownloadName(view.Month, "pdf")+`"`)
	c.Data(http.StatusOK, "application/pdf", data)
}

func SubmitStatementDispute(c *gin.Context) {
	month := c.Param("month")
	input := service.DisputeSubmitInput{Month: month}
	contentType := c.ContentType()
	if strings.HasPrefix(contentType, "multipart/") {
		input.Type = c.PostForm("type")
		input.Description = c.PostForm("description")
		input.Contact = c.PostForm("contact")
		input.RequestIDs = c.PostForm("request_ids")
		if raw := strings.TrimSpace(c.PostForm("capabilities")); raw != "" {
			if err := common.UnmarshalJsonStr(raw, &input.Capabilities); err != nil {
				input.Capabilities = strings.Split(raw, ",")
			}
		}
		form, err := c.MultipartForm()
		if err == nil && form != nil {
			for _, fh := range form.File["images"] {
				f, err := fh.Open()
				if err != nil {
					common.ApiError(c, err)
					return
				}
				data, err := service.ReadDisputeUpload(f, 5<<20)
				_ = f.Close()
				if err != nil {
					common.ApiErrorT(c, "Each image must be 5 MB or smaller")
					return
				}
				input.Files = append(input.Files, service.DisputeFile{Filename: fh.Filename, Data: data})
			}
		}
	} else {
		var req struct {
			Capabilities []string `json:"capabilities"`
			Type         string   `json:"type"`
			Description  string   `json:"description"`
			Contact      string   `json:"contact"`
			RequestIDs   string   `json:"request_ids"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			common.ApiErrorT(c, "Invalid parameters")
			return
		}
		input.Capabilities = req.Capabilities
		input.Type = req.Type
		input.Description = req.Description
		input.Contact = req.Contact
		input.RequestIDs = req.RequestIDs
	}
	dispute, err := service.SubmitStatementDispute(c.GetInt("id"), input)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Statement not found"})
			return
		}
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"ticket_no": dispute.TicketNo, "status": dispute.Status})
}

func GetStatementDisputeAttachment(c *gin.Context) {
	id, _ := strconv.ParseInt(c.Param("id"), 10, 64)
	att, err := model.GetDisputeAttachment(id)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	if att == nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Attachment not found"})
		return
	}
	role := c.GetInt("role")
	if att.UserID != c.GetInt("id") && role < common.RoleAdminUser {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Forbidden"})
		return
	}
	c.Header("Content-Type", att.ContentType)
	c.Header("X-Content-Type-Options", "nosniff")
	c.Header("Content-Disposition", "inline; filename=\""+att.Filename+"\"")
	c.Data(http.StatusOK, att.ContentType, att.Data)
}

func AdminListStatementDisputes(c *gin.Context) {
	pageInfo := common.GetPageQuery(c)
	userID, _ := strconv.Atoi(c.Query("user_id"))
	rows, total, err := model.ListDisputes(model.DisputeListFilter{
		Status:   c.Query("status"),
		Month:    c.Query("month"),
		UserID:   userID,
		Username: c.Query("username"),
		TicketNo: c.Query("ticket_no"),
	}, pageInfo.GetStartIdx(), pageInfo.GetPageSize())
	if err != nil {
		common.ApiError(c, err)
		return
	}
	pageInfo.SetTotal(int(total))
	items := make([]gin.H, 0, len(rows))
	for _, row := range rows {
		username := ""
		if user, userErr := model.GetUserById(row.UserID, false); userErr == nil && user != nil {
			username = user.Username
		}
		items = append(items, gin.H{
			"id":          row.ID,
			"ticket_no":   row.TicketNo,
			"user_id":     row.UserID,
			"username":    username,
			"month":       row.Month,
			"type":        row.Type,
			"status":      row.Status,
			"created_at":  row.CreatedAt,
			"description": row.Description,
			"contact":     row.Contact,
		})
	}
	pageInfo.SetItems(items)
	common.ApiSuccess(c, pageInfo)
}

func AdminGetStatementDispute(c *gin.Context) {
	id, _ := strconv.ParseInt(c.Param("id"), 10, 64)
	dispute, err := model.GetDisputeByID(id)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	if dispute == nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Dispute not found"})
		return
	}
	var snap model.MonthlyBillingStatement
	_ = model.DB.First(&snap, dispute.StatementID).Error
	view, _ := service.LoadStatementView(dispute.UserID, dispute.Month, "zh-TW", time.Now().UTC())
	atts, _ := model.ListDisputeAttachments(dispute.ID)
	user, _ := model.GetUserById(dispute.UserID, false)
	username := ""
	email := ""
	if user != nil {
		username = user.Username
		email = user.Email
	}
	resolver := ""
	if dispute.AssignedAdminID > 0 {
		if admin, adminErr := model.GetUserById(dispute.AssignedAdminID, false); adminErr == nil && admin != nil {
			resolver = admin.Username
		}
	}
	common.ApiSuccess(c, gin.H{
		"dispute":     dispute,
		"statement":   presentStatement(view),
		"attachments": atts,
		"username":    username,
		"email":       email,
		"user_id":     dispute.UserID,
		"resolver":    resolver,
		"requests":    adminDisputeRequestInfo(dispute),
	})
}

func AdminResolveStatementDispute(c *gin.Context) {
	id, _ := strconv.ParseInt(c.Param("id"), 10, 64)
	var req struct {
		Note          string `json:"note"`
		AdjustmentUSD string `json:"adjustment_usd"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	dispute, err := service.ResolveStatementDispute(c.GetInt("id"), c.GetInt("role"), id, req.Note, req.AdjustmentUSD)
	success := err == nil
	model.RecordOperationAuditLog(c.GetInt("id"), c.GetInt("role"), "Resolved statement dispute", c.ClientIP(), "statement.dispute_resolve",
		map[string]any{"dispute_id": id, "adjustment_usd": req.AdjustmentUSD, "success": success},
		auditOperatorInfo(c), &model.AuditRequestInfo{Method: c.Request.Method, Route: c.FullPath(), Status: c.Writer.Status(), Success: success}, c)
	markAuditLogged(c)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	resolver := ""
	if admin, adminErr := model.GetUserById(c.GetInt("id"), false); adminErr == nil && admin != nil {
		resolver = admin.Username
	}
	common.ApiSuccess(c, gin.H{
		"dispute":  dispute,
		"resolver": resolver,
	})
}

func GetWalletAdjustments(c *gin.Context) {
	userID := c.GetInt("id")
	start, _ := strconv.ParseInt(c.Query("start"), 10, 64)
	end, _ := strconv.ParseInt(c.Query("end"), 10, 64)
	if start <= 0 || end <= start {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	rows, err := model.ListWalletLedger(userID, start, end)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	out := make([]gin.H, 0)
	for _, row := range rows {
		if row.EventType == model.LedgerEventTopup || row.RefType == "topup" {
			continue
		}
		if row.EventType != model.LedgerEventAdminAdd && row.EventType != model.LedgerEventAdminSubtract && row.EventType != model.LedgerEventAdminOverride {
			continue
		}
		kind := "adjustment"
		if row.RefType == "statement_dispute" {
			kind = "dispute_adjustment"
		}
		out = append(out, gin.H{
			"id":         row.ID,
			"created_at": row.CreatedAt,
			"amount":     row.Amount,
			"kind":       kind,
		})
	}
	common.ApiSuccess(c, out)
}

func AdminSettleStatements(c *gin.Context) {
	month := strings.TrimSpace(c.Query("month"))
	if month == "" {
		month = model.PreviousStatementMonth(time.Now().UTC())
	}
	regenerate := c.Query("regenerate") == "true" || c.Query("regenerate") == "1"
	var created int
	var err error
	if regenerate {
		created, err = service.RegenerateStatementMonth(month, time.Now().UTC())
	} else {
		created, err = service.SettleStatementMonth(month, time.Now().UTC())
	}
	success := err == nil
	model.RecordOperationAuditLog(c.GetInt("id"), c.GetInt("role"), "Settled monthly statements", c.ClientIP(), "statement.settle",
		map[string]any{"month": month, "created": created, "regenerate": regenerate, "success": success},
		auditOperatorInfo(c), &model.AuditRequestInfo{Method: c.Request.Method, Route: c.FullPath(), Status: c.Writer.Status(), Success: success}, c)
	markAuditLogged(c)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"month": month, "created": created, "regenerate": regenerate})
}

func statementAccountName(displayName, username string) string {
	name := strings.TrimSpace(displayName)
	if name == "" || name == "Root User" {
		return username
	}
	return name
}

func attachStatementAccount(view *service.StatementView, userID int) {
	if view == nil {
		return
	}
	user, err := model.GetUserById(userID, false)
	if err != nil || user == nil {
		return
	}
	view.AccountName = statementAccountName(user.DisplayName, user.Username)
	view.AccountEmail = strings.TrimSpace(user.Email)
	if view.AccountEmail == "" {
		view.AccountEmail = "—"
	}
	view.UserID = userID
	view.AccountPublicID = fmt.Sprintf("usr_%d", userID)
}

func presentStatement(view *service.StatementView) gin.H {
	if view == nil {
		return gin.H{}
	}
	items := make([]gin.H, 0, len(view.Items))
	for _, item := range view.Items {
		items = append(items, gin.H{
			"capability_id":   item.CapabilityID,
			"name":            item.Name,
			"calls":           item.Calls,
			"success":         item.Success,
			"failed":          item.Failed,
			"pending":         item.Pending,
			"billed_quantity": item.BilledQuantity,
			"unit":            item.Unit,
			"consume_usd":     service.StatementUSD(item.ConsumeQuota, view.QuotaPerUnit),
			"refund_usd":      service.StatementUSD(item.RefundQuota, view.QuotaPerUnit),
			"net_usd":         service.StatementUSD(item.NetQuota, view.QuotaPerUnit),
			"unit_price":      item.UnitPrice,
		})
	}
	daily := make([]gin.H, 0, len(view.Daily))
	for _, d := range view.Daily {
		daily = append(daily, gin.H{"date": d.Date, "consume_usd": service.StatementUSD(d.ConsumeQuota, view.QuotaPerUnit)})
	}
	return gin.H{
		"month":            view.Month,
		"timezone":         view.Timezone,
		"currency":         view.Currency,
		"status":           view.Status,
		"statement_no":     view.StatementNo,
		"as_of":            view.AsOf,
		"period_start":     view.PeriodStart,
		"period_end":       view.PeriodEnd,
		"dispute_deadline": view.DisputeDeadline,
		"dispute_open":     view.DisputeOpen,
		"dispute_expired":  view.DisputeExpired,
		"ticket_no":        view.TicketNo,
		"quota_per_unit":   view.QuotaPerUnit,
		"summary": gin.H{
			"opening_usd":    service.StatementUSD(view.OpeningQuota, view.QuotaPerUnit),
			"topup_usd":      service.StatementUSD(view.TopupQuota, view.QuotaPerUnit),
			"consume_usd":    service.StatementUSD(view.ConsumeQuota, view.QuotaPerUnit),
			"refund_usd":     service.StatementUSD(view.RefundQuota, view.QuotaPerUnit),
			"adjustment_usd": service.StatementUSD(view.AdjustmentQuota, view.QuotaPerUnit),
			"closing_usd":    service.StatementUSD(view.ClosingQuota, view.QuotaPerUnit),
		},
		"items":       items,
		"daily":       daily,
		"topup_count": view.TopupCount,
	}
}

func adminDisputeRequestInfo(dispute *model.BillingStatementDispute) []gin.H {
	ids := strings.FieldsFunc(dispute.RequestIDs, func(r rune) bool {
		return r == ',' || r == ' ' || r == ';' || r == '\n'
	})
	out := make([]gin.H, 0, len(ids))
	for _, id := range ids {
		id = strings.TrimSpace(id)
		if id == "" {
			continue
		}
		info := gin.H{"request_id": id}
		var task model.Task
		if err := model.DB.Where("task_id = ? AND user_id = ?", id, dispute.UserID).First(&task).Error; err == nil {
			info["upstream_task_id"] = task.GetUpstreamTaskID()
			info["channel_id"] = task.ChannelId
			info["fail_reason"] = task.FailReason
			info["status"] = task.Status
		}
		var log model.Log
		if model.LOG_DB != nil {
			if err := model.LOG_DB.Where("request_id = ? AND user_id = ?", id, dispute.UserID).Order("id DESC").First(&log).Error; err == nil {
				info["channel_id"] = log.ChannelId
				if info["fail_reason"] == nil || info["fail_reason"] == "" {
					info["fail_reason"] = log.Content
				}
				info["type"] = log.Type
			}
		}
		if channelID, ok := info["channel_id"].(int); ok && channelID > 0 {
			if channel, chErr := model.GetChannelById(channelID, false); chErr == nil && channel != nil {
				info["channel_name"] = channel.Name
			}
		}
		out = append(out, info)
	}
	return out
}

var _ = io.EOF
