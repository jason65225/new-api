package service

import (
	"bytes"
	"encoding/csv"
	"fmt"
	"strings"
	"unicode"

	"github.com/QuantumNous/new-api/setting/system_setting"
)

func csvSafe(value string) string {
	if value == "" {
		return value
	}
	r := []rune(value)[0]
	if r == '=' || r == '+' || r == '@' || r == '\t' || r == '\r' {
		return "'" + value
	}
	if r == '-' {
		rest := value[1:]
		if rest == "" {
			return "'" + value
		}
		for _, ch := range rest {
			if ch != '.' && !unicode.IsDigit(ch) {
				return "'" + value
			}
		}
	}
	return value
}

func ExportStatementCSV(view *StatementView, lang string) []byte {
	var buf bytes.Buffer
	buf.Write([]byte{0xEF, 0xBB, 0xBF})
	w := csv.NewWriter(&buf)
	_ = w.Write([]string{"record_type", "month", "timezone", "status", "currency", "capability_id", "capability_name", "calls", "success", "failed", "pending", "billed_quantity", "unit", "amount_usd", "refund_usd", "net_usd"})
	write := func(recordType string, item StatementCapabilityItem, amount, refund, net *int) {
		amountUSD, refundUSD, netUSD := "", "", ""
		if amount != nil {
			amountUSD = StatementUSD(*amount, view.QuotaPerUnit)
		}
		if refund != nil {
			refundUSD = StatementUSD(*refund, view.QuotaPerUnit)
		}
		if net != nil {
			netUSD = StatementUSD(*net, view.QuotaPerUnit)
		}
		qty := ""
		if item.BilledQuantity != 0 {
			qty = fmt.Sprintf("%g", item.BilledQuantity)
		}
		_ = w.Write([]string{
			recordType, view.Month, view.Timezone, view.Status, view.Currency,
			csvSafe(item.CapabilityID), csvSafe(item.Name),
			itoaIf(item.Calls, recordType == "capability" || recordType == "total"),
			itoaIf(item.Success, recordType == "capability" || recordType == "total"),
			itoaIf(item.Failed, recordType == "capability" || recordType == "total"),
			itoaIf(item.Pending, recordType == "capability" || recordType == "total"),
			qty, item.Unit, amountUSD, refundUSD, netUSD,
		})
	}
	opening, topup, consume, refund, closing, adjust := view.OpeningQuota, view.TopupQuota, view.ConsumeQuota, view.RefundQuota, view.ClosingQuota, view.AdjustmentQuota
	write("opening_balance", StatementCapabilityItem{}, &opening, nil, nil)
	write("topup", StatementCapabilityItem{}, &topup, nil, nil)
	if adjust != 0 {
		write("adjustment", StatementCapabilityItem{}, &adjust, nil, nil)
	}
	var total StatementCapabilityItem
	var seconds, calls float64
	for _, item := range view.Items {
		c, r, n := item.ConsumeQuota, item.RefundQuota, item.NetQuota
		write("capability", item, &c, &r, &n)
		total.Calls += item.Calls
		total.Success += item.Success
		total.Failed += item.Failed
		total.Pending += item.Pending
		total.ConsumeQuota += item.ConsumeQuota
		total.RefundQuota += item.RefundQuota
		total.NetQuota += item.NetQuota
		if item.Unit == "second" {
			seconds += item.BilledQuantity
		} else {
			calls += item.BilledQuantity
		}
	}
	c, r, n := total.ConsumeQuota, total.RefundQuota, total.NetQuota
	write("total", total, &c, &r, &n)
	write("total_seconds", StatementCapabilityItem{BilledQuantity: seconds, Unit: "second"}, nil, nil, nil)
	write("total_per_call", StatementCapabilityItem{BilledQuantity: calls, Unit: "call"}, nil, nil, nil)
	write("closing_balance", StatementCapabilityItem{}, &closing, nil, nil)
	_ = consume
	_ = refund
	_ = lang
	w.Flush()
	return buf.Bytes()
}

func itoaIf(v int, ok bool) string {
	if !ok {
		return ""
	}
	return fmt.Sprintf("%d", v)
}

func statementPDFLang(lang string) string {
	lower := strings.ToLower(strings.TrimSpace(lang))
	if strings.HasPrefix(lower, "zh") {
		return "zh-TW"
	}
	return "en"
}

