package service

import (
	"bytes"
	"fmt"
	"math"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/service/statementfont"
	"github.com/QuantumNous/new-api/service/statementlogo"
	"github.com/go-pdf/fpdf"
)

func ExportStatementPDF(view *StatementView, lang string) ([]byte, error) {
	copy := pdfCopy(lang)
	zh := statementPDFLang(lang) == "zh-TW"
	pdf := fpdf.New("P", "mm", "A4", "")
	pdf.SetMargins(14, 12, 14)
	pdf.SetAutoPageBreak(false, 16)
	pdf.AddUTF8FontFromBytes("noto", "", statementfont.Regular)
	pdf.AddUTF8FontFromBytes("noto", "B", statementfont.Regular)
	pdf.AddUTF8FontFromBytes("mono", "", statementfont.Mono)
	pdf.AddUTF8FontFromBytes("mono", "B", statementfont.Mono)
	registerStatementLogos(pdf)

	pdf.AddPage()
	drawPDFHeader(pdf, view, copy, zh)
	drawPDFAccount(pdf, view, copy)
	drawPDFSummary(pdf, view, copy)
	drawPDFCaps(pdf, view, copy)
	drawPDFDailyChart(pdf, view, copy)
	pageCount := 2
	drawPDFFooter(pdf, view, copy, 1, pageCount)

	pdf.AddPage()
	drawPDFContinue(pdf, view, copy, zh)
	drawPDFLedger(pdf, view, copy, zh)
	drawPDFDailyTable(pdf, view, copy)
	drawPDFNotes(pdf, view, copy, zh)
	drawPDFFooter(pdf, view, copy, 2, pageCount)

	var buf bytes.Buffer
	if err := pdf.Output(&buf); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

func pxToMM(px float64) float64 { return px * 25.4 / 96 }

func registerStatementLogos(pdf *fpdf.Fpdf) {
	opt := fpdf.ImageOptions{ImageType: "PNG"}
	pdf.RegisterImageOptionsReader("nocto-mark", opt, bytes.NewReader(statementlogo.Mark))
	pdf.RegisterImageOptionsReader("nocto-wordmark", opt, bytes.NewReader(statementlogo.Wordmark))
	pdf.RegisterImageOptionsReader("nocto-horizontal", opt, bytes.NewReader(statementlogo.Horizontal))
}

func drawPDFLockup(pdf *fpdf.Fpdf, zh bool, compact bool) float64 {
	x, y := 14.0, pdf.GetY()
	markH := pxToMM(31)
	wordH := pxToMM(18)
	gap := pxToMM(6)
	divH := pxToMM(11)
	nameSize := 10.5
	horizH := pxToMM(31)
	if compact {
		markH = pxToMM(20)
		wordH = pxToMM(11)
		gap = pxToMM(4)
		divH = pxToMM(8)
		nameSize = 8
		horizH = pxToMM(20)
	}
	opt := fpdf.ImageOptions{ImageType: "PNG"}
	if !zh {
		horizW := horizH * 620 / 204
		pdf.ImageOptions("nocto-horizontal", x, y, horizW, horizH, false, opt, 0, "")
		return horizH
	}
	markW := markH * 158 / 214
	wordW := wordH * 508 / 111
	markGap := pxToMM(7)
	if compact {
		markGap = pxToMM(6)
	}
	pdf.ImageOptions("nocto-mark", x, y, markW, markH, false, opt, 0, "")
	wordX := x + markW + markGap
	wordY := y + (markH-wordH)/2
	pdf.ImageOptions("nocto-wordmark", wordX, wordY, wordW, wordH, false, opt, 0, "")
	divX := wordX + wordW + gap
	divY := y + (markH-divH)/2
	pdf.SetDrawColor(11, 13, 15)
	pdf.SetLineWidth(0.18)
	pdf.Line(divX, divY, divX, divY+divH)
	pdf.SetTextColor(11, 13, 15)
	pdf.SetFont("noto", "", nameSize)
	pdf.SetXY(divX+gap, y+(markH-nameSize*0.35)/2)
	pdf.CellFormat(18, markH*0.7, "靈梟", "", 0, "L", false, 0, "")
	return markH
}

func drawSampleBadge(pdf *fpdf.Fpdf, zh bool) {
	if !zh {
		return
	}
	label := "範例數據 · SAMPLE"
	pdf.SetFont("noto", "", 7.5)
	w := pdf.GetStringWidth(label) + 4
	x := 196 - w
	y := pdf.GetY() + 1.2
	pdf.SetDrawColor(255, 192, 159)
	pdf.SetFillColor(255, 248, 243)
	pdf.SetTextColor(184, 71, 11)
	pdf.Rect(x, y, w, 5.2, "FD")
	pdf.SetXY(x, y+0.6)
	pdf.CellFormat(w, 4, label, "", 0, "C", false, 0, "")
}

func drawPDFHeader(pdf *fpdf.Fpdf, view *StatementView, copy map[string]string, zh bool) {
	y0 := pdf.GetY()
	lockupH := drawPDFLockup(pdf, zh, false)
	if view.Sample {
		pdf.SetY(y0)
		drawSampleBadge(pdf, zh)
	}
	pdf.SetY(y0 + lockupH + 1.6)
	pdf.SetDrawColor(11, 13, 15)
	pdf.SetLineWidth(0.35)
	pdf.Line(14, pdf.GetY(), 196, pdf.GetY())
	pdf.Ln(4.2)

	leftY := pdf.GetY()
	pdf.SetTextColor(11, 13, 15)
	pdf.SetFont("noto", "B", 22)
	pdf.SetXY(14, leftY)
	pdf.CellFormat(100, 9, copy["title"], "", 1, "L", false, 0, "")
	pdf.SetFont("noto", "", 10)
	pdf.SetTextColor(96, 102, 107)
	pdf.CellFormat(100, 5.5, copy["subtitle"], "", 1, "L", false, 0, "")
	pdf.Ln(1.5)
	pdf.SetFont("noto", "", 7.2)
	pdf.SetTextColor(107, 112, 117)
	pdf.CellFormat(100, 4, copy["period"], "", 1, "L", false, 0, "")
	pdf.SetFont("mono", "", 8)
	pdf.SetTextColor(65, 70, 74)
	pdf.CellFormat(100, 4.5, periodLine(view), "", 1, "L", false, 0, "")

	status := copy["settled"]
	if view.Status == "in_progress" {
		status = copy["live"]
	} else if view.Status == "disputed" {
		status = copy["disputed"]
	}
	rows := [][2]string{
		{copy["no"], view.StatementNo},
		{copy["status"], status},
		{copy["closedAt"], settledStamp(view)},
		{copy["generated"], snapshotStamp(view)},
		{copy["currency"], "USD"},
	}
	metaY := leftY
	for i, row := range rows {
		pdf.SetXY(112, metaY+float64(i)*5.1)
		pdf.SetFont("noto", "", 8)
		pdf.SetTextColor(107, 112, 117)
		pdf.CellFormat(32, 5, row[0], "", 0, "L", false, 0, "")
		if i == 1 {
			pdf.SetTextColor(23, 107, 69)
			pdf.SetFont("noto", "B", 8)
			tw := pdf.GetStringWidth(row[1])
			pdf.SetFillColor(35, 132, 90)
			pdf.Circle(196-tw-2.2, metaY+float64(i)*5.1+2.5, 0.7, "F")
			pdf.SetXY(196-tw, metaY+float64(i)*5.1)
			pdf.CellFormat(tw, 5, row[1], "", 0, "L", false, 0, "")
		} else {
			pdf.SetTextColor(11, 13, 15)
			pdf.SetFont("mono", "", 8)
			pdf.CellFormat(52, 5, row[1], "", 0, "R", false, 0, "")
		}
	}
	pdf.SetY(leftY + 28)
}

func periodLine(view *StatementView) string {
	start, err1 := time.Parse(time.RFC3339, view.PeriodStart)
	end, err2 := time.Parse(time.RFC3339, view.PeriodEnd)
	if err1 != nil || err2 != nil {
		return view.Month + " (UTC)"
	}
	last := end.Add(-time.Minute)
	return start.UTC().Format("2006-01-02 15:04") + " – " + last.UTC().Format("2006-01-02 15:04") + " (UTC)"
}

func settledStamp(view *StatementView) string {
	if view.SettledAt != "" {
		return view.SettledAt
	}
	end, err := time.Parse(time.RFC3339, view.PeriodEnd)
	if err != nil {
		return ""
	}
	return end.UTC().Format("2006-01-02 15:04") + " (UTC)"
}

func snapshotStamp(view *StatementView) string {
	if view.SnapshotAt != "" {
		return view.SnapshotAt
	}
	if view.AsOf == "" {
		return settledStamp(view)
	}
	t, err := time.Parse(time.RFC3339, view.AsOf)
	if err != nil {
		return view.AsOf
	}
	return t.UTC().Format("2006-01-02 15:04") + " (UTC)"
}

func drawPDFAccount(pdf *fpdf.Fpdf, view *StatementView, copy map[string]string) {
	y := pdf.GetY()
	pdf.SetDrawColor(225, 226, 225)
	pdf.SetFillColor(250, 250, 249)
	pdf.Rect(14, y, 182, 16.5, "D")
	pdf.Line(14, y+6.2, 196, y+6.2)
	pdf.SetXY(17, y+1.2)
	pdf.SetFont("noto", "B", 8)
	pdf.SetTextColor(11, 13, 15)
	pdf.CellFormat(80, 4.5, copy["account"], "", 0, "L", false, 0, "")
	if view.Sample {
		pdf.SetFont("noto", "", 7)
		pdf.SetTextColor(184, 71, 11)
		pdf.SetXY(130, y+1.3)
		pdf.CellFormat(62, 4.2, "範例帳戶 · 虛構資料", "", 0, "R", false, 0, "")
	}
	cols := [][2]string{
		{copy["name"], view.AccountName},
		{copy["uid"], accountPublicID(view)},
		{copy["email"], view.AccountEmail},
	}
	for i, col := range cols {
		x := 17 + float64(i)*58
		pdf.SetXY(x, y+7.2)
		pdf.SetFont("noto", "", 7)
		pdf.SetTextColor(107, 112, 117)
		pdf.CellFormat(54, 3.6, col[0], "", 1, "L", false, 0, "")
		pdf.SetX(x)
		pdf.SetFont("noto", "B", 8.5)
		if i > 0 {
			pdf.SetFont("mono", "", 8)
		}
		pdf.SetTextColor(11, 13, 15)
		pdf.CellFormat(54, 4.4, col[1], "", 0, "L", false, 0, "")
	}
	pdf.SetY(y + 19)
}

func accountPublicID(view *StatementView) string {
	if view.AccountPublicID != "" {
		return view.AccountPublicID
	}
	if view.UserID > 0 {
		return fmt.Sprintf("usr_%d", view.UserID)
	}
	return ""
}

func drawSectionHead(pdf *fpdf.Fpdf, num, title, en, aside string) {
	y := pdf.GetY()
	pdf.SetXY(14, y)
	pdf.SetFont("mono", "", 8)
	pdf.SetTextColor(217, 83, 11)
	pdf.CellFormat(7, 6, num, "", 0, "L", false, 0, "")
	pdf.SetFont("noto", "B", 10.5)
	pdf.SetTextColor(11, 13, 15)
	pdf.CellFormat(pdf.GetStringWidth(title)+1, 6, title, "", 0, "L", false, 0, "")
	if en != "" {
		pdf.SetFont("noto", "", 8)
		pdf.SetTextColor(119, 124, 128)
		pdf.CellFormat(50, 6, en, "", 0, "L", false, 0, "")
	}
	pdf.SetFont("noto", "", 7.2)
	pdf.SetTextColor(107, 112, 117)
	pdf.SetXY(120, y)
	pdf.CellFormat(76, 6, aside, "", 1, "R", false, 0, "")
}

func drawPDFSummary(pdf *fpdf.Fpdf, view *StatementView, copy map[string]string) {
	drawSectionHead(pdf, "01", copy["summary"], copy["enSummary"], "USD")
	labels := []string{copy["opening"], copy["topup"], copy["consume"], copy["refund"], copy["closing"]}
	values := []int{view.OpeningQuota, view.TopupQuota, view.ConsumeQuota, view.RefundQuota, view.ClosingQuota}
	feet := []string{copy["openFoot"], topupFoot(view, copy), copy["spendFoot"], copy["refundFoot"], copy["closeFoot"]}
	w := 36.4
	y := pdf.GetY()
	pdf.SetDrawColor(11, 13, 15)
	pdf.Line(14, y, 196, y)
	for i := range labels {
		x := 14 + float64(i)*w
		if i == 4 {
			pdf.SetFillColor(255, 248, 243)
			pdf.Rect(x, y, w, 18.5, "F")
			pdf.SetDrawColor(255, 107, 26)
			pdf.SetLineWidth(0.6)
			pdf.Line(x, y, x+w, y)
		}
		if i > 0 {
			pdf.SetDrawColor(229, 229, 227)
			pdf.SetLineWidth(0.2)
			pdf.Line(x, y+1.2, x, y+17.2)
		}
		pdf.SetXY(x+1.6, y+1.6)
		pdf.SetFont("noto", "", 7.2)
		pdf.SetTextColor(107, 112, 117)
		pdf.CellFormat(w-3, 4, labels[i], "", 1, "L", false, 0, "")
		pdf.SetX(x + 1.6)
		pdf.SetFont("mono", "B", 9.5)
		pdf.SetTextColor(11, 13, 15)
		pdf.CellFormat(w-3, 5.5, moneyUSD(values[i], view.QuotaPerUnit), "", 1, "L", false, 0, "")
		pdf.SetX(x + 1.6)
		pdf.SetFont("noto", "", 6.4)
		pdf.SetTextColor(119, 124, 128)
		pdf.CellFormat(w-3, 3.6, feet[i], "", 0, "L", false, 0, "")
	}
	pdf.SetY(y + 18.5)
	if view.AdjustmentQuota != 0 {
		pdf.SetFont("noto", "", 7.4)
		pdf.SetTextColor(77, 82, 86)
		pdf.CellFormat(0, 5, copy["adjust"]+": "+signedMoneyUSD(view.AdjustmentQuota, view.QuotaPerUnit), "", 1, "L", false, 0, "")
	}
	pdf.SetDrawColor(225, 226, 225)
	pdf.Line(14, pdf.GetY(), 196, pdf.GetY())
	pdf.Ln(1.4)
	pdf.SetFont("noto", "", 7.4)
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
		sign := "+"
		adjustAbs := view.AdjustmentQuota
		if view.AdjustmentQuota < 0 {
			eq = copy["eqAdjNeg"]
			sign = "−"
			adjustAbs = -view.AdjustmentQuota
		}
		line = fmt.Sprintf("%s + %s − %s + %s %s %s = %s",
			moneyUSD(view.OpeningQuota, view.QuotaPerUnit),
			moneyUSD(view.TopupQuota, view.QuotaPerUnit),
			moneyUSD(view.ConsumeQuota, view.QuotaPerUnit),
			moneyUSD(view.RefundQuota, view.QuotaPerUnit),
			sign,
			moneyUSD(adjustAbs, view.QuotaPerUnit),
			moneyUSD(view.ClosingQuota, view.QuotaPerUnit))
	}
	pdf.CellFormat(88, 5, eq, "", 0, "L", false, 0, "")
	pdf.SetFont("mono", "", 7.4)
	pdf.SetTextColor(11, 13, 15)
	pdf.CellFormat(94, 5, line, "", 1, "R", false, 0, "")
	pdf.Ln(2.2)
}

