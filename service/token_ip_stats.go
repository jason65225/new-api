package service

import (
	"context"
	"strconv"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/model"
)

const tokenIPBufferLimit = 2048

type tokenIPHit struct {
	TokenId int
	Ip      string
	Count   int64
	SeenAt  int64
}

var (
	tokenIPMu     sync.Mutex
	tokenIPBuffer = map[string]*tokenIPHit{}
	tokenIPOnce   sync.Once
)

func RecordTokenClientIP(tokenId int, ip string) {
	if tokenId <= 0 || ip == "" {
		return
	}
	tokenIPOnce.Do(startTokenIPFlusher)
	now := common.GetTimestamp()
	key := tokenIPKey(tokenId, ip)
	tokenIPMu.Lock()
	hit, ok := tokenIPBuffer[key]
	if !ok {
		tokenIPBuffer[key] = &tokenIPHit{TokenId: tokenId, Ip: ip, Count: 1, SeenAt: now}
	} else {
		hit.Count++
		hit.SeenAt = now
	}
	shouldFlush := len(tokenIPBuffer) >= tokenIPBufferLimit
	tokenIPMu.Unlock()
	if shouldFlush {
		FlushTokenIPStats()
	}
}

func tokenIPKey(tokenId int, ip string) string {
	return strconv.Itoa(tokenId) + "|" + ip
}

func startTokenIPFlusher() {
	go func() {
		ticker := time.NewTicker(5 * time.Second)
		defer ticker.Stop()
		for range ticker.C {
			FlushTokenIPStats()
		}
	}()
}

func FlushTokenIPStats() {
	tokenIPMu.Lock()
	pending := tokenIPBuffer
	tokenIPBuffer = map[string]*tokenIPHit{}
	tokenIPMu.Unlock()
	now := common.GetTimestamp()
	for _, hit := range pending {
		geo := LookupGeoIP(hit.Ip)
		stat := model.TokenIpStat{
			TokenId:   hit.TokenId,
			Ip:        hit.Ip,
			Country:   geo.Country,
			Asn:       geo.Asn,
			AsOrg:     geo.AsOrg,
			FirstSeen: hit.SeenAt,
			LastSeen:  hit.SeenAt,
			Count:     hit.Count,
		}
		if err := persistTokenIPStat(stat); err != nil {
			logger.LogError(context.Background(), common.LogText("failed to persist token ip stats after retry: %s", err.Error()))
			continue
		}
		maybeStartTokenLearnPeriod(hit.TokenId, now)
	}
}

func persistTokenIPStat(stat model.TokenIpStat) error {
	if err := model.UpsertTokenIpStat(stat); err != nil {
		logger.LogError(context.Background(), common.LogText("failed to persist token ip stats, retrying: %s", err.Error()))
		return model.UpsertTokenIpStat(stat)
	}
	return nil
}

func maybeStartTokenLearnPeriod(tokenId int, now int64) {
	token, err := model.GetTokenById(tokenId)
	if err != nil || token == nil {
		return
	}
	if token.CreatedTime > 0 && now-token.CreatedTime < 3*24*60*60 {
		return
	}
	count, err := model.CountTokenIpStats(tokenId)
	if err != nil || count == 0 {
		return
	}
	_ = model.EnsureTokenLearnUntil(tokenId, now+3*24*60*60)
}
