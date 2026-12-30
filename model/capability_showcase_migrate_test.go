package model

import (
	"os"
	"testing"

	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/require"
	"gorm.io/driver/mysql"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

func TestShowcaseSchemaMigratesOnSupportedDatabases(t *testing.T) {
	cases := []struct {
		name string
		open func() (*gorm.DB, error)
	}{
		{"sqlite", func() (*gorm.DB, error) {
			return gorm.Open(sqlite.Open("file:showcase-migrate?mode=memory&cache=shared"), &gorm.Config{})
		}},
	}
	if dsn := os.Getenv("TEST_MYSQL_DSN"); dsn != "" {
		cases = append(cases, struct {
			name string
			open func() (*gorm.DB, error)
		}{"mysql", func() (*gorm.DB, error) {
			return gorm.Open(mysql.Open(dsn), &gorm.Config{})
		}})
	}
	if dsn := os.Getenv("TEST_POSTGRES_DSN"); dsn != "" {
		cases = append(cases, struct {
			name string
			open func() (*gorm.DB, error)
		}{"postgres", func() (*gorm.DB, error) {
			return gorm.Open(postgres.Open(dsn), &gorm.Config{})
		}})
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			db, err := tc.open()
			require.NoError(t, err)
			require.NoError(t, db.AutoMigrate(&Capability{}, &CapabilityShowcaseSample{}, &MediaAsset{}))
			require.NoError(t, db.AutoMigrate(&Capability{}, &CapabilityShowcaseSample{}, &MediaAsset{}))
			require.True(t, db.Migrator().HasTable(&CapabilityShowcaseSample{}))
			require.True(t, db.Migrator().HasColumn(&Capability{}, "showcase_enabled"))
			require.True(t, db.Migrator().HasColumn(&Capability{}, "display_pattern"))
			require.True(t, db.Migrator().HasColumn(&MediaAsset{}, "width"))
			require.True(t, db.Migrator().HasColumn(&MediaAsset{}, "duration_ms"))
			require.True(t, db.Migrator().HasColumn(&CapabilityShowcaseSample{}, "rights_confirmed"))
		})
	}
}
