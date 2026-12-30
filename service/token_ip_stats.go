package service

import (
	"context"
	"strconv"
	"sync"
	"sync/atomic"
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
	tokenIPMu       sync.Mutex
	tokenIPBuffer   = map[string]*tokenIPHit{}
	tokenIPOnce     sync.Once
	tokenIPFlushing atomic.Bool
	tokenIPDropLog  atomic.Int64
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
	if !ok && len(tokenIPBuffer) >= tokenIPBufferLimit {
		tokenIPMu.Unlock()
		requestTokenIPFlush()
		logDroppedTokenIP()
		return
	}
	if !ok {
		tokenIPBuffer[key] = &tokenIPHit{TokenId: tokenId, Ip: ip, Count: 1, SeenAt: now}
	} else {
		hit.Count++
		hit.SeenAt = now
	}
	shouldFlush := len(tokenIPBuffer) >= tokenIPBufferLimit
	tokenIPMu.Unlock()
	if shouldFlush {
		requestTokenIPFlush()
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

func requestTokenIPFlush() {
	if !tokenIPFlushing.CompareAndSwap(false, true) {
		return
	}
	go func() {
		defer tokenIPFlushing.Store(false)
		FlushTokenIPStats()
	}()
}

func logDroppedTokenIP() {
	now := common.GetTimestamp()
	previous := tokenIPDropLog.Load()
	if now-previous < 10 {
		return
	}
	if !tokenIPDropLog.CompareAndSwap(previous, now) {
		return
	}
	logger.LogError(context.Background(), common.LogText("token ip buffer is full, dropping new source ip records"))
}

func FlushTokenIPStats() {
	tokenIPMu.Lock()
	pending := tokenIPBuffer
	tokenIPBuffer = map[string]*tokenIPHit{}
	tokenIPMu.Unlock()
	if len(pending) == 0 {
		return
	}

	tokenIds := make([]int, 0)
	seenToken := map[int]struct{}{}
	for _, hit := range pending {
		if _, ok := seenToken[hit.TokenId]; ok {
			continue
		}
		seenToken[hit.TokenId] = struct{}{}
		tokenIds = append(tokenIds, hit.TokenId)
	}
	tokens, err := loadTokensByIds(tokenIds)
	if err != nil {
		logger.LogError(context.Background(), common.LogText("failed to load tokens before ip flush: %s", err.Error()))
		return
	}

	stats := make([]model.TokenIpStat, 0, len(pending))
	liveTokenIds := make([]int, 0)
	seenLive := map[int]struct{}{}
	for _, hit := range pending {
		if tokens[hit.TokenId] == nil {
			continue
		}
		geo := LookupGeoIP(hit.Ip)
		stats = append(stats, model.TokenIpStat{
			TokenId:   hit.TokenId,
			Ip:        hit.Ip,
			Country:   geo.Country,
			Asn:       geo.Asn,
			AsOrg:     geo.AsOrg,
			FirstSeen: hit.SeenAt,
			LastSeen:  hit.SeenAt,
			Count:     hit.Count,
		})
		if _, ok := seenLive[hit.TokenId]; ok {
			continue
		}
		seenLive[hit.TokenId] = struct{}{}
		liveTokenIds = append(liveTokenIds, hit.TokenId)
	}
	if err := persistTokenIPStats(stats); err != nil {
		logger.LogError(context.Background(), common.LogText("failed to persist token ip stats after retry: %s", err.Error()))
		return
	}
	states, err := model.ListTokenAlertStates(liveTokenIds)
	if err != nil {
		logger.LogError(context.Background(), common.LogText("failed to load token alert states: %s", err.Error()))
		return
	}
	startedAt := model.KeyGuardStartedAt()
	now := common.GetTimestamp()
	for _, tokenId := range liveTokenIds {
		if _, ok := states[tokenId]; ok {
			continue
		}
		token := tokens[tokenId]
		learnUntil := int64(0)
		if startedAt > 0 && token.CreatedTime < startedAt {
			learnUntil = now + 3*24*60*60
		}
		_ = model.EnsureTokenLearnUntil(tokenId, learnUntil)
	}
}

func persistTokenIPStats(stats []model.TokenIpStat) error {
	if err := model.UpsertTokenIpStats(stats); err != nil {
		logger.LogError(context.Background(), common.LogText("failed to persist token ip stats, retrying: %s", err.Error()))
		return model.UpsertTokenIpStats(stats)
	}
	return nil
}
