package xingjian

import (
	"encoding/base64"
	"errors"
	"fmt"
	"io"
	"math"
	"mime"
	"net"
	"net/http"
	"net/url"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/relay/channel"
	relaycommon "github.com/QuantumNous/new-api/relay/common"
	relayconstant "github.com/QuantumNous/new-api/relay/constant"
	"github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/QuantumNous/new-api/relaykit/types"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/service/capability"

	"github.com/gin-gonic/gin"
)

type Adaptor struct {
	taskID         string
	responseFormat string
	language       string
}

func (a *Adaptor) Init(info *relaycommon.RelayInfo) {}

func (a *Adaptor) GetRequestURL(info *relaycommon.RelayInfo) (string, error) {
	base := strings.TrimRight(info.ChannelBaseUrl, "/")
	if base == "" {
		base = "https://nova.miaojiang.ai"
	}
	if info.RelayMode == relayconstant.RelayModeModerations {
		return base + pathModerations, nil
	}
	return base + pathTasks, nil
}

func (a *Adaptor) SetupRequestHeader(c *gin.Context, req *http.Header, info *relaycommon.RelayInfo) error {
	channel.SetupApiRequestHeader(info, c, req)
	req.Set("Authorization", "Bearer "+info.ApiKey)
	req.Set("Content-Type", "application/json")
	return nil
}

func (a *Adaptor) ConvertOpenAIRequest(c *gin.Context, info *relaycommon.RelayInfo, request *dto.GeneralOpenAIRequest) (any, error) {
	if request == nil {
		return nil, errors.New("request is nil")
	}
	switch info.RelayMode {
	case relayconstant.RelayModeModerations:
		return convertModerationRequest(c, info, request)
	case relayconstant.RelayModeChatCompletions:
		return convertTranslateRequest(info, request)
	default:
		return nil, fmt.Errorf("unsupported relay mode for xingjian: %d", info.RelayMode)
	}
}

func convertModerationRequest(c *gin.Context, info *relaycommon.RelayInfo, request *dto.GeneralOpenAIRequest) (any, error) {
	payload := map[string]any{
		"model": info.UpstreamModelName,
		"input": request.Input,
	}
	if payload["model"] == "" {
		payload["model"] = request.Model
	}
	storage, err := common.GetBodyStorage(c)
	if err == nil {
		if raw, readErr := storage.Bytes(); readErr == nil {
			var original map[string]any
			if unmarshalJSON(raw, &original) == nil {
				if checks, ok := original["checks"]; ok {
					payload["checks"] = checks
				}
			}
		}
	}
	return payload, nil
}

func convertTranslateRequest(info *relaycommon.RelayInfo, request *dto.GeneralOpenAIRequest) (any, error) {
	modelName := info.UpstreamModelName
	if modelName == "" {
		modelName = request.Model
	}
	if modelName != ModelAudioSubtitlesTranslate && request.Model != ModelAudioSubtitlesTranslate {
		return nil, fmt.Errorf("model %s is not supported on chat completions", request.Model)
	}
	if len(request.Messages) == 0 {
		return nil, errors.New("field messages is required")
	}
	messages := make([]map[string]any, 0, len(request.Messages))
	for _, message := range request.Messages {
		item := map[string]any{"role": message.Role}
		content := message.StringContent()
		var parsed any
		if strings.HasPrefix(strings.TrimSpace(content), "{") && unmarshalJSON([]byte(content), &parsed) == nil {
			item["content"] = normalizeTranslateContent(parsed)
		} else if message.Content != nil {
			item["content"] = normalizeTranslateContent(message.Content)
		} else {
			item["content"] = content
		}
		messages = append(messages, item)
	}
	return map[string]any{
		"model": ModelAudioSubtitlesTranslate,
		"params": map[string]any{
			"messages": messages,
		},
	}, nil
}

func (a *Adaptor) ConvertRerankRequest(c *gin.Context, relayMode int, request dto.RerankRequest) (any, error) {
	return nil, errors.New("not implemented")
}

func (a *Adaptor) ConvertEmbeddingRequest(c *gin.Context, info *relaycommon.RelayInfo, request dto.EmbeddingRequest) (any, error) {
	return nil, errors.New("not implemented")
}

