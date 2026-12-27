package model

import (
	"os"
	"strings"
	"testing"

	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/driver/mysql"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

func setupCapabilityTestDB(t *testing.T, dialector gorm.Dialector) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(dialector, &gorm.Config{})
	require.NoError(t, err)
	previousDB, previousLogDB := DB, LOG_DB
	DB, LOG_DB = db, db
	t.Cleanup(func() {
		DB, LOG_DB = previousDB, previousLogDB
		sqlDB, dbErr := db.DB()
		if dbErr == nil {
			_ = sqlDB.Close()
		}
	})
	require.NoError(t, db.AutoMigrate(&Capability{}))
	require.NoError(t, db.AutoMigrate(&Capability{}))
	return db
}

func TestCapabilitySeedLocaleAndConsumeStats(t *testing.T) {
	db := setupCapabilityTestDB(t, sqlite.Open(":memory:"))
	require.NoError(t, SeedCapabilitiesIfEmpty())
	require.NoError(t, SeedCapabilitiesIfEmpty())

	var count int64
	require.NoError(t, db.Model(&Capability{}).Count(&count).Error)
	assert.EqualValues(t, 10, count)

	item, err := GetEnabledCapabilityByPublicID("audio-asr")
	require.NoError(t, err)
	require.NotNil(t, item)
	assert.Equal(t, "音訊轉寫", CapabilityLocaleText(item.NameI18n, "zh-CN"))
	assert.Equal(t, "音訊轉寫", CapabilityLocaleText(item.NameI18n, "zh-TW"))
	assert.Equal(t, "Audio transcription", CapabilityLocaleText(item.NameI18n, "en"))
	assert.Equal(t, "音频转写", CapabilityLocaleText(`{"zh-CN":"音频转写","en":"Audio transcription"}`, "zh-CN"))
	assert.NotContains(t, item.PublicID, "xj/")
	assert.True(t, strings.HasPrefix(item.UpstreamModel, "xj/"))

	require.NoError(t, db.AutoMigrate(&Log{}))
	require.NoError(t, db.Create(&Log{Type: LogTypeTopup, Quota: 500}).Error)
	require.NoError(t, db.Create(&Log{Type: LogTypeConsume, Quota: 20}).Error)
	stat, err := SumUsedQuota(LogTypeConsume, 0, 0, "", "", "", 0, "")
	require.NoError(t, err)
	assert.Equal(t, 20, stat.Quota)
}

func TestCapabilitySchemaOnSupportedDatabases(t *testing.T) {
	cases := []struct {
		name      string
		dialector gorm.Dialector
	}{
		{name: "sqlite", dialector: sqlite.Open(":memory:")},
	}
	if dsn := strings.TrimSpace(os.Getenv("TEST_MYSQL_DSN")); dsn != "" {
		cases = append(cases, struct {
			name      string
			dialector gorm.Dialector
		}{name: "mysql", dialector: mysql.Open(dsn)})
	}
	if dsn := strings.TrimSpace(os.Getenv("TEST_POSTGRES_DSN")); dsn != "" {
		cases = append(cases, struct {
			name      string
			dialector gorm.Dialector
		}{name: "postgres", dialector: postgres.Open(dsn)})
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			db := setupCapabilityTestDB(t, tc.dialector)
			require.NoError(t, db.Where("1 = 1").Delete(&Capability{}).Error)
			require.NoError(t, SeedCapabilitiesIfEmpty())
			require.NoError(t, db.AutoMigrate(&Capability{}))
			require.NoError(t, SeedCapabilitiesIfEmpty())
			var count int64
			require.NoError(t, db.Model(&Capability{}).Count(&count).Error)
			assert.EqualValues(t, 10, count)
			var item Capability
			require.NoError(t, db.Where("public_id = ?", "moderation-multimodal").First(&item).Error)
			assert.Equal(t, "xj/moderation", item.UpstreamModel)
			assert.True(t, item.Enabled)
			item.IsFree = true
			item.PricingTiers = `{"720p":0.04}`
			item.SkuMatchKey = "resolution"
			item.SkuPrices = `[{"value":"720p","price_per_unit":0.04,"is_default":true}]`
			require.NoError(t, item.Update())
			require.NoError(t, db.AutoMigrate(&Capability{}))
			var upgraded Capability
			require.NoError(t, db.Where("public_id = ?", "moderation-multimodal").First(&upgraded).Error)
			assert.True(t, upgraded.IsFree)
			assert.Equal(t, `{"720p":0.04}`, upgraded.PricingTiers)
			assert.Equal(t, "resolution", upgraded.SkuMatchKey)
			assert.Contains(t, upgraded.SkuPrices, `"720p"`)
		})
	}
}
