package service

import (
	"bytes"
	"encoding/csv"
	"fmt"
	"strings"
	"time"
	"unicode"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/service/statementfont"
	"github.com/QuantumNous/new-api/service/statementlogo"
	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/go-pdf/fpdf"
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
			"eqAdj": "期初＋充值−消費＋退款±其他調整＝期末",
			"caps":  "能力用量明細", "enCaps": "Usage by Capability",
			"cap": "能力", "calls": "呼叫次數", "okfail": "成功 / 失敗", "qty": "計費量",
			"spend": "消費金額", "refundAmt": "退款金額", "net": "淨額", "total": "合計",
			"daily": "每日消費", "enDaily": "Daily Spend",
			"ledger": "錢包流水", "enLedger": "Wallet Ledger",
			"date": "日期（UTC）", "type": "類型", "desc": "說明", "delta": "變動金額", "after": "變動後餘額",
			"dailyDetail": "每日消費明細", "notes": "說明", "enNotes": "Notes",
			"auto":     "本對帳單由系統自動生成，無需簽章",
			"tax":      "本對帳單用於核對預付錢包餘額，不作為稅務發票。",
			"page":     "第 %d / %d 頁",
			"openFoot": "上月結轉", "topupFoot": "成功入帳", "spendFoot": "當月呼叫扣費", "refundFoot": "自動退款與結算差額退回", "closeFoot": "月末餘額",
			"second": "秒", "call": "次",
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
		"eqAdj": "Opening + top-ups − spend + refunds ± adjustments = closing",
		"caps":  "Usage by Capability", "enCaps": "",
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
	return "$" + StatementUSD(quota, unit)
}