func (a *Adaptor) ConvertAudioRequest(c *gin.Context, info *relaycommon.RelayInfo, request dto.AudioRequest) (io.Reader, error) {
	if info.RelayMode != relayconstant.RelayModeAudioTranscription {
		return nil, errors.New("only audio transcriptions are supported")
	}
	modelName := info.UpstreamModelName
	if modelName == "" {
		modelName = request.Model
	}
	if modelName != ModelAudioSubtitlesASR && modelName != ModelAudioSubtitlesAuto {
		return nil, fmt.Errorf("model %s is not supported on audio transcriptions", request.Model)
	}
	input, err := readAudioInput(c, request)
	if err != nil {
		return nil, err
	}
	language := input.language
	a.responseFormat = request.ResponseFormat
	if a.responseFormat == "" && isJSONRequest(c) {
		storage, storageErr := common.GetBodyStorage(c)
		if storageErr == nil {
			if raw, readErr := storage.Bytes(); readErr == nil {
				var payload map[string]any
				if unmarshalJSON(raw, &payload) == nil {
					if format, ok := payload["response_format"].(string); ok {
						a.responseFormat = strings.TrimSpace(format)
					}
				}
			}
		}
	}
	if a.responseFormat == "" {
		a.responseFormat = "json"
	}
	a.language = language
	// text and vtt results carry no duration, so ask for a format that does
	// and convert the result back to the format the caller asked for.
	upstreamFormat := a.responseFormat
	switch a.responseFormat {
	case "text":
		upstreamFormat = "json"
	case "vtt":
		upstreamFormat = "srt"
	}
	params := map[string]any{
		"response_format": upstreamFormat,
	}
	if input.audioURL != "" {
		params["audio_url"] = input.audioURL
	} else {
		params["file"] = input.dataURL
	}
	if language != "" {
		params["language"] = language
	}
	body, err := marshalJSON(map[string]any{
		"model":  modelName,
		"params": params,
	})
	if err != nil {
		return nil, err
	}
	return strings.NewReader(string(body)), nil
}

// audioInput is the resolved audio source: either an uploaded file (data URL)
// or a public audio_url. Exactly one must be provided.
type audioInput struct {
	dataURL  string
	audioURL string
	language string
}

func isJSONRequest(c *gin.Context) bool {
	mediaType, _, err := mime.ParseMediaType(c.GetHeader("Content-Type"))
	if err != nil {
		return false
	}
	return mediaType == "application/json" || strings.HasSuffix(mediaType, "+json")
}

func validateAudioURL(raw string) (string, error) {
	value := strings.TrimSpace(raw)
	parsed, err := url.Parse(value)
	if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") || parsed.Hostname() == "" {
		return "", errors.New("audio_url must be a public http(s) URL")
	}
	host := strings.ToLower(parsed.Hostname())
	if host == "localhost" || strings.HasSuffix(host, ".localhost") || strings.HasSuffix(host, ".local") || strings.HasSuffix(host, ".internal") {
		return "", errors.New("audio_url must be a public http(s) URL")
	}
	if ip := net.ParseIP(host); ip != nil && (ip.IsLoopback() || ip.IsPrivate() || ip.IsUnspecified() || ip.IsLinkLocalUnicast() || ip.IsLinkLocalMulticast()) {
		return "", errors.New("audio_url must be a public http(s) URL")
	}
	return value, nil
}

func readJSONAudioInput(c *gin.Context) (audioInput, error) {
	var input audioInput
	storage, err := common.GetBodyStorage(c)
	if err != nil {
		return input, fmt.Errorf("failed to read request body: %w", err)
	}
	raw, err := storage.Bytes()
	if err != nil {
		return input, fmt.Errorf("failed to read request body: %w", err)
	}
	var payload map[string]any
	if err := unmarshalJSON(raw, &payload); err != nil {
		return input, errors.New("request body must be a JSON object")
	}
	if language, ok := payload["language"].(string); ok {
		input.language = strings.TrimSpace(language)
	}
	audioURL, _ := payload["audio_url"].(string)
	if strings.TrimSpace(audioURL) == "" {
		return input, errors.New("audio_url is required for JSON requests; upload a file with multipart/form-data instead")
	}
	if file, ok := payload["file"].(string); ok && strings.TrimSpace(file) != "" {
		return input, errors.New("provide either file or audio_url, not both")
	}
	input.audioURL, err = validateAudioURL(audioURL)
	return input, err
}

