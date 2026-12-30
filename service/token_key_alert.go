package service

import (
	"context"
	"fmt"
	"html"
	"strings"
	"sync"
	"sync/atomic"
	"time"
	"unicode/utf8"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/i18n"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/bytedance/gopkg/util/gopool"
)

const tokenKeyAlertTick = 10 * time.Minute

var (
	tokenKeyAlertOnce    sync.Once
	tokenKeyAlertRunning atomic.Bool
)

type tokenDaySpendRow struct {
	TokenId int    `gorm:"column:token_id"`
	Day     string `gorm:"column:day"`
	Quota   int    `gorm:"column:quota"`
}

type pendingKeyAlert struct {
	token         *model.Token
	countries     []string
	ips           []string
	todayQuota    int
	baselineQuota float64
	claimedAt     int64
}

type queuedKeyAlert struct {
	TokenId       int      `json:"token_id"`
	Countries     []string `json:"countries"`
	IPs           []string `json:"ips"`
	TodayQuota    int      `json:"today_quota"`
	BaselineQuota float64  `json:"baseline_quota"`
	ClaimedAt     int64    `json:"claimed_at"`
}

const tokenKeyAlertMailWindow = int64(60 * 60)

var (
	tokenKeyAlertFailMu    sync.Mutex
	tokenKeyAlertFailCount = map[int]int{}
)

func StartTokenKeyAlertTask() {
	tokenKeyAlertOnce.Do(func() {
		if !common.IsMasterNode {
			return
		}
		gopool.Go(func() {
			ticker := time.NewTicker(tokenKeyAlertTick)
			defer ticker.Stop()
			runTokenKeyAlertOnce(time.Now().UTC())
			for range ticker.C {
				runTokenKeyAlertOnce(time.Now().UTC())
			}
		})
	})
}

func runTokenKeyAlertOnce(now time.Time) {
	if !tokenKeyAlertRunning.CompareAndSwap(false, true) {
		return
	}
	defer tokenKeyAlertRunning.Store(false)
	if err := model.DeleteExpiredTokenIpStats(now.Add(-90 * 24 * time.Hour).Unix()); err != nil {
		logger.LogError(context.Background(), common.LogText("token ip cleanup failed: %s", err.Error()))
	}
	setting := operation_setting.GetKeyAlertSetting()
	if !setting.Enabled {
		return
	}
	if err := evaluateTokenKeyAlerts(now, setting); err != nil {
		logger.LogError(context.Background(), common.LogText("token key alert scan failed: %s", err.Error()))
	}
}

func logSpendDayExpr() string {
	switch {
	case common.UsingLogDatabase(common.DatabaseTypeMySQL):
		return "DATE(FROM_UNIXTIME(created_at))"
	case common.UsingLogDatabase(common.DatabaseTypePostgreSQL):
		return "to_char(to_timestamp(created_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD')"
	case common.UsingLogDatabase(common.DatabaseTypeClickHouse):
		return "toString(toDate(created_at))"
	default:
		return "strftime('%Y-%m-%d', created_at, 'unixepoch')"
	}
}

