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
			"country":   stat.Country,
			"asn":       stat.Asn,
			"as_org":    stat.AsOrg,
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

func ListTokenIpStatsForTokens(tokenIds []int) ([]TokenIpStat, error) {
	if len(tokenIds) == 0 {
		return nil, nil
	}
	var rows []TokenIpStat
	err := DB.Where("token_id IN ?", tokenIds).
		Order("token_id asc, last_seen desc").
		Find(&rows).Error
	return rows, err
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

func SaveTokenAlertState(tokenId int, lastAlertAt int64) error {
	state := TokenAlertState{TokenId: tokenId, LastAlertAt: lastAlertAt}
	return DB.Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "token_id"}},
		DoUpdates: clause.AssignmentColumns([]string{"last_alert_at"}),
	}).Create(&state).Error
}