func topupFoot(view *StatementView, copy map[string]string) string {
	if view.TopupCaption != "" {
		return view.TopupCaption
	}
	if view.TopupCount > 0 {
		return fmt.Sprintf("%s · %d", copy["topupFoot"], view.TopupCount)
	}
	return copy["topupFoot"]
}

func drawPDFCaps(pdf *fpdf.Fpdf, view *StatementView, copy map[string]string) {
	drawSectionHead(pdf, "02", copy["caps"], copy["enCaps"], copy["qtyAside"])
	if copy["qtyAside"] == "" {
		// keep aside from earlier map; zh uses 金額單位
	}
	headers := []string{copy["cap"], copy["calls"], copy["okfail"], copy["qty"], copy["spend"], copy["refundAmt"], copy["net"]}
	widths := []float64{49, 16, 22, 30, 22, 22, 21}
	pdf.SetFillColor(246, 246, 244)
	pdf.SetDrawColor(11, 13, 15)
	pdf.SetFont("noto", "", 7)
	pdf.SetTextColor(85, 90, 94)
	y := pdf.GetY()
	pdf.Line(14, y, 196, y)
	x := 14.0
	for i, h := range headers {
		align := "L"
		if i > 0 {
			align = "R"
		}
		pdf.SetXY(x, y+0.6)
		pdf.CellFormat(widths[i]-1.2, 5.2, h, "", 0, align, false, 0, "")
		x += widths[i]
	}
	pdf.SetY(y + 6.2)
	pdf.SetDrawColor(221, 222, 220)
	pdf.Line(14, pdf.GetY(), 196, pdf.GetY())

	var calls, ok, fail, pending int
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
		rowY := pdf.GetY()
		pdf.SetXY(14.5, rowY+0.8)
		pdf.SetFont("noto", "B", 8)
		pdf.SetTextColor(11, 13, 15)
		pdf.CellFormat(widths[0]-2, 4, name, "", 1, "L", false, 0, "")
		pdf.SetX(14.5)
		pdf.SetFont("mono", "", 6.4)
		pdf.SetTextColor(102, 107, 112)
		pdf.CellFormat(widths[0]-2, 3.4, item.CapabilityID, "", 0, "L", false, 0, "")

		vals := []string{
			formatQty(float64(item.Calls)),
			fmt.Sprintf("%s / %s", formatQty(float64(item.Success)), formatQty(float64(item.Failed))),
			"",
			moneyUSD(item.ConsumeQuota, view.QuotaPerUnit),
			moneyUSD(item.RefundQuota, view.QuotaPerUnit),
			moneyUSD(item.NetQuota, view.QuotaPerUnit),
		}
		x = 14 + widths[0]
		for i, v := range vals {
			pdf.SetXY(x, rowY+1.6)
			pdf.SetFont("mono", "", 7.4)
			pdf.SetTextColor(11, 13, 15)
			if i == 5 {
				pdf.SetFont("mono", "B", 7.4)
			}
			if i == 2 {
				drawMixedCell(pdf, x, rowY+1.6, widths[i+1]-1.2, 4, formatQty(item.BilledQuantity)+" "+unit, "R", "", 7.4)
				pdf.SetTextColor(107, 112, 117)
				drawMixedCell(pdf, x, rowY+5.4, widths[i+1]-1.2, 3.2, qtySubline(item, unit), "R", "", 6.2)
			} else {
				pdf.CellFormat(widths[i+1]-1.2, 5, v, "", 0, "R", false, 0, "")
			}
			x += widths[i+1]
		}
		pdf.SetY(rowY + 9.2)
		pdf.SetDrawColor(231, 231, 229)
		pdf.Line(14, pdf.GetY(), 196, pdf.GetY())
		calls += item.Calls
		ok += item.Success
		fail += item.Failed
		pending += item.Pending
	}

	rowY := pdf.GetY()
	pdf.SetFillColor(250, 250, 249)
	pdf.Rect(14, rowY, 182, 9.2, "F")
	pdf.SetDrawColor(11, 13, 15)
	pdf.Line(14, rowY, 196, rowY)
	pdf.SetXY(14.5, rowY+2.2)
	pdf.SetFont("noto", "B", 8)
	pdf.CellFormat(widths[0]-2, 5, copy["total"], "", 0, "L", false, 0, "")
	pdf.SetFont("mono", "B", 7.4)
	x = 14 + widths[0]
	totals := []string{formatQty(float64(calls)), formatQty(float64(ok)) + " / " + formatQty(float64(fail))}
	for i, v := range totals {
		pdf.SetXY(x, rowY+2.2)
		pdf.CellFormat(widths[i+1]-1.2, 5, v, "", 0, "R", false, 0, "")
		x += widths[i+1]
	}
	drawMixedCell(pdf, x, rowY+0.8, widths[3]-1.2, 4, formatQty(seconds)+" "+copy["second"], "R", "B", 7.4)
	drawMixedCell(pdf, x, rowY+4.6, widths[3]-1.2, 3.6, formatQty(count)+" "+copy["call"], "R", "B", 7.4)
	x += widths[3]
	pdf.SetFont("mono", "B", 7.4)
	pdf.SetTextColor(11, 13, 15)
	money := []string{
		moneyUSD(view.ConsumeQuota, view.QuotaPerUnit),
		moneyUSD(view.RefundQuota, view.QuotaPerUnit),
		moneyUSD(view.ConsumeQuota-view.RefundQuota, view.QuotaPerUnit),
	}
	for i, v := range money {
		pdf.SetXY(x, rowY+2.2)
		pdf.CellFormat(widths[i+4]-1.2, 5, v, "", 0, "R", false, 0, "")
		x += widths[i+4]
	}
	pdf.SetY(rowY + 9.2)
	pdf.Line(14, pdf.GetY(), 196, pdf.GetY())
	pdf.Ln(1.4)
	pdf.SetFont("noto", "", 7)
	pdf.SetTextColor(107, 112, 117)
	pdf.MultiCell(0, 3.8, fmt.Sprintf(copy["qtyNote"], pending), "", "L", false)
	pdf.Ln(2)
}

