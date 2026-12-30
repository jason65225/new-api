package model

import (
	"testing"

	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

func TestShowcasePublicDTOOmitsInternalRefs(t *testing.T) {
	sample := &CapabilityShowcaseSample{
		ID:               7,
		TitleI18n:        `{"en":"Portrait"}`,
		CaptionI18n:      `{"en":"Warm scene"}`,
		Inputs:           `[{"role":"before","type":"image","media_id":3}]`,
		Outputs:          `[{"role":"after","type":"image","media_id":4}]`,
		RequestParams:    `{"model":"image-watermark-remove"}`,
		ResponseSnapshot: `{"ok":true}`,
		ChargeUSD:        0.035,
		SourceLogRef:     "99",
		Status:           ShowcaseStatusPublished,
	}
	pub := ToPublicShowcaseSample(sample, "en")
	assert.Equal(t, "Portrait", pub.Title)
	assert.Equal(t, "/api/media/3", pub.Inputs[0].URL)
	assert.NotContains(t, pub.Title+pub.Caption, "xj/")
}

func TestHomeFeaturedHidesWhenFewerThanThreeRemain(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file:home-featured?mode=memory&cache=shared"), &gorm.Config{})
	require.NoError(t, err)
	previous := DB
	DB = db
	t.Cleanup(func() { DB = previous })
	require.NoError(t, db.AutoMigrate(&Capability{}, &CapabilityShowcaseSample{}))
	require.NoError(t, db.Create(&Capability{PublicID: "a", UpstreamModel: "up-a", ProtocolType: "sync_tool", Category: "moderation", Enabled: true, IsFree: true}).Error)
	items := ListPublicHomeFeatured("en")
	assert.Empty(t, items)
}

func TestBannedScanBlocksPublish(t *testing.T) {
	sample := &CapabilityShowcaseSample{
		CapabilityID:  1,
		Status:        ShowcaseStatusPublished,
		TitleI18n:     `{"en":"xingjian demo"}`,
		RequestParams: `{"model":"moderation-multimodal","input":"hi"}`,
	}
	capability := &Capability{ID: 1, PublicID: "moderation-multimodal", DisplayPattern: "P5"}
	err := ValidateShowcaseSample(sample, capability, true)
	require.Error(t, err)
	assert.Contains(t, err.Error(), "blocked")
}