func audioDataURL(c *gin.Context, request dto.AudioRequest) (string, string, error) {
	input, err := readAudioInput(c, request)
	return input.dataURL, input.language, err
}

func readAudioInput(c *gin.Context, request dto.AudioRequest) (audioInput, error) {
	if isJSONRequest(c) {
		return readJSONAudioInput(c)
	}
	var input audioInput
	form, err := common.ParseMultipartFormReusable(c)
	if err != nil {
		return input, fmt.Errorf("failed to parse audio upload: %w", err)
	}
	language := ""
	if values := form.Value["language"]; len(values) > 0 {
		language = values[0]
	} else if len(request.Language) > 0 {
		_ = unmarshalJSON(request.Language, &language)
		if language == "" {
			language = strings.Trim(string(request.Language), `"`)
		}
	}
	input.language = language
	files := form.File["file"]
	audioURL := ""
	if values := form.Value["audio_url"]; len(values) > 0 {
		audioURL = strings.TrimSpace(values[0])
	}
	if len(files) > 0 && audioURL != "" {
		return input, errors.New("provide either file or audio_url, not both")
	}
	if len(files) == 0 {
		if audioURL == "" {
			return input, errors.New("file or audio_url is required")
		}
		input.audioURL, err = validateAudioURL(audioURL)
		return input, err
	}
	file, err := files[0].Open()
	if err != nil {
		return input, err
	}
	defer file.Close()
	data, err := io.ReadAll(file)
	if err != nil {
		return input, err
	}
	mimeType := detectAudioMediaMIME(files[0].Filename, files[0].Header.Get("Content-Type"), data)
	input.dataURL = "data:" + mimeType + ";base64," + base64.StdEncoding.EncodeToString(data)
	return input, nil
}

func (a *Adaptor) ConvertImageRequest(c *gin.Context, info *relaycommon.RelayInfo, request dto.ImageRequest) (any, error) {
	if info.RelayMode != relayconstant.RelayModeImagesEdits {
		return nil, errors.New("only image edits are supported")
	}
	modelName := info.UpstreamModelName
	if modelName == "" {
		modelName = request.Model
	}
	if modelName != ModelImageRemoveWatermark {
		return nil, fmt.Errorf("model %s is not supported on image edits", request.Model)
	}
	dataURL, err := imageDataURL(c, request)
	if err != nil {
		return nil, types.NewError(err, types.ErrorCodeInvalidRequest, types.ErrOptionWithSkipRetry())
	}
	a.responseFormat = request.ResponseFormat
	return map[string]any{
		"model": ModelImageRemoveWatermark,
		"params": map[string]any{
			"image": dataURL,
		},
	}, nil
}

func imageDataURL(c *gin.Context, request dto.ImageRequest) (string, error) {
	if strings.Contains(c.Request.Header.Get("Content-Type"), "multipart/form-data") {
		form, err := common.ParseMultipartFormReusable(c)
		if err != nil {
			return "", fmt.Errorf("failed to parse image upload: %w", err)
		}
		files := form.File["image"]
		if len(files) == 0 {
			files = form.File["image[]"]
		}
		if len(files) > 0 {
			file, err := files[0].Open()
			if err != nil {
				return "", err
			}
			defer file.Close()
			data, err := io.ReadAll(file)
			if err != nil {
				return "", err
			}
			mimeType := files[0].Header.Get("Content-Type")
			if mimeType == "" || !strings.HasPrefix(mimeType, "image/") {
				mimeType = http.DetectContentType(data)
			}
			if !strings.HasPrefix(mimeType, "image/") {
				mimeType = "image/png"
			}
			return "data:" + mimeType + ";base64," + base64.StdEncoding.EncodeToString(data), nil
		}
		if imageValue := c.Request.PostForm.Get("image"); imageValue != "" {
			return normalizeImageInput(imageValue)
		}
		if imageURL := c.Request.PostForm.Get("image_url"); imageURL != "" {
			return normalizeImageInput(imageURL)
		}
	}
	if len(request.Image) > 0 {
		var asString string
		if unmarshalJSON(request.Image, &asString) == nil && asString != "" {
			return normalizeImageInput(asString)
		}
		var asList []string
		if unmarshalJSON(request.Image, &asList) == nil && len(asList) > 0 {
			return normalizeImageInput(asList[0])
		}
	}
	if storage, err := common.GetBodyStorage(c); err == nil {
		if raw, readErr := storage.Bytes(); readErr == nil && len(raw) > 0 {
			var original map[string]any
			if unmarshalJSON(raw, &original) == nil {
				if imageURL, ok := original["image_url"].(string); ok && strings.TrimSpace(imageURL) != "" {
					return normalizeImageInput(imageURL)
				}
			}
		}
	}
	return "", errors.New("image is required")
}