func formatQty(v float64) string {
	n := int64(math.Round(v))
	s := fmt.Sprintf("%d", n)
	if n < 1000 {
		return s
	}
	var b strings.Builder
	for i, ch := range s {
		if i > 0 && (len(s)-i)%3 == 0 {
			b.WriteByte(',')
		}
		b.WriteRune(ch)
	}
	return b.String()
}

func qtySubline(item StatementCapabilityItem, unit string) string {
	price := ""
	if item.UnitPrice > 0 {
		price = fmt.Sprintf("$%.3f / %s", item.UnitPrice, unit)
	}
	if item.Tier != "" && price != "" {
		return item.Tier + " · " + price
	}
	if item.Tier != "" {
		return item.Tier
	}
	return price
}

func drawPDFDailyChart(pdf *fpdf.Fpdf, view *StatementView, copy map[string]string) {
	aside := copy["dailyAside"]
	drawSectionHead(pdf, "03", copy["daily"], copy["enDaily"], aside)
	maxV := 0.0
	peakDate := ""
	sum := 0
	for _, d := range view.Daily {
		usd := float64(d.ConsumeQuota) / view.QuotaPerUnit
		sum += d.ConsumeQuota
		if usd > maxV {
			maxV = usd
			peakDate = d.Date
		}
	}
	axisMax := math.Ceil(maxV/10) * 10
	if axisMax < 10 {
		axisMax = 10
	}
	x0, y0, h, w := 24.0, pdf.GetY()+1.5, 28.0, 170.0
	pdf.SetFont("mono", "", 6.5)
	pdf.SetTextColor(107, 112, 117)
	steps := 3
	for i := 0; i <= steps; i++ {
		val := axisMax * float64(steps-i) / float64(steps)
		yy := y0 + h*float64(i)/float64(steps)
		pdf.SetXY(14, yy-1.6)
		pdf.CellFormat(9, 3.2, fmt.Sprintf("$%.0f", val), "", 0, "R", false, 0, "")
		if i == steps {
			pdf.SetDrawColor(156, 161, 165)
		} else {
			pdf.SetDrawColor(232, 232, 230)
		}
		pdf.Line(x0, yy, x0+w, yy)
	}
	n := len(view.Daily)
	if n == 0 {
		n = 1
	}
	barW := w / float64(n)
	for i, d := range view.Daily {
		usd := float64(d.ConsumeQuota) / view.QuotaPerUnit
		bh := 0.4
		if axisMax > 0 {
			bh = usd / axisMax * h
		}
		if d.Date == peakDate && d.ConsumeQuota > 0 {
			pdf.SetFillColor(255, 107, 26)
		} else {
			pdf.SetFillColor(185, 190, 193)
		}
		pdf.Rect(x0+float64(i)*barW+0.45, y0+h-bh, math.Max(0.8, barW-0.9), bh, "F")
		day := i + 1
		if day == 1 || day == 5 || day == 10 || day == 15 || day == 20 || day == 25 || day == n {
			pdf.SetXY(x0+float64(i)*barW-1.5, y0+h+0.6)
			pdf.SetFont("mono", "", 6.2)
			pdf.SetTextColor(107, 112, 117)
			pdf.CellFormat(barW+3, 3.2, fmt.Sprintf("%02d", day), "", 0, "C", false, 0, "")
		}
	}
	pdf.SetY(y0 + h + 5)
	pdf.SetDrawColor(231, 231, 229)
	pdf.Line(14, pdf.GetY(), 196, pdf.GetY())
	pdf.Ln(1.4)
	avg := 0.0
	if len(view.Daily) > 0 {
		avg = float64(sum) / float64(len(view.Daily)) / view.QuotaPerUnit
	}
	pdf.SetFont("noto", "", 7.2)
	pdf.SetTextColor(107, 112, 117)
	pdf.SetFillColor(255, 107, 26)
	pdf.Rect(14, pdf.GetY()+1.1, 2, 2, "F")
	pdf.SetXY(17, pdf.GetY())
	pdf.CellFormat(70, 4.2, copy["peak"]+"  "+peakDate+"   "+moneyUSD(int(math.Round(maxV*view.QuotaPerUnit)), view.QuotaPerUnit), "", 0, "L", false, 0, "")
	pdf.CellFormat(50, 4.2, copy["avg"]+"  $"+fmt.Sprintf("%.4f", avg), "", 0, "C", false, 0, "")
	pdf.CellFormat(59, 4.2, copy["monthSpend"]+"  "+moneyUSD(view.ConsumeQuota, view.QuotaPerUnit), "", 1, "R", false, 0, "")
}

