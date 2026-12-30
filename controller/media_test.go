package controller

import (
	"bytes"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/driver/mysql"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

func setupMediaTest(t *testing.T, dialector gorm.Dialector) *gin.Engine {
	t.Helper()
	gin.SetMode(gin.TestMode)
	db, err := gorm.Open(dialector, &gorm.Config{})
	require.NoError(t, err)
	previous := model.DB
	model.DB = db
	dir := t.TempDir()
	t.Setenv("DATA_DIR", dir)
	t.Cleanup(func() {
		model.DB = previous
		sqlDB, dbErr := db.DB()
		if dbErr == nil {
			_ = sqlDB.Close()
		}
	})
	require.NoError(t, db.AutoMigrate(&model.MediaAsset{}, &model.Capability{}, &model.CapabilityShowcaseSample{}))
	require.NoError(t, db.AutoMigrate(&model.MediaAsset{}, &model.Capability{}, &model.CapabilityShowcaseSample{}))
	engine := gin.New()
	engine.GET("/api/media/:id", ServeMediaAsset)
	engine.GET("/api/media/", GetMediaAssets)
	engine.POST("/api/media/upload", UploadMediaAsset)
	engine.DELETE("/api/media/:id", DeleteMediaAsset)
	return engine
}

func uploadMedia(t *testing.T, engine *gin.Engine, kind, filename, contentType string, payload []byte) *httptest.ResponseRecorder {
	t.Helper()
	body := &bytes.Buffer{}
	writer := multipart.NewWriter(body)
	require.NoError(t, writer.WriteField("kind", kind))
	part, err := writer.CreateFormFile("file", filename)
	require.NoError(t, err)
	_, err = part.Write(payload)
	require.NoError(t, err)
	require.NoError(t, writer.Close())
	req := httptest.NewRequest(http.MethodPost, "/api/media/upload", body)
	req.Header.Set("Content-Type", writer.FormDataContentType())
	if contentType != "" {
		req.Header.Set("X-Test-Content-Type", contentType)
	}
	recorder := httptest.NewRecorder()
	engine.ServeHTTP(recorder, req)
	return recorder
}

func TestMediaUploadServeAndProtectedDelete(t *testing.T) {
	engine := setupMediaTest(t, sqlite.Open("file:media-library?mode=memory&cache=shared"))

	png := []byte{0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00}
	upload := uploadMedia(t, engine, model.MediaKindIcon, "mark.png", "image/png", png)
	require.Equal(t, http.StatusOK, upload.Code)
	var created struct {
		Success bool `json:"success"`
		Data    struct {
			ID  int    `json:"id"`
			URL string `json:"url"`
		} `json:"data"`
	}
	require.NoError(t, common.Unmarshal(upload.Body.Bytes(), &created))
	require.True(t, created.Success)
	require.Greater(t, created.Data.ID, 0)
	assert.Equal(t, "/api/media/"+strconv.Itoa(created.Data.ID), created.Data.URL)

	serve := httptest.NewRecorder()
	engine.ServeHTTP(serve, httptest.NewRequest(http.MethodGet, created.Data.URL, nil))
	require.Equal(t, http.StatusOK, serve.Code)
	assert.Equal(t, "image/png", serve.Header().Get("Content-Type"))
	assert.Equal(t, "nosniff", serve.Header().Get("X-Content-Type-Options"))
	assert.Contains(t, serve.Header().Get("Cache-Control"), "immutable")
	assert.Equal(t, png, serve.Body.Bytes())

	rangeReq := httptest.NewRequest(http.MethodGet, created.Data.URL, nil)
	rangeReq.Header.Set("Range", "bytes=0-3")
	rangeRec := httptest.NewRecorder()
	engine.ServeHTTP(rangeRec, rangeReq)
	assert.Equal(t, http.StatusPartialContent, rangeRec.Code)

	require.NoError(t, model.DB.Create(&model.Capability{
		PublicID:      "uses-icon",
		UpstreamModel: "xj/moderation",
		ProtocolType:  "xingjian_sync_tool",
		Category:      "moderation",
		IconURL:       created.Data.URL,
		Enabled:       true,
	}).Error)

	blocked := httptest.NewRecorder()
	engine.ServeHTTP(blocked, httptest.NewRequest(http.MethodDelete, "/api/media/"+strconv.Itoa(created.Data.ID), nil))
	assert.Equal(t, http.StatusConflict, blocked.Code)
	assert.Contains(t, blocked.Body.String(), "uses-icon")

	forced := httptest.NewRecorder()
	engine.ServeHTTP(forced, httptest.NewRequest(http.MethodDelete, "/api/media/"+strconv.Itoa(created.Data.ID)+"?force=true", nil))
	require.Equal(t, http.StatusOK, forced.Code)

	rejected := uploadMedia(t, engine, model.MediaKindIcon, "bad.exe", "application/octet-stream", []byte("nope"))
	assert.Equal(t, http.StatusOK, rejected.Code)
	assert.Contains(t, rejected.Body.String(), `"success":false`)

	svg := []byte(`<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`)
	svgRec := uploadMedia(t, engine, model.MediaKindIcon, "bad.svg", "image/svg+xml", svg)
	assert.Contains(t, svgRec.Body.String(), `"success":false`)
}

func TestMediaUploadAcceptsCommonFormatsAndRejectsMismatchedContent(t *testing.T) {
	engine := setupMediaTest(t, sqlite.Open("file:media-formats?mode=memory&cache=shared"))

	svg := []byte(`<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg"></svg>`)
	svgRec := uploadMedia(t, engine, model.MediaKindIcon, "mark.svg", "image/svg+xml", svg)
	require.Equal(t, http.StatusOK, svgRec.Code)
	assert.Contains(t, svgRec.Body.String(), `"success":true`)

	webp := append([]byte("RIFF"), []byte{0x24, 0x00, 0x00, 0x00}...)
	webp = append(webp, []byte("WEBPVP8 ")...)
	webpRec := uploadMedia(t, engine, model.MediaKindImage, "cover.webp", "image/webp", webp)
	require.Equal(t, http.StatusOK, webpRec.Code)
	assert.Contains(t, webpRec.Body.String(), `"success":true`)

	mp4 := []byte{0x00, 0x00, 0x00, 0x18, 'f', 't', 'y', 'p', 'i', 's', 'o', 'm', 0x00, 0x00, 0x00, 0x00, 'i', 's', 'o', 'm'}
	mp4Rec := uploadMedia(t, engine, model.MediaKindVideo, "clip.mp4", "video/mp4", mp4)
	require.Equal(t, http.StatusOK, mp4Rec.Code)
	assert.Contains(t, mp4Rec.Body.String(), `"success":true`)

	mov := []byte{0x00, 0x00, 0x00, 0x14, 'f', 't', 'y', 'p', 'q', 't', ' ', ' ', 0x00, 0x00, 0x00, 0x00}
	movRec := uploadMedia(t, engine, model.MediaKindVideo, "clip.mov", "video/quicktime", mov)
	require.Equal(t, http.StatusOK, movRec.Code)
	assert.Contains(t, movRec.Body.String(), `"success":true`)

	mismatch := uploadMedia(t, engine, model.MediaKindImage, "cover.jpg", "image/jpeg", []byte{0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a})
	assert.Equal(t, http.StatusOK, mismatch.Code)
	assert.Contains(t, mismatch.Body.String(), "File content does not match the selected media type")

	oversized := append([]byte{0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a}, bytes.Repeat([]byte{0x00}, 2<<20)...)
	tooBig := uploadMedia(t, engine, model.MediaKindIcon, "huge.png", "image/png", oversized)
	assert.Equal(t, http.StatusRequestEntityTooLarge, tooBig.Code)
	assert.Contains(t, tooBig.Body.String(), "File exceeds the size limit for this media kind")
}

func TestMediaSchemaOnSupportedDatabases(t *testing.T) {
	cases := []struct {
		name      string
		dialector gorm.Dialector
	}{
		{name: "sqlite", dialector: sqlite.Open("file:media-schema?mode=memory&cache=shared")},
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
			engine := setupMediaTest(t, tc.dialector)
			require.NoError(t, model.DB.Where("1 = 1").Delete(&model.MediaAsset{}).Error)
			png := []byte{0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a}
			upload := uploadMedia(t, engine, model.MediaKindImage, "cover.png", "image/png", png)
			require.Equal(t, http.StatusOK, upload.Code)
			var count int64
			require.NoError(t, model.DB.Model(&model.MediaAsset{}).Count(&count).Error)
			assert.EqualValues(t, 1, count)
			require.NoError(t, model.DB.AutoMigrate(&model.MediaAsset{}))
			require.NoError(t, model.DB.Model(&model.MediaAsset{}).Count(&count).Error)
			assert.EqualValues(t, 1, count)
			var asset model.MediaAsset
			require.NoError(t, model.DB.First(&asset).Error)
			_, err := os.Stat(asset.StoragePath)
			require.NoError(t, err)
			assert.True(t, strings.HasPrefix(asset.StoragePath, filepath.Clean(common.MediaDir())))
		})
	}
}
