package service

import (
	"fmt"
	"html"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/i18n"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/setting/system_setting"
)

func statementMailLang(userID int) string {
	lang := model.GetUserLanguage(userID)
	if lang == "" {
		return i18n.DefaultLang
	}
	return lang
}

func statementMailEnabled(userID int) bool {
	user, err := model.GetUserById(userID, false)
	if err != nil || user == nil {
		return true
	}
	setting := user.GetSetting()
	if setting.StatementEmailEnabled != nil && !*setting.StatementEmailEnabled {
		return false
	}
	return true
}

func statementConsoleURL(month string) string {
	base := strings.TrimRight(system_setting.ServerAddress, "/")
	if base == "" {
		base = "http://localhost:3000"
	}
	return base + "/statements?month=" + month
}

func SendStatementReadyEmail(userID int, view *StatementView) {
	if view == nil || !statementMailEnabled(userID) {
		return
	}
	user, err := model.GetUserById(userID, false)
	if err != nil || user == nil || strings.TrimSpace(user.Email) == "" {
		return
	}
	lang := statementMailLang(userID)
	subject := i18n.Translate(lang, i18n.MsgStatementReadySubject, map[string]any{"Month": view.Month, "SystemName": common.SystemName})
	body := fmt.Sprintf("<p>%s</p><p>%s: %s<br>%s: %s<br>%s: %s</p><p>%s</p><p><a href=\"%s\">%s</a></p>",
		html.EscapeString(i18n.Translate(lang, i18n.MsgStatementReadyIntro, map[string]any{"Month": view.Month})),
		html.EscapeString(i18n.Translate(lang, i18n.MsgStatementReadySpend)),
		html.EscapeString(StatementUSD(view.ConsumeQuota, view.QuotaPerUnit)),
		html.EscapeString(i18n.Translate(lang, i18n.MsgStatementReadyRefund)),
		html.EscapeString(StatementUSD(view.RefundQuota, view.QuotaPerUnit)),
		html.EscapeString(i18n.Translate(lang, i18n.MsgStatementReadyClosing)),
		html.EscapeString(StatementUSD(view.ClosingQuota, view.QuotaPerUnit)),
		html.EscapeString(i18n.Translate(lang, i18n.MsgStatementReadyDispute, map[string]any{"Deadline": view.DisputeDeadline})),
		html.EscapeString(statementConsoleURL(view.Month)),
		html.EscapeString(i18n.Translate(lang, i18n.MsgStatementReadyLink)),
	)
	if err := common.SendEmail(subject, user.Email, body); err != nil {
		common.SysError(common.LogText("statement ready email failed for user %d: %s", userID, err.Error()))
	}
}

func SendDisputeReceivedEmail(userID int, ticket, month, contact string) {
	email := strings.TrimSpace(contact)
	if email == "" {
		user, err := model.GetUserById(userID, false)
		if err != nil || user == nil {
			return
		}
		email = user.Email
	}
	if email == "" {
		return
	}
	lang := statementMailLang(userID)
	subject := i18n.Translate(lang, i18n.MsgStatementDisputeReceivedSubject, map[string]any{"Ticket": ticket, "SystemName": common.SystemName})
	body := fmt.Sprintf("<p>%s</p><p>%s</p>",
		html.EscapeString(i18n.Translate(lang, i18n.MsgStatementDisputeReceivedBody, map[string]any{"Ticket": ticket, "Month": month})),
		html.EscapeString(i18n.Translate(lang, i18n.MsgStatementDisputeReceivedFollowup)),
	)
	if err := common.SendEmail(subject, email, body); err != nil {
		common.SysError(common.LogText("dispute received email failed for user %d: %s", userID, err.Error()))
	}
}

func SendDisputeResolvedEmail(userID int, ticket, month, note, contact, adjustmentUSD string) {
	email := strings.TrimSpace(contact)
	if email == "" {
		user, err := model.GetUserById(userID, false)
		if err != nil || user == nil {
			return
		}
		email = user.Email
	}
	if email == "" {
		return
	}
	lang := statementMailLang(userID)
	subject := i18n.Translate(lang, i18n.MsgStatementDisputeResolvedSubject, map[string]any{"Ticket": ticket, "SystemName": common.SystemName})
	body := fmt.Sprintf("<p>%s</p><p>%s</p>",
		html.EscapeString(i18n.Translate(lang, i18n.MsgStatementDisputeResolvedBody, map[string]any{"Ticket": ticket, "Month": month})),
		html.EscapeString(note),
	)
	if strings.TrimSpace(adjustmentUSD) != "" {
		body += "<p>" + html.EscapeString(i18n.Translate(lang, i18n.MsgStatementDisputeResolvedAdjustment, map[string]any{"Amount": adjustmentUSD})) + "</p>"
	}
	body += fmt.Sprintf("<p><a href=\"%s\">%s</a></p>",
		html.EscapeString(statementConsoleURL(month)),
		html.EscapeString(i18n.Translate(lang, i18n.MsgStatementReadyLink)),
	)
	if err := common.SendEmail(subject, email, body); err != nil {
		common.SysError(common.LogText("dispute resolved email failed for user %d: %s", userID, err.Error()))
	}
}
