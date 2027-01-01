package xingjian

import (
	"bytes"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	relaycommon "github.com/QuantumNous/new-api/relay/common"
	relayconstant "github.com/QuantumNous/new-api/relay/constant"
	"github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/QuantumNous/new-api/service"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestMain(m *testing.M) {
	gin.SetMode(gin.TestMode)
	service.InitHttpClient()
	pollInterval = 10 * time.Millisecond
	pollTimeout = 2 * time.Second
	pingInterval = 10 * time.Millisecond
	m.Run()
}

func TestSanitizeErrorMessageStripsProviderLeaks(t *testing.T) {
	assert.Equal(t, "The task failed", SanitizeErrorMessage("litellm.BadRequestError: OpenAIException - 上游返回 3600：字幕任务失败"))
	assert.Equal(t, "The task failed", SanitizeErrorMessage("failed video_bGl0ZWxsbTpjdXN0b21fbGxtX3Byb3ZpZGVyOnhpbmdqaWFu"))
	assert.Equal(t, "quota exceeded", SanitizeErrorMessage("quota exceeded"))
}

func TestModerationForwardsChecksAndSanitizesResponse(t *testing.T) {
	var gotBody map[string]any
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		require.Equal(t, "/v1/moderations", r.URL.Path)
		require.Equal(t, "Bearer test-key", r.Header.Get("Authorization"))
		require.NoError(t, common.DecodeJson(r.Body, &gotBody))
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"id":"mod-1","model":"moderation","results":[{"flagged":false}],"usage":{"prompt_tokens":1,"total_tokens":1},"internal_video_id":"secret"}`))
	}))
	defer upstream.Close()

	body := `{"model":"xj/moderation","input":"今天天气不错","checks":{"ad":true,"minor":true,"age_limit":18}}`
	c, recorder, info := newRelayContext(t, http.MethodPost, "/v1/moderations", "application/json", strings.NewReader(body), upstream.URL, relayconstant.RelayModeModerations, ModelModeration)
	adaptor := &Adaptor{}
	converted, err := adaptor.ConvertOpenAIRequest(c, info, &dto.GeneralOpenAIRequest{Model: ModelModeration, Input: "今天天气不错"})
	require.NoError(t, err)
	payload, err := marshalJSON(converted)
	require.NoError(t, err)
	resp, err := adaptor.DoRequest(c, info, bytes.NewReader(payload))
	require.NoError(t, err)
	usage, apiErr := adaptor.DoResponse(c, resp.(*http.Response), info)
	require.Nil(t, apiErr)
	require.NotNil(t, usage)
	assert.Equal(t, true, gotBody["checks"].(map[string]any)["ad"])
	assert.Equal(t, ModelModeration, gotBody["model"])
	assert.NotContains(t, recorder.Body.String(), "internal_video_id")
	assert.Contains(t, recorder.Body.String(), `"flagged":false`)
	assert.Contains(t, recorder.Body.String(), `"model":"moderation-multimodal"`)
	assert.Contains(t, recorder.Body.String(), `"id":"modr-`)
	assert.NotContains(t, recorder.Body.String(), "mod-1")
}

func TestImageEditPollsTaskAndReturnsOpenAIImage(t *testing.T) {
	var polls atomic.Int32
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodPost && r.URL.Path == pathTasks:
			var payload map[string]any
			require.NoError(t, common.DecodeJson(r.Body, &payload))
			assert.Equal(t, ModelImageRemoveWatermark, payload["model"])
			params := payload["params"].(map[string]any)
			assert.True(t, strings.HasPrefix(params["image"].(string), "data:image/"))
			w.WriteHeader(http.StatusAccepted)
			_, _ = w.Write([]byte(`{"id":"img-task","object":"task","status":"queued","model":"xj/image_remove_watermark"}`))
		case r.Method == http.MethodGet && r.URL.Path == pathTasks+"/img-task":
			if polls.Add(1) == 1 {
				_, _ = w.Write([]byte(`{"id":"img-task","status":"queued"}`))
				return
			}
			_, _ = w.Write([]byte(`{"id":"img-task","status":"completed","result":{"data":[{"b64_json":"aW1n","url":"https://images.aiaipic.win/secret.png"}],"upstream_task_id":"hidden"}}`))
		default:
			http.NotFound(w, r)
		}
	}))
	defer upstream.Close()

	var form bytes.Buffer
	writer := multipart.NewWriter(&form)
	require.NoError(t, writer.WriteField("model", ModelImageRemoveWatermark))
	part, err := writer.CreateFormFile("image", "in.png")
	require.NoError(t, err)
	_, err = part.Write([]byte{0x89, 0x50, 0x4e, 0x47})
	require.NoError(t, err)
	require.NoError(t, writer.Close())

	c, recorder, info := newRelayContext(t, http.MethodPost, "/v1/images/edits", writer.FormDataContentType(), &form, upstream.URL, relayconstant.RelayModeImagesEdits, ModelImageRemoveWatermark)
	adaptor := &Adaptor{}
	converted, err := adaptor.ConvertImageRequest(c, info, dto.ImageRequest{Model: ModelImageRemoveWatermark})
	require.NoError(t, err)
	payload, err := marshalJSON(converted)
	require.NoError(t, err)
	resp, err := adaptor.DoRequest(c, info, bytes.NewReader(payload))
	require.NoError(t, err)
	httpResp := resp.(*http.Response)
	require.Equal(t, http.StatusOK, httpResp.StatusCode)
	_, apiErr := adaptor.DoResponse(c, httpResp, info)
	require.Nil(t, apiErr)
	assert.Contains(t, recorder.Body.String(), `"b64_json":"aW1n"`)
	assert.NotContains(t, recorder.Body.String(), "aiaipic")
	assert.NotContains(t, recorder.Body.String(), "upstream_task_id")
}

