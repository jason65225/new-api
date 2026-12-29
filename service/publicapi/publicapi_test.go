package publicapi

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestRequestLanguage(t *testing.T) {
	assert.Equal(t, LangEN, RequestLanguage(""))
	assert.Equal(t, LangZhTW, RequestLanguage("zh-TW,zh;q=0.8"))
	assert.Equal(t, LangJA, RequestLanguage("ja-JP"))
	assert.Equal(t, LangES, RequestLanguage("es-MX,en;q=0.5"))
	assert.Equal(t, LangEN, RequestLanguage("de"))
}

func TestClassifyPluginValidationAndLeaks(t *testing.T) {
	got := Classify(http.StatusBadRequest, "plugin_request_invalid", "plugin xingjian@1.0.1 hook buildSubmitRequest failed: Error: video_url is required at buildSubmitRequest (xingjian.js:177:68)", LangEN)
	assert.Equal(t, http.StatusBadRequest, got.Status)
	assert.Equal(t, "invalid_request_error", got.Code)
	assert.Equal(t, "video_url", got.Param)
	assert.Equal(t, "Missing required parameter: video_url", got.Message)
	assert.NotContains(t, got.Message, "xingjian")
}

func TestClassifyBillingAndLookupCodes(t *testing.T) {
	balance := Classify(http.StatusForbidden, "insufficient_user_quota", "Insufficient user quota, remaining quota: ＄0.000000", LangEN)
	assert.Equal(t, http.StatusPaymentRequired, balance.Status)
	assert.Equal(t, "insufficient_balance", balance.Code)
	assert.Equal(t, "Insufficient balance", balance.Message)

	limit := Classify(http.StatusForbidden, "pre_consume_token_quota_failed", "token quota is not enough, token remain quota: ＄0.93, need quota: ＄1.05", LangEN)
	assert.Equal(t, http.StatusPaymentRequired, limit.Status)
	assert.Equal(t, "key_limit_exceeded", limit.Code)
	assert.Equal(t, "This request requires a $1.05 hold but this key has $0.93 remaining", limit.Message)

	missing := Classify(http.StatusBadRequest, "task_not_exist", "task_not_exist", LangZhTW)
	assert.Equal(t, http.StatusNotFound, missing.Status)
	assert.Equal(t, "task_not_found", missing.Code)
	assert.Equal(t, "找不到此任務", missing.Message)

	upstream := Classify(http.StatusBadGateway, "upstream_error", "upstream request rejected", LangEN)
	assert.Equal(t, "service_unavailable", upstream.Code)
	assert.Equal(t, "The service is temporarily unavailable", upstream.Message)
	assert.NotContains(t, strings.ToLower(upstream.Message), "upstream")
}

func TestRewriteErrorJSONShape(t *testing.T) {
	status, body, ok := RewriteErrorJSON(http.StatusBadRequest, []byte(`{"code":"plugin_request_invalid","message":"video_url is required","data":null}`), LangEN, "req-1")
	require.True(t, ok)
	assert.Equal(t, http.StatusBadRequest, status)
	var payload map[string]any
	require.NoError(t, json.Unmarshal(body, &payload))
	errObj := payload["error"].(map[string]any)
	assert.Equal(t, "invalid_request_error", errObj["code"])
	assert.Equal(t, "video_url", errObj["param"])
	assert.Equal(t, "req-1", errObj["request_id"])
}

func TestBuildModerationResponseDropsUpstreamFields(t *testing.T) {
	body, failure := BuildModerationResponse(map[string]any{
		"id":            "upstream-id",
		"model_version": "audit-v1.0",
		"message":       "审核没问题",
		"reasons":       []any{"minor"},
		"image_hits":    []any{},
		"results":       []any{map[string]any{"flagged": false}},
	}, LangEN)
	require.Nil(t, failure)
	assert.Equal(t, "moderation-multimodal", body["model"])
	assert.True(t, strings.HasPrefix(body["id"].(string), "modr-"))
	assert.NotContains(t, body, "model_version")
	assert.NotContains(t, body, "reasons")
	assert.Equal(t, "Content passed moderation", body["summary"])

	_, failure = BuildModerationResponse(map[string]any{"message": "图片获取失败"}, LangEN)
	require.NotNil(t, failure)
	assert.Equal(t, "image_fetch_failed", failure.Code)
}

func TestSanitizeSuccessDropsVendorFields(t *testing.T) {
	cleaned := SanitizeSuccess(map[string]any{
		"id":            "task_public",
		"model":         "xj/video_upscale",
		"model_version": "audit-v1.0",
		"video_url":     "https://cdn.miaojiang.ai/out.mp4",
		"result_url":    "https://dl.noctoapi.com/file.mp4",
	}, "video-upscale").(map[string]any)
	assert.Equal(t, "video-upscale", cleaned["model"])
	assert.NotContains(t, cleaned, "model_version")
	assert.NotContains(t, cleaned, "video_url")
	assert.Equal(t, "https://dl.noctoapi.com/file.mp4", cleaned["result_url"])
}
