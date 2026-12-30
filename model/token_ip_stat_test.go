package model

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/driver/mysql"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

func TestTokenIpStatMigrateAndUpsert(t *testing.T) {
	cases := []struct {
		name      string
		dialector gorm.Dialector
	}{
		{name: "sqlite", dialector: sqlite.Open(filepath.Join(t.TempDir(), "token-ip.db"))},
	}
	if dsn := os.Getenv("TEST_MYSQL_DSN"); dsn != "" {
		cases = append(cases, struct {
			name      string
			dialector gorm.Dialector
		}{name: "mysql", dialector: mysql.Open(dsn)})
	}
	if dsn := os.Getenv("TEST_POSTGRES_DSN"); dsn != "" {
		cases = append(cases, struct {
			name      string
			dialector gorm.Dialector
		}{name: "postgres", dialector: postgres.Open(dsn)})
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			db, err := gorm.Open(tc.dialector, &gorm.Config{})
			require.NoError(t, err)
			previous := DB
			DB = db
			t.Cleanup(func() {
				DB = previous
				sqlDB, dbErr := db.DB()
				if dbErr == nil {
					_ = sqlDB.Close()
				}
			})

			require.NoError(t, db.Migrator().DropTable(&TokenIpStat{}, &TokenAlertState{}, &UserKeyAlertMail{}, &Option{}))
			require.NoError(t, db.AutoMigrate(&TokenIpStat{}, &TokenAlertState{}, &UserKeyAlertMail{}, &Option{}))
			require.NoError(t, db.AutoMigrate(&TokenIpStat{}, &TokenAlertState{}, &UserKeyAlertMail{}, &Option{}))
			require.NoError(t, EnsureKeyGuardStartedAt(1000))
			require.NoError(t, EnsureKeyGuardStartedAt(2000))
			assert.Equal(t, int64(1000), KeyGuardStartedAt())

			require.NoError(t, UpsertTokenIpStats([]TokenIpStat{
				{TokenId: 7, Ip: "203.0.113.10", Country: "US", Asn: 64500, AsOrg: "Example", FirstSeen: 100, LastSeen: 100, Count: 2},
				{TokenId: 7, Ip: "198.51.100.8", Country: "JP", Asn: 64501, AsOrg: "Example JP", FirstSeen: 100, LastSeen: 100, Count: 1},
			}))
			require.NoError(t, UpsertTokenIpStat(TokenIpStat{
				TokenId: 7, Ip: "203.0.113.10", Country: "US", Asn: 64500, AsOrg: "Example",
				FirstSeen: 200, LastSeen: 200, Count: 3,
			}))

			rows, err := ListTokenIpStats(7, 20)
			require.NoError(t, err)
			require.Len(t, rows, 2)
			assert.Equal(t, int64(5), rows[0].Count)
			assert.Equal(t, int64(100), rows[0].FirstSeen)
			assert.Equal(t, int64(200), rows[0].LastSeen)

			require.NoError(t, UpsertTokenIpStat(TokenIpStat{
				TokenId: 7, Ip: "203.0.113.10", Country: "", Asn: 0, AsOrg: "",
				FirstSeen: 100, LastSeen: 250, Count: 1,
			}))
			rows, err = ListTokenIpStats(7, 20)
			require.NoError(t, err)
			require.Len(t, rows, 2)
			assert.Equal(t, "US", rows[0].Country)
			assert.Equal(t, 64500, rows[0].Asn)

			claimed, err := ClaimTokenAlertSlot(7, 300, 24*60*60)
			require.NoError(t, err)
			assert.True(t, claimed)
			claimed, err = ClaimTokenAlertSlot(7, 400, 24*60*60)
			require.NoError(t, err)
			assert.False(t, claimed)
		})
	}
}