func TestAudioTranscriptionPollsAndReturnsWhisperJSON(t *testing.T) {
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodPost && r.URL.Path == pathTasks:
			var payload map[string]any
			require.NoError(t, common.DecodeJson(r.Body, &payload))
			assert.Equal(t, ModelAudioSubtitlesASR, payload["model"])
			params := payload["params"].(map[string]any)
			assert.Equal(t, "zh", params["language"])
			assert.True(t, strings.HasPrefix(params["file"].(string), "data:audio/"))
			w.WriteHeader(http.StatusAccepted)
			_, _ = w.Write([]byte(`{"id":"asr-task","status":"queued"}`))
		case r.URL.Path == pathTasks+"/asr-task":
			_, _ = w.Write([]byte(`{"id":"asr-task","status":"completed","result":{"task":"transcribe","text":"你好","duration":3.168,"language":"zh","segments":[{"id":0,"start":0,"end":1.2,"text":"你好"}]}}`))
		default:
			http.NotFound(w, r)
		}
	}))
	defer upstream.Close()

	var form bytes.Buffer
	writer := multipart.NewWriter(&form)
	require.NoError(t, writer.WriteField("model", ModelAudioSubtitlesASR))
	require.NoError(t, writer.WriteField("language", "zh"))
	require.NoError(t, writer.WriteField("response_format", "verbose_json"))
	part, err := writer.CreateFormFile("file", "beep.mp3")
	require.NoError(t, err)
	_, err = part.Write([]byte("ID3fake"))
	require.NoError(t, err)
	require.NoError(t, writer.Close())

	c, recorder, info := newRelayContext(t, http.MethodPost, "/v1/audio/transcriptions", writer.FormDataContentType(), &form, upstream.URL, relayconstant.RelayModeAudioTranscription, ModelAudioSubtitlesASR)
	adaptor := &Adaptor{}
	reader, err := adaptor.ConvertAudioRequest(c, info, dto.AudioRequest{Model: ModelAudioSubtitlesASR, ResponseFormat: "verbose_json"})
	require.NoError(t, err)
	resp, err := adaptor.DoRequest(c, info, reader)
	require.NoError(t, err)
	_, apiErr := adaptor.DoResponse(c, resp.(*http.Response), info)
	require.Nil(t, apiErr)
	assert.Contains(t, recorder.Body.String(), `"language":"zh"`)
	assert.Contains(t, recorder.Body.String(), `"duration":3.168`)
}

func TestAudioTranscriptionEmptyResultReturns422(t *testing.T) {
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			w.WriteHeader(http.StatusAccepted)
			_, _ = w.Write([]byte(`{"id":"empty-task","status":"queued"}`))
			return
		}
		_, _ = w.Write([]byte(`{"id":"empty-task","status":"completed","result":{"task":"transcribe","text":"","duration":4.14,"language":"zh","segments":[]}}`))
	}))
	defer upstream.Close()

	var form bytes.Buffer
	writer := multipart.NewWriter(&form)
	require.NoError(t, writer.WriteField("model", ModelAudioSubtitlesAuto))
	part, err := writer.CreateFormFile("file", "silent.mp3")
	require.NoError(t, err)
	_, err = part.Write([]byte("ID3fake"))
	require.NoError(t, err)
	require.NoError(t, writer.Close())

	c, _, info := newRelayContext(t, http.MethodPost, "/v1/audio/transcriptions", writer.FormDataContentType(), &form, upstream.URL, relayconstant.RelayModeAudioTranscription, ModelAudioSubtitlesAuto)
	adaptor := &Adaptor{}
	reader, err := adaptor.ConvertAudioRequest(c, info, dto.AudioRequest{Model: ModelAudioSubtitlesAuto, ResponseFormat: "verbose_json"})
	require.NoError(t, err)
	resp, err := adaptor.DoRequest(c, info, reader)
	require.NoError(t, err)
	httpResp := resp.(*http.Response)
	assert.Equal(t, http.StatusUnprocessableEntity, httpResp.StatusCode)
}