func drawPDFContinue(pdf *fpdf.Fpdf, view *StatementView, copy map[string]string, zh bool) {
	lockupH := drawPDFLockup(pdf, zh, true)
	pdf.SetFont("noto", "", 8)
	pdf.SetTextColor(85, 90, 94)
	pdf.SetXY(110, pdf.GetY()+(lockupH-4)/2)
	label := copy["title"] + " · " + view.Month
	if zh {
		label = copy["title"] + " · " + monthTitle(view.Month)
	}
	pdf.CellFormat(86, 4, label, "", 0, "R", false, 0, "")
	pdf.SetY(pdf.GetY() + lockupH + 1.2)
	pdf.SetDrawColor(11, 13, 15)
	pdf.Line(14, pdf.GetY(), 196, pdf.GetY())
	pdf.Ln(3.5)
}

func monthTitle(month string) string {
	t, err := time.Parse("2006-01", month)
	if err != nil {
		return month
	}
	return fmt.Sprintf("%d 年 %d 月", t.Year(), int(t.Month()))
}

func drawPDFLedger(pdf *fpdf.Fpdf, view *StatementView, copy map[string]string, zh bool) {
	aside := "UTC · USD"
	if view.Sample && zh {
		aside = "範例數據 · 時間均為 UTC · USD"
	}
	drawSectionHead(pdf, "04", copy["ledger"], copy["enLedger"], aside)
	widths := []float64{34, 16, 78, 27, 27}
	headers := []string{copy["date"], copy["type"], copy["desc"], copy["delta"], copy["after"]}
	pdf.SetFillColor(246, 246, 244)
	pdf.SetFont("noto", "", 7)
	pdf.SetTextColor(85, 90, 94)
	x := 14.0
	y := pdf.GetY()
	pdf.SetDrawColor(11, 13, 15)
	pdf.Line(14, y, 196, y)
	for i, h := range headers {
		align := "L"
		if i >= 3 {
			align = "R"
		}
		pdf.SetXY(x, y+0.5)
		pdf.CellFormat(widths[i]-1, 5, h, "", 0, align, false, 0, "")
		x += widths[i]
	}
	pdf.SetY(y + 6)
	pdf.Line(14, pdf.GetY(), 196, pdf.GetY())

	lines := groupPDFLedger(view, copy)
	drawLedgerRow(pdf, widths, view.Month+"-01", copy["tagOpen"], copy["openFoot"], "—", moneyUSD(view.OpeningQuota, view.QuotaPerUnit), true, false)
	for _, line := range lines {
		desc := line.Description
		if desc == "" {
			desc = line.Type
		}
		drawLedgerRow(pdf, widths, line.Date, ledgerTag(line.Type, copy), desc, signedMoneyUSD(line.AmountQuota, view.QuotaPerUnit), moneyUSD(line.BalanceQuota, view.QuotaPerUnit), false, line.AmountQuota > 0)
	}
	drawLedgerRow(pdf, widths, lastDay(view), copy["tagClose"], copy["closeFoot"], "—", moneyUSD(view.ClosingQuota, view.QuotaPerUnit), true, false)
	pdf.Ln(1)
	pdf.SetFont("noto", "", 6.8)
	pdf.SetTextColor(107, 112, 117)
	pdf.MultiCell(0, 3.6, copy["ledgerNote"], "", "L", false)
	pdf.Ln(2.5)
}