func evaluateTokenKeyAlerts(now time.Time, setting *operation_setting.KeyAlertSetting) error {
	todayStart := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
	windowStart := todayStart.AddDate(0, 0, -setting.BaselineDays)
	todayKey := todayStart.Format("2006-01-02")
	dayExpr := logSpendDayExpr()
	var rows []tokenDaySpendRow
	if err := model.LOG_DB.Model(&model.Log{}).
		Select("token_id, "+dayExpr+" AS day, SUM(quota) AS quota").
		Where("type = ? AND token_id > 0 AND created_at >= ? AND created_at < ?", model.LogTypeConsume, windowStart.Unix(), todayStart.Add(24*time.Hour).Unix()).
		Group("token_id, " + dayExpr).
		Find(&rows).Error; err != nil {
		return err
	}

	type spendAgg struct {
		days      map[string]int
		today     int
		histTotal int
	}
	byToken := map[int]*spendAgg{}
	tokenIds := make([]int, 0)
	for _, row := range rows {
		agg := byToken[row.TokenId]
		if agg == nil {
			agg = &spendAgg{days: map[string]int{}}
			byToken[row.TokenId] = agg
			tokenIds = append(tokenIds, row.TokenId)
		}
		if row.Day >= todayKey {
			agg.today += row.Quota
			continue
		}
		agg.days[row.Day] += row.Quota
		agg.histTotal += row.Quota
	}

	nowUnix := now.Unix()
	if err := flushDueUserKeyAlertMails(nowUnix); err != nil {
		logger.LogError(context.Background(), common.LogText("token key alert queue flush failed: %s", err.Error()))
	}

	candidateIds := make([]int, 0)
	for tokenId, agg := range byToken {
		histDays := len(agg.days)
		if histDays < setting.MinDays {
			continue
		}
		baselineQuota := float64(agg.histTotal) / float64(histDays)
		if baselineQuota <= 0 || float64(agg.today) <= baselineQuota*setting.SpendMultiplier {
			continue
		}
		candidateIds = append(candidateIds, tokenId)
	}
	tokens, err := loadTokensByIds(candidateIds)
	if err != nil {
		return err
	}
	states, err := model.ListTokenAlertStates(candidateIds)
	if err != nil {
		return err
	}

	alertIds := make([]int, 0, len(candidateIds))
	for _, tokenId := range candidateIds {
		token := tokens[tokenId]
		if token == nil || len(token.GetIpLimits()) > 0 {
			continue
		}
		state, ok := states[tokenId]
		if ok && state.LearnUntil > nowUnix {
			continue
		}
		alertIds = append(alertIds, tokenId)
	}
	ipRows, err := model.ListTokenIpStatsByTokenIds(alertIds)
	if err != nil {
		return err
	}
	ipsByToken := map[int][]model.TokenIpStat{}
	for _, row := range ipRows {
		ipsByToken[row.TokenId] = append(ipsByToken[row.TokenId], row)
	}

	todayStartUnix := todayStart.Unix()
	pendingByUser := map[int][]pendingKeyAlert{}
	for _, tokenId := range alertIds {
		agg := byToken[tokenId]
		token := tokens[tokenId]
		histDays := len(agg.days)
		baselineQuota := float64(agg.histTotal) / float64(histDays)
		newCountries, newIPs := newCountriesFromStats(ipsByToken[tokenId], todayStartUnix)
		if len(newCountries) == 0 {
			continue
		}
		claimed, err := model.ClaimTokenAlertSlot(tokenId, nowUnix, 24*60*60)
		if err != nil || !claimed {
			continue
		}
		pendingByUser[token.UserId] = append(pendingByUser[token.UserId], pendingKeyAlert{
			token:         token,
			countries:     newCountries,
			ips:           newIPs,
			todayQuota:    agg.today,
			baselineQuota: baselineQuota,
			claimedAt:     nowUnix,
		})
	}

	for userId, alerts := range pendingByUser {
		deliverUserKeyAlerts(userId, alerts, nowUnix)
	}
	return nil
}

func deliverUserKeyAlerts(userId int, alerts []pendingKeyAlert, now int64) {
	mail, err := model.GetUserKeyAlertMail(userId)
	if err != nil {
		releasePendingKeyAlerts(alerts)
		logTokenKeyAlertFailure(userId, err)
		return
	}
	queued := decodeQueuedKeyAlerts(mail)
	queued = appendQueuedKeyAlerts(queued, alerts)
	lastSent := int64(0)
	if mail != nil {
		lastSent = mail.LastSentAt
	}
	if lastSent > 0 && now-lastSent < tokenKeyAlertMailWindow {
		if err := saveQueuedKeyAlerts(userId, lastSent, queued); err != nil {
			releaseQueuedKeyAlerts(queued)
			logTokenKeyAlertFailure(userId, err)
		}
		return
	}
	sendQueuedKeyAlerts(userId, queued, now)
}

func flushDueUserKeyAlertMails(now int64) error {
	rows, err := model.ListDueUserKeyAlertMails(now, tokenKeyAlertMailWindow)
	if err != nil {
		return err
	}
	for _, row := range rows {
		queued := decodeQueuedKeyAlerts(&row)
		if len(queued) == 0 {
			continue
		}
		sendQueuedKeyAlerts(row.UserId, queued, now)
	}
	return nil
}