func normalizeTranslateContent(value any) any {
	obj, ok := value.(map[string]any)
	if !ok || obj == nil {
		return value
	}
	if _, hasPlural := obj["target_languages"]; !hasPlural {
		if single, ok := obj["target_language"].(string); ok && strings.TrimSpace(single) != "" {
			obj["target_languages"] = []string{strings.TrimSpace(single)}
			delete(obj, "target_language")
		}
	}
	return obj
}

func detectAudioMediaMIME(filename, headerMIME string, data []byte) string {
	trimmed := strings.TrimSpace(strings.Split(headerMIME, ";")[0])
	if trimmed != "" && !strings.EqualFold(trimmed, "application/octet-stream") {
		return trimmed
	}
	switch strings.ToLower(filepath.Ext(strings.TrimSpace(filename))) {
	case ".wav":
		return "audio/wav"
	case ".mp3":
		return "audio/mpeg"
	case ".mp4", ".m4v":
		return "video/mp4"
	case ".mov":
		return "video/quicktime"
	case ".m4a":
		return "audio/mp4"
	case ".flac":
		return "audio/flac"
	case ".ogg", ".oga":
		return "audio/ogg"
	case ".webm":
		return "video/webm"
	case ".mkv":
		return "video/x-matroska"
	case ".aac":
		return "audio/aac"
	}
	if len(data) > 0 {
		detected := strings.TrimSpace(strings.Split(http.DetectContentType(data), ";")[0])
		if detected != "" && detected != "application/octet-stream" {
			return detected
		}
	}
	return "audio/mpeg"
}

func normalizeImageInput(value string) (string, error) {
	trimmed := strings.TrimSpace(value)
	if trimmed == "" {
		return "", errors.New("image is required")
	}
	if strings.HasPrefix(trimmed, "data:") {
		return trimmed, nil
	}
	if strings.HasPrefix(trimmed, "http://") || strings.HasPrefix(trimmed, "https://") {
		mimeType, data, err := service.GetImageFromUrl(trimmed)
		if err != nil {
			return "", err
		}
		if mimeType == "" || mimeType == "application/octet-stream" {
			mimeType = "image/png"
		}
		return "data:" + mimeType + ";base64," + data, nil
	}
	return "data:image/png;base64," + trimmed, nil
}

func (a *Adaptor) ConvertOpenAIResponsesRequest(c *gin.Context, info *relaycommon.RelayInfo, request dto.OpenAIResponsesRequest) (any, error) {
	return nil, errors.New("not implemented")
}

func (a *Adaptor) ConvertClaudeRequest(c *gin.Context, info *relaycommon.RelayInfo, request *dto.ClaudeRequest) (any, error) {
	return nil, errors.New("not implemented")
}

func (a *Adaptor) ConvertGeminiRequest(c *gin.Context, info *relaycommon.RelayInfo, request *dto.GeminiChatRequest) (any, error) {
	return nil, errors.New("not implemented")
}