func drawLedgerRow(pdf *fpdf.Fpdf, widths []float64, date, typ, desc, amt, bal string, anchor, credit bool) {
	y := pdf.GetY()
	if anchor {
		pdf.SetFillColor(250, 250, 249)
		pdf.Rect(14, y, 182, 5.4, "F")
	}
	pdf.SetXY(14.5, y+0.6)
	pdf.SetFont("mono", "", 6.8)
	pdf.SetTextColor(11, 13, 15)
	pdf.CellFormat(widths[0]-1, 4.2, date, "", 0, "L", false, 0, "")
	if credit {
		pdf.SetTextColor(184, 71, 11)
		pdf.SetFont("noto", "B", 7)
	} else {
		pdf.SetFont("noto", "", 7)
	}
	pdf.CellFormat(widths[1]-1, 4.2, typ, "", 0, "L", false, 0, "")
	pdf.SetTextColor(11, 13, 15)
	pdf.SetFont("noto", "", 7)
	pdf.CellFormat(widths[2]-1, 4.2, desc, "", 0, "L", false, 0, "")
	pdf.SetFont("mono", "", 6.8)
	pdf.CellFormat(widths[3]-1, 4.2, amt, "", 0, "R", false, 0, "")
	pdf.SetFont("mono", "B", 6.8)
	pdf.CellFormat(widths[4]-1.5, 4.2, bal, "", 1, "R", false, 0, "")
	pdf.SetDrawColor(231, 231, 229)
	pdf.Line(14, pdf.GetY()+0.3, 196, pdf.GetY()+0.3)
	pdf.Ln(0.6)
}

