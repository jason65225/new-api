package model

import (
	"errors"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type TokenIpStat struct {
	Id        int    `json:"id"`
	TokenId   int    `json:"token_id" gorm:"uniqueIndex:idx_token_ip_stats_token_ip;index"`
	Ip        string `json:"ip" gorm:"type:varchar(64);uniqueIndex:idx_token_ip_stats_token_ip"`
	Country   string `json:"country" gorm:"type:varchar(8);index"`
	Asn       int    `json:"asn"`
	AsOrg     string `json:"as_org" gorm:"type:varchar(255)"`
	FirstSeen int64  `json:"first_seen" gorm:"bigint"`
	LastSeen  int64  `json:"last_seen" gorm:"bigint;index"`
	Count     int64  `json:"count"`
}

func (TokenIpStat) TableName() string {
	return "token_ip_stats"
}

type TokenAlertState struct {
	TokenId     int   `json:"token_id" gorm:"primaryKey"`
	LastAlertAt int64 `json:"last_alert_at" gorm:"bigint"`
	LearnUntil  int64 `json:"learn_until" gorm:"bigint"`
}

func (TokenAlertState) TableName() string {
	return "token_alert_states"
}

func UpsertTokenIpStat(stat TokenIpStat) error {
	if stat.TokenId <= 0 || stat.Ip == "" {
		return nil
	}
	return DB.Clauses(clause.OnConflict{
		Columns: []clause.Column{{Name: "token_id"}, {Name: "ip"}},
		DoUpdates: clause.Assignments(map[string]any{
			"country":   gorm.Expr("CASE WHEN ? = '' THEN token_ip_stats.country ELSE ? END", stat.Country, stat.Country),
			"asn":       gorm.Expr("CASE WHEN ? = 0 THEN token_ip_stats.asn ELSE ? END", stat.Asn, stat.Asn),
			"as_org":    gorm.Expr("CASE WHEN ? = '' THEN token_ip_stats.as_org ELSE ? END", stat.AsOrg, stat.AsOrg),
			"last_seen": stat.LastSeen,
			"count":     gorm.Expr("token_ip_stats.count + ?", stat.Count),
		}),
	}).Create(&stat).Error
}

func ListTokenIpStats(tokenId int, limit int) ([]TokenIpStat, error) {
	if limit <= 0 {
		limit = 20
	}
	var rows []TokenIpStat
	err := DB.Where("token_id = ?", tokenId).
		Order("last_seen desc").
		Limit(limit).
		Find(&rows).Error
	return rows, err
}

func ListTokenIpStatsForUser(userId int, tokenId int, startIdx int, limit int) ([]TokenIpStat, int64, error) {
	if limit <= 0 {
		limit = 20
	}
	query := DB.Model(&TokenIpStat{}).
		Joins("JOIN tokens ON tokens.id = token_ip_stats.token_id").
		Where("tokens.user_id = ?", userId)
	if tokenId > 0 {
		query = query.Where("token_ip_stats.token_id = ?", tokenId)
	}
	var total int64
	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	var rows []TokenIpStat
	err := query.Order("token_ip_stats.last_seen desc").
		Offset(startIdx).
		Limit(limit).
		Find(&rows).Error
	return rows, total, err
}

func ListTokenIpStatsByTokenIds(tokenIds []int) ([]TokenIpStat, error) {
	if len(tokenIds) == 0 {
		return nil, nil
	}
	var rows []TokenIpStat
	err := DB.Where("token_id IN ?", tokenIds).Find(&rows).Error
	return rows, err
}

func DeleteTokenIpStatsByTokenIds(tokenIds []int) error {
	return deleteTokenIpStatsWithTx(DB, tokenIds)
}

func deleteTokenIpStatsWithTx(tx *gorm.DB, tokenIds []int) error {
	if len(tokenIds) == 0 {
		return nil
	}
	migrator := tx.Migrator()
	if migrator.HasTable(&TokenIpStat{}) {
		if err := tx.Where("token_id IN ?", tokenIds).Delete(&TokenIpStat{}).Error; err != nil {
			return err
		}
	}
	if migrator.HasTable(&TokenAlertState{}) {
		if err := tx.Where("token_id IN ?", tokenIds).Delete(&TokenAlertState{}).Error; err != nil {
			return err
		}
	}
	return nil
}

func DeleteTokenIpStatsByUserId(userId int) error {
	return deleteUserTokenIpStatsWithTx(DB, userId)
}

func DeleteExpiredTokenIpStats(before int64) error {
	return DB.Where("last_seen < ?", before).Delete(&TokenIpStat{}).Error
}

func CountTokenIpStats(tokenId int) (int64, error) {
	var count int64
	err := DB.Model(&TokenIpStat{}).Where("token_id = ?", tokenId).Count(&count).Error
	return count, err
}

func GetTokenAlertState(tokenId int) (*TokenAlertState, error) {
	var state TokenAlertState
	err := DB.Where("token_id = ?", tokenId).First(&state).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &state, nil
}

func SaveTokenAlertState(state TokenAlertState) error {
	return DB.Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "token_id"}},
		DoUpdates: clause.AssignmentColumns([]string{"last_alert_at", "learn_until"}),
	}).Create(&state).Error
}

func ClaimTokenAlertSlot(tokenId int, now int64, cooldownSeconds int64) (bool, error) {
	state, err := GetTokenAlertState(tokenId)
	if err != nil {
		return false, err
	}
	if state == nil {
		created := TokenAlertState{TokenId: tokenId, LastAlertAt: now}
		if err := DB.Create(&created).Error; err != nil {
			existing, getErr := GetTokenAlertState(tokenId)
			if getErr != nil {
				return false, getErr
			}
			if existing == nil {
				return false, err
			}
			state = existing
		} else {
			return true, nil
		}
	}
	result := DB.Model(&TokenAlertState{}).
		Where("token_id = ? AND last_alert_at <= ?", tokenId, now-cooldownSeconds).
		Update("last_alert_at", now)
	if result.Error != nil {
		return false, result.Error
	}
	return result.RowsAffected == 1, nil
}

func EnsureTokenLearnUntil(tokenId int, learnUntil int64) error {
	state, err := GetTokenAlertState(tokenId)
	if err != nil {
		return err
	}
	if state == nil {
		return DB.Create(&TokenAlertState{TokenId: tokenId, LearnUntil: learnUntil}).Error
	}
	if state.LearnUntil > 0 {
		return nil
	}
	return DB.Model(&TokenAlertState{}).Where("token_id = ?", tokenId).Update("learn_until", learnUntil).Error
}
