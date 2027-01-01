package xingjian

import (
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	relaycommon "github.com/QuantumNous/new-api/relay/common"
	relayconstant "github.com/QuantumNous/new-api/relay/constant"
	"github.com/QuantumNous/new-api/relay/helper"
	"github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/QuantumNous/new-api/relaykit/types"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/service/publicapi"
	"github.com/gin-gonic/gin"
)

func (a *Adaptor) clientPayload(c *gin.Context, info *relaycommon.RelayInfo, envelope *taskEnvelope) ([]byte, error) {
	switch info.RelayMode {
	case relayconstant.RelayModeImagesEdits:
		return a.imagePayload(envelope)
	case relayconstant.RelayModeAudioTranscription:
		return audioPayload(envelope, a.responseFormat)
	default:
		return chatPayload(envelope, info.OriginModelName)
	}
}

func (a *Adaptor) imagePayload(envelope *taskEnvelope) ([]byte, error) {
	result := envelope.Result
	if result == nil {
		return nil, fmt.Errorf("image task returned no result")
	}
	data, _ := result["data"].([]any)
	if len(data) == 0 {
		return nil, fmt.Errorf("image task returned no image")
	}
	first, _ := data[0].(map[string]any)
	if first == nil {
		return nil, fmt.Errorf("image task returned no image")
	}
	item := map[string]any{}
	if b64, ok := first["b64_json"].(string); ok && b64 != "" {
		item["b64_json"] = b64
	} else if imageURL, ok := first["url"].(string); ok && imageURL != "" {
		mimeType, encoded, err := service.GetImageFromUrl(imageURL)
		if err != nil {
			return nil, fmt.Errorf("failed to fetch image result")
		}
		item["b64_json"] = encoded
		if a.responseFormat == "url" {
			if rewritten := common.RewriteResultURL(imageURL); rewritten != imageURL {
				item["url"] = rewritten
			} else {
				item["url"] = "data:" + mimeType + ";base64," + encoded
			}
		}
	} else {
		return nil, fmt.Errorf("image task returned no image")
	}
	created := envelope.CompletedAt
	if created == 0 {
		created = time.Now().Unix()
	}
	return marshalJSON(common.RewriteResultURLs(map[string]any{
		"created": created,
		"data":    []any{item},
	}))
}

var errEmptyAudioResult = fmt.Errorf("No speech or subtitles could be extracted from the audio. No charge was applied.")

func audioPayload(envelope *taskEnvelope, responseFormat string) ([]byte, error) {
	result := envelope.Result
	if result == nil {
		return nil, fmt.Errorf("transcription task returned no result")
	}
	text, _ := result["text"].(string)
	segments, _ := result["segments"].([]any)
	if strings.TrimSpace(text) == "" && len(segments) == 0 {
		return nil, errEmptyAudioResult
	}
	switch responseFormat {
	case "text":
		return []byte(text), nil
	case "srt":
		return []byte(text), nil
	case "vtt":
		return []byte(srtToVTT(text)), nil
	case "verbose_json":
		cleaned := common.RewriteResultURLs(StripInternalFields(result)).(map[string]any)
		return marshalJSON(cleaned)
	default:
		return marshalJSON(map[string]any{"text": text})
	}
}

func chatPayload(envelope *taskEnvelope, modelName string) ([]byte, error) {
	result := envelope.Result
	if result == nil {
		return nil, fmt.Errorf("translation task returned no result")
	}
	cleaned := common.RewriteResultURLs(StripInternalFields(result)).(map[string]any)
	if modelName != "" {
		cleaned["model"] = modelName
	}
	if _, ok := cleaned["object"]; !ok {
		cleaned["object"] = "chat.completion"
	}
	if choices, ok := cleaned["choices"].([]any); ok {
		for _, choice := range choices {
			choiceMap, _ := choice.(map[string]any)
			if choiceMap == nil {
				continue
			}
			message, _ := choiceMap["message"].(map[string]any)
			if message == nil {
				continue
			}
			switch content := message["content"].(type) {
			case string:
				message["content"] = common.RewriteResultURL(SanitizeChatContent(content))
			case map[string]any:
				stripped := common.RewriteResultURLs(StripInternalFields(content)).(map[string]any)
				delete(stripped, "out_data")
				encoded, err := marshalJSON(stripped)
				if err == nil {
					message["content"] = string(encoded)
				}
			}
		}
	}
	return marshalJSON(cleaned)
}