func groupPDFLedger(view *StatementView, copy map[string]string) []StatementLedgerLine {
	if len(view.Ledger) == 0 {
		return nil
	}
	// Sample fixtures already use grouped date ranges.
	if strings.Contains(view.Ledger[0].Date, "–") || strings.Contains(view.Ledger[len(view.Ledger)-1].Date, "–") {
		return view.Ledger
	}
	out := make([]StatementLedgerLine, 0, len(view.Ledger))
	var spend StatementLedgerLine
	flush := func() {
		if spend.AmountQuota == 0 && spend.Date == "" {
			return
		}
		out = append(out, spend)
		spend = StatementLedgerLine{}
	}
	for _, line := range view.Ledger {
		if line.Type == "consume" || line.Type == "reserve" || line.Type == "other_debit" {
			day := line.Date
			if len(day) >= 10 {
				day = day[5:]
			}
			if spend.Date == "" {
				spend = StatementLedgerLine{Date: day, Type: "consume", Description: copy["spendGroup"], AmountQuota: line.AmountQuota, BalanceQuota: line.BalanceQuota}
			} else {
				start := spend.Date
				if i := strings.Index(start, "–"); i >= 0 {
					start = strings.TrimSpace(start[:i])
				}
				if start == day {
					spend.Date = day
				} else {
					spend.Date = start + " – " + day
				}
				spend.AmountQuota += line.AmountQuota
				spend.BalanceQuota = line.BalanceQuota
			}
			continue
		}
		flush()
		desc := line.Description
		if desc == "" {
			desc = ledgerTypeLabel(line.Type, copy)
		}
		out = append(out, StatementLedgerLine{Date: line.Date, Type: line.Type, Description: desc, AmountQuota: line.AmountQuota, BalanceQuota: line.BalanceQuota})
	}
	flush()
	return out
}