func sendQueuedKeyAlerts(userId int, queued []queuedKeyAlert, now int64) {
	alerts, err := pendingAlertsFromQueue(queued)
	if err != nil {
		releaseQueuedKeyAlerts(queued)
		logTokenKeyAlertFailure(userId, err)
		return
	}
	if len(alerts) == 0 {
		_ = saveQueuedKeyAlerts(userId, now, nil)
		return
	}
	if err := sendUserKeyAlertEmail(userId, alerts); err != nil {
		releaseQueuedKeyAlerts(queued)
		_ = saveQueuedKeyAlerts(userId, lastSentOrZero(userId), nil)
		logTokenKeyAlertFailure(userId, err)
		return
	}
	tokenKeyAlertFailMu.Lock()
	delete(tokenKeyAlertFailCount, userId)
	tokenKeyAlertFailMu.Unlock()
	if err := saveQueuedKeyAlerts(userId, now, nil); err != nil {
		logger.LogError(context.Background(), common.LogText("token key alert mail state save failed for user %d: %s", userId, err.Error()))
	}
}

func lastSentOrZero(userId int) int64 {
	mail, err := model.GetUserKeyAlertMail(userId)
	if err != nil || mail == nil {
		return 0
	}
	return mail.LastSentAt
}

func decodeQueuedKeyAlerts(mail *model.UserKeyAlertMail) []queuedKeyAlert {
	if mail == nil || strings.TrimSpace(mail.Pending) == "" {
		return nil
	}
	var queued []queuedKeyAlert
	if err := common.UnmarshalJsonStr(mail.Pending, &queued); err != nil {
		return nil
	}
	return queued
}

func appendQueuedKeyAlerts(queued []queuedKeyAlert, alerts []pendingKeyAlert) []queuedKeyAlert {
	seen := map[int]struct{}{}
	for _, item := range queued {
		seen[item.TokenId] = struct{}{}
	}
	for _, alert := range alerts {
		if alert.token == nil {
			continue
		}
		if _, ok := seen[alert.token.Id]; ok {
			continue
		}
		seen[alert.token.Id] = struct{}{}
		queued = append(queued, queuedKeyAlert{
			TokenId:       alert.token.Id,
			Countries:     alert.countries,
			IPs:           alert.ips,
			TodayQuota:    alert.todayQuota,
			BaselineQuota: alert.baselineQuota,
			ClaimedAt:     alert.claimedAt,
		})
	}
	return queued
}

func saveQueuedKeyAlerts(userId int, lastSentAt int64, queued []queuedKeyAlert) error {
	pending := ""
	if len(queued) > 0 {
		encoded, err := common.Marshal(queued)
		if err != nil {
			return err
		}
		pending = string(encoded)
	}
	return model.SaveUserKeyAlertMail(model.UserKeyAlertMail{
		UserId:     userId,
		LastSentAt: lastSentAt,
		Pending:    pending,
	})
}

func pendingAlertsFromQueue(queued []queuedKeyAlert) ([]pendingKeyAlert, error) {
	ids := make([]int, 0, len(queued))
	for _, item := range queued {
		ids = append(ids, item.TokenId)
	}
	tokens, err := loadTokensByIds(ids)
	if err != nil {
		return nil, err
	}
	alerts := make([]pendingKeyAlert, 0, len(queued))
	for _, item := range queued {
		token := tokens[item.TokenId]
		if token == nil {
			continue
		}
		alerts = append(alerts, pendingKeyAlert{
			token:         token,
			countries:     item.Countries,
			ips:           item.IPs,
			todayQuota:    item.TodayQuota,
			baselineQuota: item.BaselineQuota,
			claimedAt:     item.ClaimedAt,
		})
	}
	return alerts, nil
}

func releasePendingKeyAlerts(alerts []pendingKeyAlert) {
	for _, alert := range alerts {
		if alert.token == nil {
			continue
		}
		_ = model.ReleaseTokenAlertSlot(alert.token.Id, alert.claimedAt)
	}
}

func releaseQueuedKeyAlerts(queued []queuedKeyAlert) {
	for _, item := range queued {
		_ = model.ReleaseTokenAlertSlot(item.TokenId, item.ClaimedAt)
	}
}

func logTokenKeyAlertFailure(userId int, err error) {
	tokenKeyAlertFailMu.Lock()
	tokenKeyAlertFailCount[userId]++
	count := tokenKeyAlertFailCount[userId]
	tokenKeyAlertFailMu.Unlock()
	logger.LogError(context.Background(), common.LogText("token key alert email failed for user %d (%d consecutive): %s", userId, count, err.Error()))
}