func ExportStatementPDF(view *StatementView, lang string) ([]byte, error) {
	copy := pdfCopy(lang)
	pdf := fpdf.New("P", "mm", "A4", "")
	pdf.SetMargins(14, 13, 14)
	pdf.SetAutoPageBreak(false, 20)
	pdf.AddUTF8FontFromBytes("noto", "", statementfont.Regular)
	pdf.AddUTF8FontFromBytes("noto", "B", statementfont.Regular)
	registerStatementLogos(pdf)

	pdf.AddPage()
	drawPDFHeader(pdf, view, copy, statementPDFLang(lang) == "zh-TW")
	drawPDFAccount(pdf, view, copy)
	drawPDFSummary(pdf, view, copy)
	drawPDFCaps(pdf, view, copy)
	drawPDFDailyChart(pdf, view, copy)
	drawPDFFooter(pdf, view, copy, 1, 2)

	pdf.AddPage()
	drawPDFContinue(pdf, view, copy, statementPDFLang(lang) == "zh-TW")
	drawPDFLedger(pdf, view, copy)
	drawPDFDailyTable(pdf, view, copy)
	drawPDFNotes(pdf, view, copy)
	drawPDFFooter(pdf, view, copy, 2, 2)

	var buf bytes.Buffer
	if err := pdf.Output(&buf); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

func pxToMM(px float64) float64 {
	return px * 25.4 / 96
}

func registerStatementLogos(pdf *fpdf.Fpdf) {
	opt := fpdf.ImageOptions{ImageType: "PNG"}
	pdf.RegisterImageOptionsReader("nocto-mark", opt, bytes.NewReader(statementlogo.Mark))
	pdf.RegisterImageOptionsReader("nocto-wordmark", opt, bytes.NewReader(statementlogo.Wordmark))
	pdf.RegisterImageOptionsReader("nocto-horizontal", opt, bytes.NewReader(statementlogo.Horizontal))
}

func drawPDFLockup(pdf *fpdf.Fpdf, zh bool, compact bool) float64 {
	x := 14.0
	y := pdf.GetY()
	mark := 31.0
	wordW, wordH := 71.0, 18.0
	overlap := 9.0
	gap := 6.0
	dividerH := 11.0
	nameSize := 10.5
	horizH := 31.0
	if compact {
		mark = 20
		wordW, wordH = 46, 11
		dividerH = 8
		nameSize = 8
		horizH = 20
	}
	opt := fpdf.ImageOptions{ImageType: "PNG"}
	if zh {
		pdf.ImageOptions("nocto-mark", x, y, pxToMM(mark), pxToMM(mark), false, opt, 0, "")
		wordX := x + pxToMM(mark) - pxToMM(overlap)
		wordY := y + (pxToMM(mark)-pxToMM(wordH))/2
		pdf.ImageOptions("nocto-wordmark", wordX, wordY, pxToMM(wordW), pxToMM(wordH), false, opt, 0, "")
		divX := wordX + pxToMM(wordW) + pxToMM(gap)
		divY := y + (pxToMM(mark)-pxToMM(dividerH))/2
		pdf.SetDrawColor(11, 13, 15)
		pdf.SetLineWidth(0.2)
		pdf.Line(divX, divY, divX, divY+pxToMM(dividerH))
		pdf.SetTextColor(11, 13, 15)
		pdf.SetFont("noto", "", nameSize)
		pdf.SetXY(divX+pxToMM(gap), y+(pxToMM(mark)-pxToMM(14))/2)
		if compact {
			pdf.SetXY(divX+pxToMM(4), y+(pxToMM(mark)-pxToMM(11))/2)
		}
		pdf.CellFormat(16, pxToMM(mark), "靈梟", "", 0, "L", false, 0, "")
		return pxToMM(mark)
	}
	horizW := horizH * 1327 / 496
	pdf.ImageOptions("nocto-horizontal", x, y, pxToMM(horizW), pxToMM(horizH), false, opt, 0, "")
	return pxToMM(horizH)
}

func drawPDFHeader(pdf *fpdf.Fpdf, view *StatementView, copy map[string]string, zh bool) {
	pdf.SetTextColor(11, 13, 15)
	lockupH := drawPDFLockup(pdf, zh, false)
	pdf.SetY(pdf.GetY() + lockupH + 1.2)
	pdf.SetDrawColor(11, 13, 15)
	pdf.SetLineWidth(0.3)
	pdf.Line(14, pdf.GetY(), 196, pdf.GetY())
	pdf.Ln(4)
	pdf.SetFont("noto", "B", 22)
	pdf.CellFormat(110, 10, copy["title"], "", 0, "L", false, 0, "")
	pdf.SetFont("noto", "", 9)
	status := copy["settled"]
	if view.Status == "in_progress" {
		status = copy["live"]
	} else if view.Status == "disputed" {
		status = copy["disputed"]
	}
	pdf.CellFormat(72, 6, copy["no"]+"  "+view.StatementNo, "", 1, "R", false, 0, "")
	pdf.SetFont("noto", "", 10)
	pdf.SetTextColor(96, 102, 107)
	pdf.CellFormat(110, 6, copy["subtitle"], "", 0, "L", false, 0, "")
	pdf.SetTextColor(23, 107, 69)
	pdf.CellFormat(72, 6, copy["status"]+"  "+status, "", 1, "R", false, 0, "")
	pdf.SetTextColor(65, 70, 74)
	pdf.SetFont("noto", "", 8)
	pdf.CellFormat(110, 5, copy["period"]+"  "+view.Month+" UTC", "", 0, "L", false, 0, "")
	pdf.CellFormat(72, 5, copy["currency"]+"  USD", "", 1, "R", false, 0, "")
	pdf.Ln(3)
}

func drawPDFAccount(pdf *fpdf.Fpdf, view *StatementView, copy map[string]string) {
	pdf.SetFillColor(250, 250, 249)
	pdf.SetDrawColor(225, 226, 225)
	pdf.Rect(14, pdf.GetY(), 182, 16, "D")
	y := pdf.GetY()
	pdf.SetXY(16, y+1.5)
	pdf.SetFont("noto", "B", 8)
	pdf.SetTextColor(11, 13, 15)
	pdf.CellFormat(50, 5, copy["account"], "", 1, "L", false, 0, "")
	pdf.SetFont("noto", "", 8)
	pdf.SetX(16)
	pdf.CellFormat(60, 6, copy["name"]+": "+view.AccountName, "", 0, "L", false, 0, "")
	pdf.CellFormat(50, 6, copy["uid"]+": "+fmt.Sprintf("%d", view.UserID), "", 0, "L", false, 0, "")
	pdf.CellFormat(60, 6, copy["email"]+": "+view.AccountEmail, "", 1, "L", false, 0, "")
	pdf.Ln(4)
}

func drawPDFSummary(pdf *fpdf.Fpdf, view *StatementView, copy map[string]string) {
	pdf.SetFont("noto", "B", 11)
	pdf.SetTextColor(11, 13, 15)
	pdf.CellFormat(0, 7, "01  "+copy["summary"], "", 1, "L", false, 0, "")
	labels := []string{copy["opening"], copy["topup"], copy["consume"], copy["refund"], copy["closing"]}
	values := []int{view.OpeningQuota, view.TopupQuota, view.ConsumeQuota, view.RefundQuota, view.ClosingQuota}
	w := 36.4
	x0 := 14.0
	y := pdf.GetY()
	for i := range labels {
		pdf.SetXY(x0+float64(i)*w, y)
		if i == 4 {
			pdf.SetFillColor(255, 248, 243)
			pdf.Rect(x0+float64(i)*w, y, w, 16, "F")
		}
		pdf.SetFont("noto", "", 7)
		pdf.SetTextColor(107, 112, 117)
		pdf.CellFormat(w-1, 5, labels[i], "", 2, "L", false, 0, "")
		pdf.SetFont("noto", "B", 10)
		pdf.SetTextColor(11, 13, 15)
		pdf.CellFormat(w-1, 6, moneyUSD(values[i], view.QuotaPerUnit), "", 0, "L", false, 0, "")
	}
	pdf.SetY(y + 18)
	if view.AdjustmentQuota != 0 {
		pdf.SetFont("noto", "", 8)
		pdf.CellFormat(0, 5, copy["adjust"]+": "+moneyUSD(view.AdjustmentQuota, view.QuotaPerUnit), "", 1, "L", false, 0, "")
	}
	pdf.SetFont("noto", "", 8)
	pdf.SetTextColor(77, 82, 86)
	eq := copy["eq"]
	line := fmt.Sprintf("%s + %s − %s + %s = %s",
		moneyUSD(view.OpeningQuota, view.QuotaPerUnit),
		moneyUSD(view.TopupQuota, view.QuotaPerUnit),
		moneyUSD(view.ConsumeQuota, view.QuotaPerUnit),
		moneyUSD(view.RefundQuota, view.QuotaPerUnit),
		moneyUSD(view.ClosingQuota, view.QuotaPerUnit))
	if view.AdjustmentQuota != 0 {
		eq = copy["eqAdj"]
		line = fmt.Sprintf("%s + %s − %s + %s + %s = %s",
			moneyUSD(view.OpeningQuota, view.QuotaPerUnit),
			moneyUSD(view.TopupQuota, view.QuotaPerUnit),
			moneyUSD(view.ConsumeQuota, view.QuotaPerUnit),
			moneyUSD(view.RefundQuota, view.QuotaPerUnit),
			moneyUSD(view.AdjustmentQuota, view.QuotaPerUnit),
			moneyUSD(view.ClosingQuota, view.QuotaPerUnit))
	}
	pdf.CellFormat(90, 6, eq, "", 0, "L", false, 0, "")
	pdf.SetTextColor(11, 13, 15)
	pdf.CellFormat(92, 6, line, "", 1, "R", false, 0, "")
	pdf.Ln(2)
}

func drawPDFCaps(pdf *fpdf.Fpdf, view *StatementView, copy map[string]string) {
	pdf.SetFont("noto", "B", 11)
	pdf.CellFormat(0, 7, "02  "+copy["caps"], "", 1, "L", false, 0, "")
	pdf.SetFillColor(246, 246, 244)
	pdf.SetFont("noto", "", 7)
	headers := []string{copy["cap"], copy["calls"], copy["okfail"], copy["qty"], copy["spend"], copy["refundAmt"], copy["net"]}
	widths := []float64{48, 18, 24, 28, 22, 22, 20}
	for i, h := range headers {
		align := "L"
		if i > 0 {
			align = "R"
		}
		pdf.CellFormat(widths[i], 6, h, "B", 0, align, true, 0, "")
	}
	pdf.Ln(-1)
	pdf.SetFont("noto", "", 8)
	var calls, ok, fail int
	var seconds, count float64
	for _, item := range view.Items {
		name := item.Name
		if name == "" {
			name = item.CapabilityID
		}
		unit := copy["call"]
		if item.Unit == "second" {
			unit = copy["second"]
			seconds += item.BilledQuantity
		} else {
			count += item.BilledQuantity
		}
		vals := []string{
			name,
			fmt.Sprintf("%d", item.Calls),
			fmt.Sprintf("%d / %d", item.Success, item.Failed),
			fmt.Sprintf("%g %s", item.BilledQuantity, unit),
			moneyUSD(item.ConsumeQuota, view.QuotaPerUnit),
			moneyUSD(item.RefundQuota, view.QuotaPerUnit),
			moneyUSD(item.NetQuota, view.QuotaPerUnit),
		}
		for i, v := range vals {
			align := "L"
			if i > 0 {
				align = "R"
			}
			pdf.CellFormat(widths[i], 6, v, "B", 0, align, false, 0, "")
		}
		pdf.Ln(-1)
		pdf.SetFont("noto", "", 6)
		pdf.SetTextColor(102, 107, 112)
		pdf.CellFormat(48, 4, item.CapabilityID, "", 1, "L", false, 0, "")
		pdf.SetTextColor(11, 13, 15)
		pdf.SetFont("noto", "", 8)
		calls += item.Calls
		ok += item.Success
		fail += item.Failed
	}
	pdf.SetFont("noto", "B", 8)
	pdf.CellFormat(widths[0], 6, copy["total"], "T", 0, "L", false, 0, "")
	pdf.CellFormat(widths[1], 6, fmt.Sprintf("%d", calls), "T", 0, "R", false, 0, "")
	pdf.CellFormat(widths[2], 6, fmt.Sprintf("%d / %d", ok, fail), "T", 0, "R", false, 0, "")
	pdf.CellFormat(widths[3], 6, fmt.Sprintf("%g %s / %g %s", seconds, copy["second"], count, copy["call"]), "T", 0, "R", false, 0, "")
	pdf.CellFormat(widths[4], 6, moneyUSD(view.ConsumeQuota, view.QuotaPerUnit), "T", 0, "R", false, 0, "")
	pdf.CellFormat(widths[5], 6, moneyUSD(view.RefundQuota, view.QuotaPerUnit), "T", 0, "R", false, 0, "")
	pdf.CellFormat(widths[6], 6, moneyUSD(view.ConsumeQuota-view.RefundQuota, view.QuotaPerUnit), "T", 1, "R", false, 0, "")
	pdf.Ln(3)
}

func drawPDFDailyChart(pdf *fpdf.Fpdf, view *StatementView, copy map[string]string) {
	pdf.SetFont("noto", "B", 11)
	pdf.CellFormat(0, 7, "03  "+copy["daily"], "", 1, "L", false, 0, "")
	max := 1
	peakDate := ""
	for _, d := range view.Daily {
		if d.ConsumeQuota > max {
			max = d.ConsumeQuota
			peakDate = d.Date
		}
	}
	x0, y0, h, w := 16.0, pdf.GetY()+2, 28.0, 180.0
	n := len(view.Daily)
	if n == 0 {
		n = 1
	}
	barW := w / float64(n)
	pdf.SetDrawColor(156, 161, 165)
	pdf.Line(x0, y0+h, x0+w, y0+h)
	for i, d := range view.Daily {
		bh := 0.6
		if max > 0 {
			bh = float64(d.ConsumeQuota) / float64(max) * h
		}
		if d.ConsumeQuota == max && max > 1 {
			pdf.SetFillColor(255, 107, 26)
		} else {
			pdf.SetFillColor(185, 190, 193)
		}
		pdf.Rect(x0+float64(i)*barW+0.4, y0+h-bh, barW-0.8, bh, "F")
	}
	pdf.SetY(y0 + h + 2)
	pdf.SetFont("noto", "", 8)
	pdf.SetTextColor(107, 112, 117)
	pdf.CellFormat(0, 5, fmt.Sprintf("%s  %s", peakDate, moneyUSD(max, view.QuotaPerUnit)), "", 1, "L", false, 0, "")
}

func drawPDFContinue(pdf *fpdf.Fpdf, view *StatementView, copy map[string]string, zh bool) {
	lockupH := drawPDFLockup(pdf, zh, true)
	pdf.SetFont("noto", "", 9)
	pdf.SetTextColor(85, 90, 94)
	pdf.SetXY(110, pdf.GetY()+(lockupH-5)/2)
	pdf.CellFormat(86, 5, copy["title"]+" · "+view.Month, "", 0, "R", false, 0, "")
	pdf.SetY(pdf.GetY() + lockupH + 1.0)
	pdf.SetDrawColor(11, 13, 15)
	pdf.Line(14, pdf.GetY(), 196, pdf.GetY())
	pdf.Ln(4)
}

func drawPDFLedger(pdf *fpdf.Fpdf, view *StatementView, copy map[string]string) {
	pdf.SetFont("noto", "B", 11)
	pdf.CellFormat(0, 7, "04  "+copy["ledger"], "", 1, "L", false, 0, "")
	pdf.SetFont("noto", "", 7)
	pdf.SetFillColor(246, 246, 244)
	widths := []float64{32, 28, 62, 30, 30}
	headers := []string{copy["date"], copy["type"], copy["desc"], copy["delta"], copy["after"]}
	for i, h := range headers {
		align := "L"
		if i >= 3 {
			align = "R"
		}
		pdf.CellFormat(widths[i], 6, h, "B", 0, align, true, 0, "")
	}
	pdf.Ln(-1)
	pdf.SetFont("noto", "", 7)
	pdf.CellFormat(widths[0], 5, view.Month+"-01", "", 0, "L", false, 0, "")
	pdf.CellFormat(widths[1], 5, copy["opening"], "", 0, "L", false, 0, "")
	pdf.CellFormat(widths[2], 5, copy["openFoot"], "", 0, "L", false, 0, "")
	pdf.CellFormat(widths[3], 5, "—", "", 0, "R", false, 0, "")
	pdf.CellFormat(widths[4], 5, moneyUSD(view.OpeningQuota, view.QuotaPerUnit), "", 1, "R", false, 0, "")
	limit := view.Ledger
	if len(limit) > 18 {
		limit = limit[:18]
	}
	for _, line := range limit {
		pdf.CellFormat(widths[0], 5, line.Date, "", 0, "L", false, 0, "")
		pdf.CellFormat(widths[1], 5, line.Type, "", 0, "L", false, 0, "")
		desc := line.Description
		if desc == "" {
			desc = line.Type
		}
		pdf.CellFormat(widths[2], 5, desc, "", 0, "L", false, 0, "")
		pdf.CellFormat(widths[3], 5, moneyUSD(line.AmountQuota, view.QuotaPerUnit), "", 0, "R", false, 0, "")
		pdf.CellFormat(widths[4], 5, moneyUSD(line.BalanceQuota, view.QuotaPerUnit), "", 1, "R", false, 0, "")
	}
	pdf.SetFont("noto", "B", 7)
	pdf.CellFormat(widths[0]+widths[1]+widths[2]+widths[3], 6, copy["closing"], "T", 0, "L", false, 0, "")
	pdf.CellFormat(widths[4], 6, moneyUSD(view.ClosingQuota, view.QuotaPerUnit), "T", 1, "R", false, 0, "")
	pdf.Ln(3)
}

func drawPDFDailyTable(pdf *fpdf.Fpdf, view *StatementView, copy map[string]string) {
	pdf.SetFont("noto", "B", 11)
	pdf.CellFormat(0, 7, "05  "+copy["dailyDetail"], "", 1, "L", false, 0, "")
	pdf.SetFont("noto", "", 7)
	cols := 5
	rows := (len(view.Daily) + cols - 1) / cols
	for r := 0; r < rows; r++ {
		for c := 0; c < cols; c++ {
			idx := c*rows + r
			if idx >= len(view.Daily) {
				pdf.CellFormat(36, 5, "", "", 0, "L", false, 0, "")
				continue
			}
			d := view.Daily[idx]
			day := d.Date
			if len(day) >= 10 {
				day = day[8:]
			}
			pdf.CellFormat(10, 5, day, "", 0, "L", false, 0, "")
			pdf.CellFormat(26, 5, moneyUSD(d.ConsumeQuota, view.QuotaPerUnit), "", 0, "R", false, 0, "")
		}
		pdf.Ln(-1)
	}
	pdf.Ln(3)
}

func drawPDFNotes(pdf *fpdf.Fpdf, view *StatementView, copy map[string]string) {
	pdf.SetFont("noto", "B", 10)
	pdf.CellFormat(0, 6, copy["notes"], "", 1, "L", false, 0, "")
	pdf.SetFont("noto", "", 8)
	pdf.SetTextColor(85, 90, 94)
	notes := []string{
		"1. USD, UTC period " + view.PeriodStart + " – " + view.PeriodEnd + ".",
		"2. Cross-month refunds are counted in the month the refund occurs.",
		"3. " + copy["tax"],
		"4. Disputes may be submitted within 15 days of settlement, until " + view.DisputeDeadline + " UTC.",
	}
	for _, n := range notes {
		pdf.MultiCell(0, 4.5, n, "", "L", false)
	}
	pdf.Ln(3)
	pdf.SetFont("noto", "", 8)
	pdf.CellFormat(0, 5, copy["auto"], "", 1, "C", false, 0, "")
}

func drawPDFFooter(pdf *fpdf.Fpdf, view *StatementView, copy map[string]string, page, total int) {
	pdf.SetY(280)
	pdf.SetDrawColor(223, 223, 221)
	pdf.Line(14, 278, 196, 278)
	pdf.SetFont("noto", "", 7)
	pdf.SetTextColor(107, 112, 117)
	pdf.CellFormat(120, 5, siteDomain()+"  ·  "+view.StatementNo, "", 0, "L", false, 0, "")
	pdf.CellFormat(62, 5, fmt.Sprintf(copy["page"], page, total), "", 0, "R", false, 0, "")
}

func StatementDownloadName(month, ext string) string {
	return "nocto-statement-" + month + "." + ext
}

func NowUTC() time.Time { return time.Now().UTC() }

var _ = common.SystemName