func ledgerTypeLabel(kind string, copy map[string]string) string {
	return ledgerTag(kind, copy)
}

func ledgerTag(kind string, copy map[string]string) string {
	switch kind {
	case "topup", "admin_add", "redemption", "register_reward", "invitee_reward", "checkin_reward", "other_credit":
		return copy["tagTopup"]
	case "refund", "reserve_release":
		return copy["tagRefund"]
	case "consume", "reserve", "other_debit", "subscription":
		return copy["tagSpend"]
	default:
		return copy["tagAdjust"]
	}
}

func lastDay(view *StatementView) string {
	if len(view.Daily) == 0 {
		return view.Month
	}
	return view.Daily[len(view.Daily)-1].Date
}

func drawPDFDailyTable(pdf *fpdf.Fpdf, view *StatementView, copy map[string]string) {
	drawSectionHead(pdf, "05", copy["dailyDetail"], copy["enDailyDetail"], view.Month+" · UTC · USD")
	cols := 5
	rows := (len(view.Daily) + cols - 1) / cols
	pdf.SetFont("noto", "", 6.8)
	pdf.SetTextColor(85, 90, 94)
	for c := 0; c < cols; c++ {
		pdf.CellFormat(12, 4.5, copy["dateShort"], "", 0, "L", false, 0, "")
		pdf.CellFormat(24, 4.5, copy["amount"], "", 0, "R", false, 0, "")
	}
	pdf.Ln(-1)
	for r := 0; r < rows; r++ {
		for c := 0; c < cols; c++ {
			idx := c*rows + r
			if idx >= len(view.Daily) {
				pdf.CellFormat(36, 4.4, "", "", 0, "L", false, 0, "")
				continue
			}
			d := view.Daily[idx]
			day := d.Date
			if len(day) >= 10 {
				day = day[8:]
			}
			pdf.SetFont("mono", "", 6.8)
			pdf.SetTextColor(119, 124, 128)
			pdf.CellFormat(12, 4.4, day, "", 0, "L", false, 0, "")
			pdf.SetTextColor(11, 13, 15)
			pdf.CellFormat(24, 4.4, moneyUSD(d.ConsumeQuota, view.QuotaPerUnit), "", 0, "R", false, 0, "")
		}
		pdf.Ln(-1)
	}
	pdf.Ln(2.5)
}