func (a *Adaptor) DoRequest(c *gin.Context, info *relaycommon.RelayInfo, requestBody io.Reader) (any, error) {
	if info.RelayMode == relayconstant.RelayModeModerations {
		return channel.DoApiRequest(a, c, info, requestBody)
	}
	body, err := io.ReadAll(requestBody)
	if err != nil {
		return nil, err
	}
	envelope, raw, status, err := submitTask(c, info, body)
	if err != nil {
		if len(raw) > 0 {
			return syntheticJSONResponse(statusOrBadGateway(status), openaiErrorBody(SanitizeErrorMessage(err.Error()))), nil
		}
		return nil, err
	}
	a.taskID = envelope.ID
	if info.RelayMode == relayconstant.RelayModeChatCompletions && info.IsStream {
		pending, _ := marshalJSON(map[string]any{"id": envelope.ID, "status": envelope.Status})
		return syntheticJSONResponse(http.StatusOK, pending), nil
	}
	finished, pollErr := pollTask(c.Request.Context(), c, info, envelope.ID, nil)
	if pollErr != nil {
		statusCode := http.StatusBadGateway
		if strings.Contains(pollErr.Error(), "timed out") {
			statusCode = http.StatusGatewayTimeout
		}
		return syntheticJSONResponse(statusCode, openaiErrorBody(SanitizeErrorMessage(pollErr.Error()))), nil
	}
	settleAudioDuration(c, info, finished)
	sanitized, convErr := a.clientPayload(c, info, finished)
	if convErr != nil {
		if errors.Is(convErr, errEmptyAudioResult) {
			return syntheticJSONResponse(http.StatusUnprocessableEntity, openaiCodedErrorBody("empty_transcription", errEmptyAudioResult.Error())), nil
		}
		return syntheticJSONResponse(http.StatusBadGateway, openaiErrorBody(SanitizeErrorMessage(convErr.Error()))), nil
	}
	return syntheticJSONResponse(http.StatusOK, sanitized), nil
}

// settleAudioDuration settles audio-asr and audio-subtitles-auto on the media
// duration reported in the completed result. When the result has no duration,
// the duration measured before the charge was reserved is kept.
func settleAudioDuration(c *gin.Context, info *relaycommon.RelayInfo, envelope *taskEnvelope) {
	if info == nil || info.CapabilityBilling == nil || envelope == nil {
		return
	}
	snapshot := info.CapabilityBilling
	if snapshot.PublicID != "audio-asr" && snapshot.PublicID != "audio-subtitles-auto" {
		return
	}
	duration := 0.0
	if envelope.Result != nil {
		switch value := envelope.Result["duration"].(type) {
		case float64:
			duration = value
		case string:
			duration, _ = strconv.ParseFloat(strings.TrimSpace(value), 64)
		}
	}
	if duration <= 0 || math.IsNaN(duration) || math.IsInf(duration, 0) {
		logger.LogWarn(c, fmt.Sprintf("audio result for %s has no duration; settling on the measured duration %.0fs", snapshot.PublicID, snapshot.Seconds))
		return
	}
	snapshot.Seconds = capability.BillableMeasuredSeconds(duration)
}

func statusOrBadGateway(status int) int {
	if status >= 400 {
		return status
	}
	return http.StatusBadGateway
}

func openaiErrorBody(message string) []byte {
	return openaiCodedErrorBody("upstream_error", SanitizeErrorMessage(message))
}

func openaiCodedErrorBody(code, message string) []byte {
	body, _ := marshalJSON(map[string]any{
		"error": map[string]any{
			"message": message,
			"type":    "invalid_request_error",
			"code":    code,
		},
	})
	return body
}

func (a *Adaptor) DoResponse(c *gin.Context, resp *http.Response, info *relaycommon.RelayInfo) (any, *types.NewAPIError) {
	switch info.RelayMode {
	case relayconstant.RelayModeModerations:
		return handleModerationResponse(c, resp, info)
	case relayconstant.RelayModeImagesEdits:
		return handlePassthroughJSON(c, resp)
	case relayconstant.RelayModeAudioTranscription:
		return handleAudioResponse(c, resp, a.responseFormat)
	case relayconstant.RelayModeChatCompletions:
		if info.IsStream {
			return a.handleTranslateStream(c, resp, info)
		}
		return handlePassthroughJSON(c, resp)
	default:
		return nil, types.NewError(errors.New("unsupported response mode"), types.ErrorCodeBadResponse, types.ErrOptionWithSkipRetry())
	}
}

func (a *Adaptor) GetModelList() []string {
	return ModelList
}

func (a *Adaptor) GetChannelName() string {
	return ChannelName
}
