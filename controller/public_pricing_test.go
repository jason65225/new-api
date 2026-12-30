package controller

import (
	"testing"

	"github.com/QuantumNous/new-api/model"
	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

func TestSanitizePublicPricingHidesUpstreamIDs(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file:public-pricing?mode=memory&cache=shared"), &gorm.Config{})
	require.NoError(t, err)
	previous := model.DB
	model.DB = db
	t.Cleanup(func() { model.DB = previous })
	require.NoError(t, db.AutoMigrate(&model.Capability{}))
	require.NoError(t, db.Create(&model.Capability{
		PublicID:      "moderation-multimodal",
		UpstreamModel: "xj/moderation",
		ProtocolType:  "sync_tool",
		Category:      "moderation",
		Enabled:       true,
		IsFree:        true,
	}).Error)

	out := sanitizePublicPricing([]model.Pricing{
		{ModelName: "xj/moderation"},
		{ModelName: "xj/unmapped_internal"},
		{ModelName: "gpt-4o"},
	})
	names := make([]string, 0, len(out))
	for _, item := range out {
		names = append(names, item.ModelName)
		assert.NotContains(t, item.ModelName, "xj/")
	}
	assert.Equal(t, []string{"moderation-multimodal", "gpt-4o"}, names)
}