func handleModerationResponse(c *gin.Context, resp *http.Response, info *relaycommon.RelayInfo) (any, *types.NewAPIError) {
	_ = info
	defer resp.Body.Close()
	raw, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, types.NewOpenAIError(err, types.ErrorCodeReadResponseBodyFailed, http.StatusInternalServerError)
	}
	var payload map[string]any
	if err := unmarshalJSON(raw, &payload); err != nil {
		return nil, types.NewOpenAIError(fmt.Errorf("invalid moderation response"), types.ErrorCodeBadResponseBody, http.StatusBadGateway)
	}
	lang := publicapi.RequestLanguage(c.GetHeader("Accept-Language"))
	cleaned, failure := publicapi.BuildModerationResponse(payload, lang)
	if failure != nil {
		loggerError := fmt.Errorf("%s", failure.Code)
		return nil, types.NewOpenAIError(loggerError, types.ErrorCode(failure.Code), failure.Status)
	}
	body, err := marshalJSON(cleaned)
	if err != nil {
		return nil, types.NewOpenAIError(err, types.ErrorCodeBadResponseBody, http.StatusInternalServerError)
	}
	c.Data(http.StatusOK, "application/json", body)
	return usageFromMap(payload), nil
}

func handlePassthroughJSON(c *gin.Context, resp *http.Response) (any, *types.NewAPIError) {
	defer resp.Body.Close()
	raw, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, types.NewOpenAIError(err, types.ErrorCodeReadResponseBodyFailed, http.StatusInternalServerError)
	}
	contentType := resp.Header.Get("Content-Type")
	if contentType == "" {
		contentType = "application/json"
	}
	if strings.Contains(contentType, "json") || (len(raw) > 0 && (raw[0] == '{' || raw[0] == '[')) {
		raw = common.RewriteResultURLsJSON(raw)
	}
	c.Data(http.StatusOK, contentType, raw)
	var payload map[string]any
	_ = unmarshalJSON(raw, &payload)
	return usageFromMap(payload), nil
}

func handleAudioResponse(c *gin.Context, resp *http.Response, responseFormat string) (any, *types.NewAPIError) {
	defer resp.Body.Close()
	raw, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, types.NewOpenAIError(err, types.ErrorCodeReadResponseBodyFailed, http.StatusInternalServerError)
	}
	contentType := "application/json"
	if responseFormat == "text" || responseFormat == "srt" || responseFormat == "vtt" {
		contentType = "text/plain"
	} else {
		raw = common.RewriteResultURLsJSON(raw)
	}
	c.Data(http.StatusOK, contentType, raw)
	usage := &dto.Usage{PromptTokens: 1, TotalTokens: 1}
	var payload map[string]any
	if unmarshalJSON(raw, &payload) == nil {
		if duration, ok := payload["duration"].(float64); ok && duration > 0 {
			tokens := common.QuotaFromFloat(duration)
			if tokens < 1 {
				tokens = 1
			}
			usage.PromptTokens = tokens
			usage.TotalTokens = tokens
		}
	}
	return usage, nil
}