func drawPDFNotes(pdf *fpdf.Fpdf, view *StatementView, copy map[string]string, zh bool) {
	pdf.SetDrawColor(217, 218, 219)
	pdf.Line(14, pdf.GetY(), 196, pdf.GetY())
	pdf.Ln(2)
	pdf.SetFont("noto", "B", 9)
	pdf.SetTextColor(11, 13, 15)
	pdf.CellFormat(20, 5, copy["notes"], "", 0, "L", false, 0, "")
	pdf.SetFont("noto", "", 8)
	pdf.SetTextColor(119, 124, 128)
	pdf.CellFormat(30, 5, copy["enNotes"], "", 1, "L", false, 0, "")
	pdf.SetFont("noto", "", 7.2)
	pdf.SetTextColor(85, 90, 94)
	deadline := view.DisputeDeadline
	if deadline != "" && !strings.Contains(deadline, "UTC") {
		if strings.Contains(deadline, ":") {
			deadline += " (UTC)"
		} else {
			deadline += " 00:00 (UTC)"
		}
	}
	notes := pdfNotes(view, copy, zh, deadline)
	for _, n := range notes {
		pdf.MultiCell(0, 3.8, n, "", "L", false)
	}
	pdf.Ln(2)
	pdf.SetFont("noto", "", 7.2)
	pdf.SetTextColor(107, 112, 117)
	pdf.CellFormat(0, 4.5, copy["auto"], "", 1, "C", false, 0, "")
}

func pdfNotes(view *StatementView, copy map[string]string, zh bool, deadline string) []string {
	start, _ := time.Parse(time.RFC3339, view.PeriodStart)
	end, _ := time.Parse(time.RFC3339, view.PeriodEnd)
	if zh {
		notes := []string{
			fmt.Sprintf("1. 所有金額均以美元（USD）計，帳單週期依 UTC 時間結算：%s 至 %s（不含結束時刻）。", start.UTC().Format("2006-01-02 15:04"), end.UTC().Format("2006-01-02 15:04")),
			"2. 跨月非同步任務的退款計入退款實際發生的月份。若本月只有跨月退款，單項能力的淨額可能為負數。",
			"3. 已結算的對帳單為快照，不會因後續資料調整而變動。本對帳單用於核對預付錢包餘額，不作為稅務發票。",
			"4. 如對帳單有疑問，請於結算後 15 天內，即 " + deadline + " 前，透過控制台的「對帳單有疑問？」提出。",
		}
		if view.Sample {
			notes = append(notes, "5. 本文件為樣板，帳戶及錢包流水明細均為虛構範例，並非實際帳戶帳單。")
		}
		return notes
	}
	notes := []string{
		"1. Amounts are in USD. The UTC period is " + start.UTC().Format("2006-01-02 15:04") + " to " + end.UTC().Format("2006-01-02 15:04") + " (end exclusive).",
		"2. Cross-month refunds are counted in the month the refund occurs.",
		"3. A settled statement is a snapshot. " + copy["tax"],
		"4. Disputes may be submitted within 15 days of settlement, until " + deadline + ".",
	}
	if view.Sample {
		notes = append(notes, "5. This sample uses fictional account and ledger data.")
	}
	return notes
}

func drawPDFFooter(pdf *fpdf.Fpdf, view *StatementView, copy map[string]string, page, total int) {
	pdf.SetY(282)
	pdf.SetDrawColor(223, 223, 221)
	pdf.Line(14, 280, 196, 280)
	pdf.SetFont("noto", "", 7)
	pdf.SetTextColor(107, 112, 117)
	left := siteDomain() + "   ·   " + view.StatementNo
	if view.Sample {
		left += "   ·   範例數據"
	}
	pdf.SetXY(14, 281.2)
	pdf.CellFormat(120, 4.5, left, "", 0, "L", false, 0, "")
	drawMixedCell(pdf, 134, 281.2, 62, 4.5, fmt.Sprintf(copy["page"], page, total), "R", "", 7)
}

func drawMixedCell(pdf *fpdf.Fpdf, x, y, w, h float64, text, align, style string, size float64) {
	runs := splitFontRuns(text)
	total := 0.0
	for _, run := range runs {
		pdf.SetFont(run.font, style, size)
		total += pdf.GetStringWidth(run.text)
	}
	cx := x
	if align == "R" {
		cx = x + w - total
	} else if align == "C" {
		cx = x + (w-total)/2
	}
	for _, run := range runs {
		pdf.SetFont(run.font, style, size)
		rw := pdf.GetStringWidth(run.text)
		pdf.SetXY(cx, y)
		pdf.CellFormat(rw, h, run.text, "", 0, "L", false, 0, "")
		cx += rw
	}
}

type fontRun struct {
	font string
	text string
}

func splitFontRuns(text string) []fontRun {
	if text == "" {
		return nil
	}
	runs := make([]fontRun, 0, 2)
	var b strings.Builder
	font := ""
	for _, r := range text {
		next := monoOrCJK(r)
		if font == "" {
			font = next
		}
		if next != font {
			runs = append(runs, fontRun{font: font, text: b.String()})
			b.Reset()
			font = next
		}
		b.WriteRune(r)
	}
	if b.Len() > 0 {
		runs = append(runs, fontRun{font: font, text: b.String()})
	}
	return runs
}

func monoOrCJK(r rune) string {
	switch r {
	case '−', '–', '—', '·':
		return "mono"
	}
	if r > 0x2E7F {
		return "noto"
	}
	return "mono"
}

func StatementDownloadName(month, ext string) string {
	return "nocto-statement-" + month + "." + ext
}

func NowUTC() time.Time { return time.Now().UTC() }