func loadTokensByIds(ids []int) (map[int]*model.Token, error) {
	result := map[int]*model.Token{}
	if len(ids) == 0 {
		return result, nil
	}
	var tokens []model.Token
	if err := model.DB.Where("id IN ?", ids).Find(&tokens).Error; err != nil {
		return nil, err
	}
	for i := range tokens {
		token := tokens[i]
		result[token.Id] = &token
	}
	return result, nil
}

func newCountriesFromStats(rows []model.TokenIpStat, todayStart int64) ([]string, []string) {
	before := map[string]struct{}{}
	today := map[string][]string{}
	for _, row := range rows {
		country := strings.ToUpper(strings.TrimSpace(row.Country))
		if country == "" {
			continue
		}
		if row.FirstSeen < todayStart {
			before[country] = struct{}{}
		}
		if row.LastSeen >= todayStart {
			today[country] = append(today[country], row.Ip)
		}
	}
	var countries []string
	var ips []string
	seenIP := map[string]struct{}{}
	for country, countryIPs := range today {
		if _, ok := before[country]; ok {
			continue
		}
		countries = append(countries, country)
		for _, ip := range countryIPs {
			if _, ok := seenIP[ip]; ok {
				continue
			}
			seenIP[ip] = struct{}{}
			ips = append(ips, ip)
		}
	}
	return countries, ips
}

func MaskAlertKeyName(name string) string {
	trimmed := strings.TrimSpace(name)
	if utf8.RuneCountInString(trimmed) <= 2 {
		return "***"
	}
	runes := []rune(trimmed)
	return string(runes[0]) + "***" + string(runes[len(runes)-1])
}

func sendUserKeyAlertEmail(userId int, alerts []pendingKeyAlert) error {
	if len(alerts) == 0 {
		return nil
	}
	user, err := model.GetUserById(userId, false)
	if err != nil || user == nil || strings.TrimSpace(user.Email) == "" {
		return err
	}
	lang := user.GetSetting().Language
	common.OptionMapRWMutex.RLock()
	serverAddress := strings.TrimRight(common.OptionMap["ServerAddress"], "/")
	common.OptionMapRWMutex.RUnlock()
	link := serverAddress + "/keys"
	subject := i18n.Translate(lang, i18n.MsgTokenKeyAlertSubject, map[string]any{
		"SystemName": common.SystemName,
	})
	var body string
	if len(alerts) == 1 {
		alert := alerts[0]
		body = i18n.Translate(lang, i18n.MsgTokenKeyAlertBody, map[string]any{
			"KeyName":    html.EscapeString(MaskAlertKeyName(alert.token.Name)),
			"Countries":  html.EscapeString(strings.Join(alert.countries, ", ")),
			"IPs":        html.EscapeString(strings.Join(alert.ips, ", ")),
			"TodaySpend": fmt.Sprintf("%.2f", float64(alert.todayQuota)/common.QuotaPerUnit),
			"Baseline":   fmt.Sprintf("%.2f", alert.baselineQuota/common.QuotaPerUnit),
			"Link":       html.EscapeString(link),
			"SystemName": html.EscapeString(common.SystemName),
		})
	} else {
		var lines []string
		for _, alert := range alerts {
			lines = append(lines, fmt.Sprintf("%s: %s / %s / $%.2f vs $%.2f",
				html.EscapeString(MaskAlertKeyName(alert.token.Name)),
				html.EscapeString(strings.Join(alert.countries, ", ")),
				html.EscapeString(strings.Join(alert.ips, ", ")),
				float64(alert.todayQuota)/common.QuotaPerUnit,
				alert.baselineQuota/common.QuotaPerUnit,
			))
		}
		body = i18n.Translate(lang, i18n.MsgTokenKeyAlertMultiBody, map[string]any{
			"Keys":       strings.Join(lines, "<br/>"),
			"Link":       html.EscapeString(link),
			"SystemName": html.EscapeString(common.SystemName),
		})
	}
	return common.SendEmail(subject, user.Email, body)
}

func ShouldSendTokenKeyAlert(histDays int, minDays int, todaySpend, baseline, multiplier float64, newCountry bool, allowIps bool, lastAlertAt, now int64) bool {
	if allowIps || !newCountry {
		return false
	}
	if histDays < minDays {
		return false
	}
	if baseline <= 0 || todaySpend <= baseline*multiplier {
		return false
	}
	if lastAlertAt > 0 && now-lastAlertAt < 24*60*60 {
		return false
	}
	return true
}