func pdfCopy(lang string) map[string]string {
	if statementPDFLang(lang) == "zh-TW" {
		return map[string]string{
			"title": "月對帳單", "subtitle": "Monthly Statement", "period": "帳單週期",
			"no": "對帳單編號", "status": "狀態", "settled": "已結算", "live": "進行中", "disputed": "有異議",
			"closedAt": "結算時間", "generated": "快照產生時間", "currency": "幣別",
			"account": "帳戶資訊", "name": "帳戶名稱", "uid": "使用者 ID", "email": "電子郵件",
			"summary": "餘額摘要", "enSummary": "Balance Summary",
			"opening": "期初餘額", "topup": "本月充值", "consume": "本月消費", "refund": "本月退款", "closing": "期末餘額",
			"adjust": "其他調整", "eq": "期初＋充值−消費＋退款＝期末",
			"eqAdj":    "期初＋充值−消費＋退款＋其他調整＝期末",
			"eqAdjNeg": "期初＋充值−消費＋退款−其他調整＝期末",
			"caps":     "能力用量明細", "enCaps": "Usage by Capability",
			"cap": "能力", "calls": "呼叫次數", "okfail": "成功 / 失敗", "qty": "計費量",
			"spend": "消費金額", "refundAmt": "退款金額", "net": "淨額", "total": "合計",
			"daily": "每日消費", "enDaily": "Daily Spend",
			"ledger": "錢包流水", "enLedger": "Wallet Ledger",
			"date": "日期（UTC）", "type": "類型", "desc": "說明", "delta": "變動金額", "after": "變動後餘額",
			"dailyDetail": "每日消費明細", "notes": "說明", "enNotes": "Notes",
			"auto":     "本對帳單由系統自動生成，無需簽章",
			"tax":      "本對帳單用於核對預付錢包餘額，不作為稅務發票。",
			"page":     "第 %d / %d 頁",
			"openFoot": "上月結轉", "topupFoot": "成功入帳", "spendFoot": "當月呼叫扣費", "refundFoot": "失敗任務自動退款", "closeFoot": "月末餘額",
			"second": "秒", "call": "次",
			"qtyAside": "金額單位：USD", "dailyAside": "按扣費日期統計（UTC），未扣除退款",
			"peak": "最高：", "avg": "日均消費", "monthSpend": "本月消費合計",
			"dateShort": "日期", "amount": "金額",
			"qtyNote":    "計費量為當月扣費時的原始用量，秒數與次數分別合計；淨額 = 消費金額 − 退款金額。處理中呼叫：%d 筆。",
			"ledgerNote": "期間呼叫消費依每日數據彙總；同一天先計入消費，再計入充值或退款。個別呼叫明細可於控制台「使用日誌」查閱。",
			"spendGroup": "呼叫消費彙總",
			"tagOpen":    "期初", "tagSpend": "消費", "tagRefund": "退款", "tagTopup": "充值", "tagClose": "期末", "tagAdjust": "調整",
			"enDailyDetail": "Daily Detail",
		}
	}
	return map[string]string{
		"title": "Monthly Statement", "subtitle": "Prepaid wallet statement", "period": "Period",
		"no": "Statement no.", "status": "Status", "settled": "Settled", "live": "In progress", "disputed": "Disputed",
		"closedAt": "Settled at", "generated": "Snapshot generated", "currency": "Currency",
		"account": "Account", "name": "Account name", "uid": "User ID", "email": "Email",
		"summary": "Balance Summary", "enSummary": "",
		"opening": "Opening balance", "topup": "Top-ups", "consume": "Spend", "refund": "Refunds", "closing": "Closing balance",
		"adjust": "Other adjustments", "eq": "Opening + top-ups − spend + refunds = closing",
		"eqAdj":    "Opening + top-ups − spend + refunds + adjustments = closing",
		"eqAdjNeg": "Opening + top-ups − spend + refunds − adjustments = closing",
		"caps":     "Usage by Capability", "enCaps": "",
		"cap": "Capability", "calls": "Calls", "okfail": "Success / fail", "qty": "Billed qty",
		"spend": "Spend", "refundAmt": "Refunds", "net": "Net", "total": "Total",
		"daily": "Daily Spend", "enDaily": "",
		"ledger": "Wallet Ledger", "enLedger": "",
		"date": "Date (UTC)", "type": "Type", "desc": "Description", "delta": "Amount", "after": "Balance",
		"dailyDetail": "Daily Detail", "notes": "Notes", "enNotes": "",
		"auto":     "This statement was generated automatically and does not require a signature.",
		"tax":      "This statement reconciles a prepaid wallet and is not a tax invoice.",
		"page":     "Page %d / %d",
		"openFoot": "Carried forward", "topupFoot": "Credited this month", "spendFoot": "Usage charges", "refundFoot": "Automatic refunds", "closeFoot": "Month-end balance",
		"second": "sec", "call": "calls",
		"qtyAside": "Amounts in USD", "dailyAside": "By charge date (UTC), before refunds",
		"peak": "Peak:", "avg": "Daily average", "monthSpend": "Month spend",
		"dateShort": "Date", "amount": "Amount",
		"qtyNote":    "Billed quantity is the original usage charged this month. Seconds and calls are totaled separately. Net = spend − refunds. Pending calls: %d.",
		"ledgerNote": "Usage charges are grouped by day. On the same day, spend is applied before top-ups or refunds. Individual calls are in Usage logs.",
		"spendGroup": "Usage charges",
		"tagOpen":    "Open", "tagSpend": "Spend", "tagRefund": "Refund", "tagTopup": "Top-up", "tagClose": "Close", "tagAdjust": "Adjust",
		"enDailyDetail": "",
	}
}

func siteDomain() string {
	addr := strings.TrimSpace(system_setting.ServerAddress)
	addr = strings.TrimPrefix(addr, "https://")
	addr = strings.TrimPrefix(addr, "http://")
	addr = strings.TrimRight(addr, "/")
	if host, _, ok := strings.Cut(addr, "/"); ok {
		addr = host
	}
	if addr == "" {
		return "localhost"
	}
	return addr
}

func moneyUSD(quota int, unit float64) string {
	if quota < 0 {
		return "−$" + StatementUSD(-quota, unit)
	}
	return "$" + StatementUSD(quota, unit)
}

func signedMoneyUSD(quota int, unit float64) string {
	if quota > 0 {
		return "+" + moneyUSD(quota, unit)
	}
	return moneyUSD(quota, unit)
}
