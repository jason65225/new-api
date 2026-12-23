package plugins_test

import (
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/pkg/jsplugin"
	builtinplugins "github.com/QuantumNous/new-api/plugins"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestXingjianVideoPluginMapsModelsAndSanitizes(t *testing.T) {
	source, err := builtinplugins.Source("xingjian")
	require.NoError(t, err)
	plugin, err := jsplugin.NewRegistry().RegisterFactory(source, jsplugin.Options{Key: "xingjian"})
	require.NoError(t, err)

	decode := func(t *testing.T, body map[string]any) map[string]any {
		t.Helper()
		value, err := plugin.Engine.CallPath(t.Context(), "protocols", []string{"openai_video", "decodeRequest"}, map[string]any{
			"model": body["model"],
			"body":  map[string]any{"kind": "json", "value": body},
		})
		require.NoError(t, err)
		return decodePluginValue(t, value)
	}

	t.Run("watermark tiers", func(t *testing.T) {
		for _, resolution := range []string{"480p", "720p", "1080p"} {
			intent := decode(t, map[string]any{
				"model":      "xj/video_remove_watermark",
				"resolution": resolution,
				"prompt":     `{"video_url":"https://download.samplelib.com/mp4/sample-5s.mp4"}`,
			})
			req := intent["requestBody"].(map[string]any)
			assert.Equal(t, resolution, req["resolution"])
			usage, err := plugin.Engine.Call(t.Context(), "extractUsage", map[string]any{
				"model":         "xj/video_remove_watermark",
				"upstreamModel": "xj/video_remove_watermark",
				"requestBody":   req,
			})
			require.NoError(t, err)
			facts := decodePluginValue(t, usage)
			assert.Equal(t, resolution, facts["resolution"])
			assert.Equal(t, float64(5), facts["seconds"])
		}
	})

	t.Run("other video models", func(t *testing.T) {
		for _, modelName := range []string{"xj/video_remove_watermark_vsr", "xj/video_upscale", "xj/xingjian_subtitle_render"} {
			intent := decode(t, map[string]any{
				"model":  modelName,
				"prompt": `{"video_url":"https://download.samplelib.com/mp4/sample-5s.mp4"}`,
			})
			submit, err := plugin.Engine.Call(t.Context(), "buildSubmitRequest", map[string]any{
				"baseUrl":       "https://nova.miaojiang.ai",
				"apiKey":        "k",
				"model":         modelName,
				"upstreamModel": modelName,
				"requestBody":   intent["requestBody"],
			})
			require.NoError(t, err)
			descriptor := decodePluginValue(t, submit)
			assert.Equal(t, "https://nova.miaojiang.ai/v1/videos", descriptor["url"])
			body := descriptor["body"].(map[string]any)
			assert.Equal(t, modelName, body["model"])
			assert.Contains(t, body["prompt"], "video_url")
		}
	})

	t.Run("submit parse strips internal ids", func(t *testing.T) {
		parsed, err := plugin.Engine.Call(t.Context(), "parseSubmitResponse", map[string]any{}, map[string]any{
			"body": map[string]any{
				"id":                "video_bGl0ZWxsbTpjdXN0b21fbGxtX3Byb3ZpZGVyOnhpbmdqaWFu",
				"status":            "in_progress",
				"internal_video_id": "8c0d94be-b1b6-41b4-838b-d6f3e4c6517d",
			},
		})
		require.NoError(t, err)
		result := decodePluginValue(t, parsed)
		assert.Equal(t, "video_bGl0ZWxsbTpjdXN0b21fbGxtX3Byb3ZpZGVyOnhpbmdqaWFu", result["taskId"])
		data := result["taskData"].(map[string]any)
		_, leaked := data["internal_video_id"]
		assert.False(t, leaked)
	})

	t.Run("failed task sanitizes litellm errors", func(t *testing.T) {
		parsed, err := plugin.Engine.Call(t.Context(), "parseTaskResult", map[string]any{}, map[string]any{
			"status": "failed",
			"error":  map[string]any{"code": "generation_failed", "message": "litellm.BadRequestError: OpenAIException - 上游返回"},
		})
		require.NoError(t, err)
		result := decodePluginValue(t, parsed)
		assert.Equal(t, "FAILURE", result["status"])
		assert.Equal(t, "The video task failed", result["reason"])
	})

	t.Run("render uses platform content url", func(t *testing.T) {
		rendered, err := plugin.Engine.CallPath(t.Context(), "protocols", []string{"openai_video", "render"}, map[string]any{}, map[string]any{
			"task_id":    "task_public",
			"status":     "SUCCESS",
			"progress":   "100%",
			"created_at": 1,
			"properties": map[string]any{"origin_model_name": "xj/video_remove_watermark"},
			"data": map[string]any{
				"id":                "video_secret",
				"url":               "https://images.aiaipic.win/private.mp4",
				"internal_video_id": "hidden",
				"seconds":           "5",
			},
		})
		require.NoError(t, err)
		output := decodePluginValue(t, rendered)
		assert.Equal(t, "task_public", output["id"])
		assert.Equal(t, "/v1/videos/task_public/content", output["url"])
		encoded, err := common.Marshal(output)
		require.NoError(t, err)
		assert.NotContains(t, string(encoded), "aiaipic")
		assert.NotContains(t, string(encoded), "internal_video_id")
		assert.NotContains(t, string(encoded), "video_secret")
	})
}
