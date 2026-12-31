package model

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
	"gorm.io/gorm"
)

// Deducts at most the remaining live balance and returns the amount deducted.
const cappedWalletSettlementScript = `
if tonumber(redis.call('HGET', KEYS[1], 'Id') or '0') ~= tonumber(ARGV[2])
  or tonumber(redis.call('HGET', KEYS[1], 'CacheSchema') or '0') ~= tonumber(ARGV[3])
  or redis.call('HEXISTS', KEYS[1], 'Quota') == 0 then
  return {-1, ''}
end
local quota = tonumber(redis.call('HGET', KEYS[1], 'Quota'))
local charge = tonumber(ARGV[1])
if quota == nil or quota <= 0 then
  charge = 0
elseif quota < charge then
  charge = quota
end
` + claimWalletCounter + `
if charge > 0 then
  redis.call('HINCRBY', KEYS[1], 'Quota', -charge)
end
return {charge, redis.call('HGET', KEYS[1], 'QuotaGeneration')}`

var cappedBatchSettlementMu sync.Mutex

func cappedAdditionalCharge(delta, balance int64) int64 {
	if delta <= 0 || balance <= 0 {
		return 0
	}
	return min(delta, balance)
}

// cacheChargeCapped returns -1 when the live Redis counter is unavailable.
func cacheChargeCapped(userID int, delta int, hydrate bool) (int, string, error) {
	batch := "0"
	if common.BatchUpdateEnabled {
		batch = "1"
	}
	call := func() (int, string, error) {
		values, err := common.RDB.Eval(context.Background(), cappedWalletSettlementScript,
			[]string{getUserCacheKey(userID)}, delta, userID, userCacheSchemaVersion, common.GetUUID(), batch).Slice()
		if err != nil {
			return -1, "", err
		}
		if len(values) != 2 {
			return -1, "", errors.New("unexpected capped settlement result")
		}
		charge, ok := values[0].(int64)
		if !ok {
			return -1, "", errors.New("unexpected capped settlement amount")
		}
		generation, _ := values[1].(string)
		return int(charge), generation, nil
	}
	charge, generation, err := call()
	if hydrate && err == nil && charge < 0 {
		if _, hydrateErr := GetUserCache(userID); hydrateErr == nil {
			return call()
		}
	}
	return charge, generation, err
}

func restoreCappedCacheCharge(userID, charge int, generation string) {
	if charge <= 0 {
		return
	}
	if err := common.RDB.Eval(context.Background(), matchQuotaGeneration+userQuotaDeltaScript,
		[]string{getUserCacheKey(userID)}, charge, userID, userCacheSchemaVersion, generation).Err(); err != nil {
		common.SysError(common.LogText("failed to restore capped settlement for user %d: %s", userID, err))
	}
}

