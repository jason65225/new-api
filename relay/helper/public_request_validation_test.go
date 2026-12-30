package helper

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"testing"

	relayconstant "github.com/QuantumNous/new-api/relay/constant"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/require"
)

func TestModerationAndImageValidationBeforeBilling(t *testing.T) {
	gin.SetMode(gin.TestMode)
	newJSONContext := func(path, body string) *gin.Context {
		c, _ := gin.CreateTestContext(httptest.NewRecorder())
		c.Request = httptest.NewRequest(http.MethodPost, path, bytes.NewBufferString(body))
		c.Request.Header.Set("Content-Type", "application/json")
		return c
	}

	t.Run("empty moderation body is rejected", func(t *testing.T) {
		_, err := GetAndValidateTextRequest(newJSONContext("/v1/moderations", ""), relayconstant.RelayModeModerations)
		require.Error(t, err)
	})
	t.Run("missing moderation input is rejected", func(t *testing.T) {
		_, err := GetAndValidateTextRequest(newJSONContext("/v1/moderations", `{"model":"moderation-multimodal"}`), relayconstant.RelayModeModerations)
		require.Error(t, err)
		require.Contains(t, err.Error(), "input")
	})
	t.Run("moderation input is accepted", func(t *testing.T) {
		req, err := GetAndValidateTextRequest(newJSONContext("/v1/moderations", `{"model":"moderation-multimodal","input":"hello"}`), relayconstant.RelayModeModerations)
		require.NoError(t, err)
		require.Equal(t, "hello", req.Input)
	})
	t.Run("image edit without image is rejected", func(t *testing.T) {
		_, err := GetAndValidOpenAIImageRequest(newJSONContext("/v1/images/edits", `{"model":"image-watermark-remove"}`), relayconstant.RelayModeImagesEdits)
		require.Error(t, err)
		require.Contains(t, err.Error(), "image is required")
	})
	t.Run("image edit with image_url is accepted", func(t *testing.T) {
		req, err := GetAndValidOpenAIImageRequest(newJSONContext("/v1/images/edits", `{"model":"image-watermark-remove","image_url":"https://cdn.example.com/a.png"}`), relayconstant.RelayModeImagesEdits)
		require.NoError(t, err)
		require.Equal(t, "image-watermark-remove", req.Model)
	})
}
