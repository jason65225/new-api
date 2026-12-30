package service

import (
	"context"
	"fmt"
	"html"
	"strings"
	"sync"
	"sync/atomic"
	"time"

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

type tokenDaySpend struct {
	TokenId   int
	CreatedAt int64
	Quota     int
}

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
	setting := operation_setting.GetKeyAlertSetting()
	if !setting.Enabled {
		return
	}
	if err := evaluateTokenKeyAlerts(now, setting); err != nil {
		logger.LogError(context.Background(), common.LogText("token key alert scan failed: %s", err.Error()))
	}
}

func evaluateTokenKeyAlerts(now time.Time, setting *operation_setting.KeyAlertSetting) error {
	todayStart := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC).Unix()
	windowStart := todayStart - int64(setting.BaselineDays)*24*60*60
	var rows []tokenDaySpend
	if err := model.LOG_DB.Model(&model.Log{}).
		Select("token_id, created_at, quota").
		Where("type = ? AND token_id > 0 AND created_at >= ? AND created_at < ?", model.LogTypeConsume, windowStart, todayStart+24*60*60).
		Find(&rows).Error; err != nil {
		return err
	}

	type spendAgg struct {
		days      map[int64]int
		today     int
		histTotal int
	}
	byToken := map[int]*spendAgg{}
	for _, row := range rows {
		agg := byToken[row.TokenId]
		if agg == nil {
			agg = &spendAgg{days: map[int64]int{}}
			byToken[row.TokenId] = agg
		}
		day := time.Unix(row.CreatedAt, 0).UTC()
		dayStart := time.Date(day.Year(), day.Month(), day.Day(), 0, 0, 0, 0, time.UTC).Unix()
		if dayStart >= todayStart {
			agg.today += row.Quota
			continue
		}
		agg.days[dayStart] += row.Quota
		agg.histTotal += row.Quota
	}

	nowUnix := now.Unix()
	for tokenId, agg := range byToken {
		if len(agg.days) < setting.MinDays {
			continue
		}
		token, err := model.GetTokenById(tokenId)
		if err != nil || token == nil {
			continue
		}
		if len(token.GetIpLimits()) > 0 {
			continue
		}
		baselineQuota := float64(agg.histTotal) / float64(setting.BaselineDays)
		if baselineQuota <= 0 {
			continue
		}
		if float64(agg.today) <= baselineQuota*setting.SpendMultiplier {
			continue
		}
		newCountries, newIPs, err := tokenNewCountriesToday(tokenId, todayStart)
		if err != nil || len(newCountries) == 0 {
			continue
		}
		state, err := model.GetTokenAlertState(tokenId)
		if err != nil {
			continue
		}
		if state != nil && nowUnix-state.LastAlertAt < 24*60*60 {
			continue
		}
		if err := sendTokenKeyAlertEmail(token, newCountries, newIPs, agg.today, baselineQuota); err != nil {
			logger.LogError(context.Background(), common.LogText("token key alert email failed for token %d: %s", tokenId, err.Error()))
			continue
		}
		_ = model.SaveTokenAlertState(tokenId, nowUnix)
	}
	return nil
}

func tokenNewCountriesToday(tokenId int, todayStart int64) ([]string, []string, error) {
	var rows []model.TokenIpStat
	if err := model.DB.Where("token_id = ?", tokenId).Find(&rows).Error; err != nil {
		return nil, nil, err
	}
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
	return countries, ips, nil
}

func sendTokenKeyAlertEmail(token *model.Token, countries, ips []string, todayQuota int, baselineQuota float64) error {
	user, err := model.GetUserById(token.UserId, false)
	if err != nil || user == nil || strings.TrimSpace(user.Email) == "" {
		return err
	}
	lang := user.GetSetting().Language
	todayUSD := float64(todayQuota) / common.QuotaPerUnit
	baselineUSD := baselineQuota / common.QuotaPerUnit
	common.OptionMapRWMutex.RLock()
	serverAddress := strings.TrimRight(common.OptionMap["ServerAddress"], "/")
	common.OptionMapRWMutex.RUnlock()
	link := serverAddress + "/keys"
	subject := i18n.Translate(lang, i18n.MsgTokenKeyAlertSubject, map[string]any{
		"SystemName": common.SystemName,
	})
	body := i18n.Translate(lang, i18n.MsgTokenKeyAlertBody, map[string]any{
		"KeyName":    html.EscapeString(token.Name),
		"Countries":  html.EscapeString(strings.Join(countries, ", ")),
		"IPs":        html.EscapeString(strings.Join(ips, ", ")),
		"TodaySpend": fmt.Sprintf("%.2f", todayUSD),
		"Baseline":   fmt.Sprintf("%.2f", baselineUSD),
		"Link":       html.EscapeString(link),
		"SystemName": html.EscapeString(common.SystemName),
	})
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