func TestAudioAutoFailureIsSanitizedAndUnbilledPath(t *testing.T) {
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			w.WriteHeader(http.StatusAccepted)
			_, _ = w.Write([]byte(`{"id":"auto-task","status":"queued"}`))
			return
		}
		_, _ = w.Write([]byte(`{"id":"auto-task","status":"failed","error":{"code":"upstream_error","message":"litellm.BadRequestError: OpenAIException - 上游返回 3600：字幕任务失败"}}`))
	}))
	defer upstream.Close()

	var form bytes.Buffer
	writer := multipart.NewWriter(&form)
	require.NoError(t, writer.WriteField("model", ModelAudioSubtitlesAuto))
	part, err := writer.CreateFormFile("file", "beep.mp3")
	require.NoError(t, err)
	_, err = part.Write([]byte("ID3fake"))
	require.NoError(t, err)
	require.NoError(t, writer.Close())

	c, _, info := newRelayContext(t, http.MethodPost, "/v1/audio/transcriptions", writer.FormDataContentType(), &form, upstream.URL, relayconstant.RelayModeAudioTranscription, ModelAudioSubtitlesAuto)
	adaptor := &Adaptor{}
	reader, err := adaptor.ConvertAudioRequest(c, info, dto.AudioRequest{Model: ModelAudioSubtitlesAuto, ResponseFormat: "json"})
	require.NoError(t, err)
	resp, err := adaptor.DoRequest(c, info, reader)
	require.NoError(t, err)
	httpResp := resp.(*http.Response)
	assert.Equal(t, http.StatusBadGateway, httpResp.StatusCode)
	raw, _ := io.ReadAll(httpResp.Body)
	assert.NotContains(t, string(raw), "litellm")
	assert.NotContains(t, string(raw), "OpenAIException")
	assert.NotContains(t, string(raw), "上游返回")
	assert.Contains(t, string(raw), "The task failed")
}

func TestTranslateSyncAndStreamKeepAlive(t *testing.T) {
	var polls atomic.Int32
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			var payload map[string]any
			require.NoError(t, common.DecodeJson(r.Body, &payload))
			assert.Equal(t, ModelAudioSubtitlesTranslate, payload["model"])
			w.WriteHeader(http.StatusAccepted)
			_, _ = w.Write([]byte(`{"id":"tr-task","status":"queued"}`))
			return
		}
		if polls.Add(1) < 3 {
			_, _ = w.Write([]byte(`{"id":"tr-task","status":"in_progress"}`))
			return
		}
		_, _ = w.Write([]byte(`{"id":"tr-task","status":"completed","result":{"id":"chatcmpl-1","object":"chat.completion","model":"xj/audio_subtitles_translate","choices":[{"index":0,"message":{"role":"assistant","content":"{\"build_commit\":\"abc\",\"upstream_task_id\":\"secret\",\"results\":{\"en\":[{\"text\":\"Hello.\"}]}}"},"finish_reason":"stop"}],"usage":{"prompt_tokens":1,"completion_tokens":0,"total_tokens":1}}}`))
	}))
	defer upstream.Close()

	request := &dto.GeneralOpenAIRequest{
		Model: ModelAudioSubtitlesTranslate,
		Messages: []dto.Message{{
			Role:    "user",
			Content: `{"source_language":"zh","target_languages":["en"],"cues":[{"start_ms":0,"end_ms":1500,"text":"你好"}]}`,
		}},
	}

	t.Run("sync", func(t *testing.T) {
		polls.Store(0)
		c, recorder, info := newRelayContext(t, http.MethodPost, "/v1/chat/completions", "application/json", strings.NewReader(`{}`), upstream.URL, relayconstant.RelayModeChatCompletions, ModelAudioSubtitlesTranslate)
		adaptor := &Adaptor{}
		converted, err := adaptor.ConvertOpenAIRequest(c, info, request)
		require.NoError(t, err)
		payload, err := marshalJSON(converted)
		require.NoError(t, err)
		resp, err := adaptor.DoRequest(c, info, bytes.NewReader(payload))
		require.NoError(t, err)
		_, apiErr := adaptor.DoResponse(c, resp.(*http.Response), info)
		require.Nil(t, apiErr)
		assert.Contains(t, recorder.Body.String(), "Hello.")
		assert.NotContains(t, recorder.Body.String(), "build_commit")
		assert.NotContains(t, recorder.Body.String(), "upstream_task_id")
		assert.NotContains(t, recorder.Body.String(), "secret")
	})

	t.Run("stream", func(t *testing.T) {
		polls.Store(0)
		c, recorder, info := newRelayContext(t, http.MethodPost, "/v1/chat/completions", "application/json", strings.NewReader(`{}`), upstream.URL, relayconstant.RelayModeChatCompletions, ModelAudioSubtitlesTranslate)
		info.IsStream = true
		adaptor := &Adaptor{}
		converted, err := adaptor.ConvertOpenAIRequest(c, info, request)
		require.NoError(t, err)
		payload, err := marshalJSON(converted)
		require.NoError(t, err)
		resp, err := adaptor.DoRequest(c, info, bytes.NewReader(payload))
		require.NoError(t, err)
		_, apiErr := adaptor.DoResponse(c, resp.(*http.Response), info)
		require.Nil(t, apiErr)
		body := recorder.Body.String()
		assert.Contains(t, body, ": ping")
		assert.Contains(t, body, "chat.completion.chunk")
		assert.Contains(t, body, "Hello.")
		assert.Contains(t, body, "data: [DONE]")
		assert.NotContains(t, body, "build_commit")
	})
}

