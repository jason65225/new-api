package capability_test

import (
	"testing"

	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service/capability"
	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

func TestProtocolRegistryAndPublicIDResolve(t *testing.T) {
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	require.NoError(t, err)
	previous := model.DB
	model.DB = db
	t.Cleanup(func() {
		model.DB = previous
		sqlDB, dbErr := db.DB()
		if dbErr == nil {
			_ = sqlDB.Close()
		}
	})
	require.NoError(t, db.AutoMigrate(&model.Capability{}))
	require.NoError(t, model.SeedCapabilitiesIfEmpty())

	templates := capability.List()
	require.Len(t, templates, 3)
	assert.Equal(t, capability.ProtocolOpenAIStandard, templates[0].Key)
	assert.Equal(t, "/v1/chat/completions", templates[0].EndpointPath)
	assert.Equal(t, capability.ProtocolXingjianAsyncTask, templates[1].Key)
	assert.True(t, templates[1].IsAsync)
	assert.Equal(t, capability.ProtocolXingjianSyncTool, templates[2].Key)

	resolved, ok := capability.Resolve("video-watermark-remove")
	require.True(t, ok)
	assert.Equal(t, "video-watermark-remove", resolved.PublicID)
	assert.Equal(t, "xj/video_remove_watermark", resolved.UpstreamModel)

	_, ok = capability.Resolve("xj/video_remove_watermark")
	assert.False(t, ok)
}