func (a *Adaptor) handleTranslateStream(c *gin.Context, resp *http.Response, info *relaycommon.RelayInfo) (any, *types.NewAPIError) {
	if resp != nil && resp.Body != nil {
		_, _ = io.Copy(io.Discard, resp.Body)
		_ = resp.Body.Close()
	}
	helper.SetEventStreamHeaders(c)
	c.Status(http.StatusOK)
	writePing := func() error {
		if _, err := c.Writer.Write([]byte(": ping\n\n")); err != nil {
			return err
		}
		if flusher, ok := c.Writer.(http.Flusher); ok {
			flusher.Flush()
		}
		return nil
	}
	if err := writePing(); err != nil {
		return nil, types.NewOpenAIError(err, types.ErrorCodeBadResponse, http.StatusInternalServerError)
	}
	lastPing := time.Now()
	finished, err := pollTask(c.Request.Context(), c, info, a.taskID, func() error {
		if time.Since(lastPing) >= pingInterval {
			lastPing = time.Now()
			return writePing()
		}
		return writePing()
	})
	if err != nil {
		_ = helper.StringData(c, string(openaiErrorBody(SanitizeErrorMessage(err.Error()))))
		helper.Done(c)
		return nil, types.NewOpenAIError(fmt.Errorf("%s", SanitizeErrorMessage(err.Error())), types.ErrorCodeBadResponse, http.StatusBadGateway)
	}
	body, convErr := chatPayload(finished, info.OriginModelName)
	if convErr != nil {
		return nil, types.NewOpenAIError(convErr, types.ErrorCodeBadResponseBody, http.StatusBadGateway)
	}
	var completion map[string]any
	_ = unmarshalJSON(body, &completion)
	chunk := map[string]any{
		"id":      completion["id"],
		"object":  "chat.completion.chunk",
		"created": completion["created"],
		"model":   completion["model"],
		"choices": []any{},
	}
	if choices, ok := completion["choices"].([]any); ok && len(choices) > 0 {
		choice, _ := choices[0].(map[string]any)
		content := ""
		if choice != nil {
			if message, ok := choice["message"].(map[string]any); ok {
				content, _ = message["content"].(string)
			}
		}
		chunk["choices"] = []any{
			map[string]any{
				"index": 0,
				"delta": map[string]any{
					"role":    "assistant",
					"content": content,
				},
				"finish_reason": "stop",
			},
		}
	}
	encoded, _ := marshalJSON(chunk)
	_ = helper.StringData(c, string(encoded))
	helper.Done(c)
	return usageFromMap(completion), nil
}

func usageFromMap(payload map[string]any) *dto.Usage {
	usage := &dto.Usage{PromptTokens: 1, TotalTokens: 1}
	if payload == nil {
		return usage
	}
	raw, ok := payload["usage"].(map[string]any)
	if !ok {
		return usage
	}
	usage.PromptTokens = intFromAny(raw["prompt_tokens"])
	usage.CompletionTokens = intFromAny(raw["completion_tokens"])
	usage.TotalTokens = intFromAny(raw["total_tokens"])
	if usage.TotalTokens == 0 {
		usage.TotalTokens = usage.PromptTokens + usage.CompletionTokens
	}
	if usage.TotalTokens == 0 {
		usage.PromptTokens = 1
		usage.TotalTokens = 1
	}
	return usage
}

func intFromAny(value any) int {
	switch typed := value.(type) {
	case float64:
		return int(typed)
	case int:
		return typed
	default:
		return 0
	}
}

// srtToVTT converts SubRip subtitles to WebVTT. The upstream is asked for srt
// when the caller wants vtt, because srt results include the media duration.
func srtToVTT(srt string) string {
	text := strings.ReplaceAll(srt, "\r\n", "\n")
	lines := strings.Split(text, "\n")
	for i, line := range lines {
		if strings.Contains(line, "-->") {
			lines[i] = strings.ReplaceAll(line, ",", ".")
		}
	}
	body := strings.TrimLeft(strings.Join(lines, "\n"), "\n")
	if strings.HasPrefix(body, "WEBVTT") {
		return body
	}
	return "WEBVTT" + "\n\n" + body
}