func TestPollTimeout(t *testing.T) {
	original := pollTimeout
	pollTimeout = 40 * time.Millisecond
	t.Cleanup(func() { pollTimeout = original })

	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			w.WriteHeader(http.StatusAccepted)
			_, _ = w.Write([]byte(`{"id":"slow-task","status":"queued"}`))
			return
		}
		_, _ = w.Write([]byte(`{"id":"slow-task","status":"in_progress"}`))
	}))
	defer upstream.Close()

	c, _, info := newRelayContext(t, http.MethodPost, "/v1/chat/completions", "application/json", strings.NewReader(`{}`), upstream.URL, relayconstant.RelayModeChatCompletions, ModelAudioSubtitlesTranslate)
	adaptor := &Adaptor{}
	converted, err := adaptor.ConvertOpenAIRequest(c, info, &dto.GeneralOpenAIRequest{
		Model:    ModelAudioSubtitlesTranslate,
		Messages: []dto.Message{{Role: "user", Content: `{"source_language":"zh"}`}},
	})
	require.NoError(t, err)
	payload, err := marshalJSON(converted)
	require.NoError(t, err)
	resp, err := adaptor.DoRequest(c, info, bytes.NewReader(payload))
	require.NoError(t, err)
	httpResp := resp.(*http.Response)
	assert.Equal(t, http.StatusGatewayTimeout, httpResp.StatusCode)
}

func TestGetModelListContainsAllXingjianModels(t *testing.T) {
	assert.ElementsMatch(t, []string{
		ModelModeration,
		ModelImageRemoveWatermark,
		ModelAudioSubtitlesASR,
		ModelAudioSubtitlesAuto,
		ModelAudioSubtitlesTranslate,
		ModelVideoRemoveWatermark,
		ModelVideoRemoveWatermarkAudit,
		ModelVideoRemoveWatermarkVSR,
		ModelVideoUpscale,
		ModelSubtitleRender,
	}, (&Adaptor{}).GetModelList())
}

func newRelayContext(t *testing.T, method, path, contentType string, body io.Reader, baseURL string, relayMode int, modelName string) (*gin.Context, *httptest.ResponseRecorder, *relaycommon.RelayInfo) {
	t.Helper()
	recorder := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(recorder)
	c.Request = httptest.NewRequest(method, path, body)
	c.Request.Header.Set("Content-Type", contentType)
	info := &relaycommon.RelayInfo{
		RelayMode:       relayMode,
		OriginModelName: modelName,
		ChannelMeta: &relaycommon.ChannelMeta{
			ChannelBaseUrl:    baseURL,
			ApiKey:            "test-key",
			UpstreamModelName: modelName,
		},
	}
	return c, recorder, info
}