// SettleWalletQuotaCapped charges a positive settlement difference without
// taking the wallet below zero. It returns the amount actually charged.
func SettleWalletQuotaCapped(userID, delta int, token *SettlementToken) (int, error) {
	if delta <= 0 {
		return delta, SettleWalletQuota(userID, delta, token)
	}
	if userID <= 0 {
		return 0, errors.New("invalid wallet settlement")
	}
	if token != nil && (token.ID <= 0 || delta > common.MaxQuota) {
		return 0, errors.New("invalid token settlement")
	}

	record := func(charged int) {
		if charged > 0 {
			RecordWalletLedgerAfterChange(userID, -charged, WalletLedgerMeta{EventType: LedgerEventConsume})
		}
	}

	if common.BatchUpdateEnabled {
		cappedBatchSettlementMu.Lock()
		defer cappedBatchSettlementMu.Unlock()

		charged := -1
		cacheApplied := false
		if common.RedisEnabled {
			value, _, err := cacheChargeCapped(userID, delta, true)
			if err != nil {
				// The script may have run even if its reply was lost. Do not
				// charge the wallet a second time through the database.
				return 0, fmt.Errorf("capped wallet settlement cache error: %w", err)
			}
			if value >= 0 {
				charged = value
				cacheApplied = true
			}
		}
		if charged < 0 {
			balance, err := GetSettledUserQuota(userID)
			if err != nil {
				return 0, err
			}
			charged = int(cappedAdditionalCharge(int64(delta), int64(balance)))
		}
		if charged == 0 {
			return 0, nil
		}
		addNewRecord(BatchUpdateTypeUserQuota, userID, -charged)
		if !cacheApplied {
			if err := cacheDecrUserQuota(userID, int64(charged)); err != nil {
				common.SysError(common.LogText("failed to sync settlement for user %d: %s", userID, err))
			}
		}
		record(charged)
		if token != nil {
			addNewRecord(BatchUpdateTypeTokenQuota, token.ID, -charged)
			if common.RedisEnabled {
				if _, err := cacheApplyTokenQuotaDelta(token.ID, token.Key, -int64(charged)); err != nil {
					common.SysError(common.LogText("failed to sync settlement for token %d: %s", token.ID, err))
				}
			}
		}
		return charged, nil
	}

	if common.RedisEnabled {
		_, _ = GetUserCache(userID)
	}
	var charged int
	var userGeneration *string
	var tokenGeneration string
	cacheApplied := false
	for attempt := range 2 {
		tokenWriteFailed := false
		cacheApplied = false
		var generation string
		charged = 0
		userGeneration = nil
		tokenGeneration = ""
		err := settlementTransaction(func(tx *gorm.DB) error {
			var user User
			if err := lockForUpdate(tx).Select("id", "quota").Where("id = ?", userID).Take(&user).Error; err != nil {
				return err
			}
			charged = int(cappedAdditionalCharge(int64(delta), int64(user.Quota)))
			if charged == 0 {
				return nil
			}
			if common.RedisEnabled {
				value, gen, err := cacheChargeCapped(userID, charged, false)
				if err != nil {
					common.SysError(common.LogText("failed to charge cached settlement for user %d: %s", userID, err))
					return err
				}
				if value >= 0 {
					charged = value
					generation = gen
					cacheApplied = true
				}
			}
			if charged == 0 {
				return nil
			}
			if err := applyUserQuotaDelta(tx, userID, -charged); err != nil {
				return err
			}
			if token != nil {
				if err := applyTokenQuotaDelta(tx.Unscoped(), token.ID, -charged); err != nil {
					tokenWriteFailed = true
					return err
				}
			}
			var currentUserGeneration *string
			currentUserGeneration, tokenGeneration = settlementCacheGenerations(userID, token)
			if !cacheApplied {
				userGeneration = currentUserGeneration
			}
			return nil
		})
		if err == nil {
			record(charged)
			break
		}
		if errors.Is(err, ErrSettlementCommitUnknown) {
			return 0, err
		}
		if cacheApplied {
			restoreCappedCacheCharge(userID, charged, generation)
		}
		if tokenWriteFailed && attempt == 0 && !errors.Is(err, gorm.ErrRecordNotFound) {
			time.Sleep(50 * time.Millisecond)
			continue
		}
		return 0, err
	}
	if charged == 0 {
		return 0, nil
	}
	ctx := context.Background()
	if userGeneration != nil {
		if err := common.RDB.Eval(ctx, settleWalletCacheScript,
			[]string{getUserCacheKey(userID)}, -charged, userID, userCacheSchemaVersion, *userGeneration).Err(); err != nil {
			common.SysError(common.LogText("failed to sync settlement for user %d: %s", userID, err))
		}
	}
	if tokenGeneration != "" {
		if err := common.RDB.Eval(ctx, matchQuotaGeneration+tokenQuotaDeltaScript,
			[]string{getTokenCacheKey(token.Key)}, -charged, token.ID, common.GetTimestamp(), tokenGeneration).Err(); err != nil {
			common.SysError(common.LogText("failed to sync settlement for token %d: %s", token.ID, err))
		}
	}
	return charged, nil
}
