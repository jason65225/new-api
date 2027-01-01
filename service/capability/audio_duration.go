package capability

import (
	"context"
	"encoding/binary"
	"errors"
	"io"
	"math"
	"mime"
	"net/http"
	"net/url"
	"os"
	"path"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	relaycommon "github.com/QuantumNous/new-api/relay/common"
	"github.com/gin-gonic/gin"
)

// Audio capabilities are billed by the duration of the media the caller
// submits. The duration is measured here, never taken from request fields
// such as seconds or duration, which the caller controls.
const (
	audioProbeTimeout  = 20 * time.Second
	audioProbeMaxBytes = 16 << 20
	// Full-file fallback when the remote server ignores Range or the
	// header cannot be read. 500 MB matches the platform upload cap.
	audioFullDownloadMaxBytes = 500 << 20
	audioFullDownloadTimeout  = 90 * time.Second
	minAudioBillSeconds       = 1
)

var (
	ErrAudioInputMissing       = errors.New("file or audio_url is required")
	ErrAudioDurationUnknown    = errors.New("could not determine the duration of the submitted audio or video; upload a supported file (MP3, WAV, FLAC, M4A, MP4, MOV, WebM, OGG, AAC), or provide a public, directly downloadable audio_url")
	ErrSubtitleBodyUnreadable  = errors.New("could not read the request body; send a valid JSON body that includes cues")
	ErrAudioDurationTooLong    = errors.New("the audio or video is longer than 3600 seconds, which is the maximum for this capability")
	ErrSubtitleDurationUnknown = errors.New("could not determine the subtitle duration; cues must contain a positive end_ms")
	ErrSubtitleDurationTooLong = errors.New("the subtitle timeline is longer than 3600 seconds, which is the maximum for this capability")
	ErrVideoInputMissing       = errors.New("video_url is required")
	ErrVideoDurationUnknown    = errors.New("could not determine the duration of the submitted video; provide a public, directly downloadable video_url (MP4, MOV, or WebM)")
	ErrVideoDurationTooLong    = errors.New("the video is longer than 3600 seconds, which is the maximum for this capability")
)

// VideoDurationErrorMessage returns a user-facing message for video duration errors.
func VideoDurationErrorMessage(err error) string {
	switch {
	case err == nil:
		return ""
	case errors.Is(err, ErrVideoInputMissing),
		errors.Is(err, ErrVideoDurationUnknown),
		errors.Is(err, ErrVideoDurationTooLong):
		return err.Error()
	}
	return ""
}

// IsVideoDurationCapability reports whether a capability is a per-second video
// capability billed by the measured duration of the submitted video.
func IsVideoDurationCapability(capability *model.Capability) bool {
	if capability == nil {
		return false
	}
	return strings.EqualFold(strings.TrimSpace(capability.Category), "video") &&
		capability.BillingMode == model.CapabilityBillingPerSecond
}

// IsVideoDurationPublicID reports whether a public capability ID is one of the
// per-second video capabilities whose billed seconds come from source probing.
func IsVideoDurationPublicID(publicID string) bool {
	switch strings.TrimSpace(publicID) {
	case "video-watermark-remove", "video-watermark-remove-audit", "video-watermark-remove-vsr", "video-upscale":
		return true
	default:
		return false
	}
}

func resolveVideoBillingSeconds(c *gin.Context, payload map[string]any) (float64, error) {
	if c == nil || c.Request == nil {
		return 0, ErrVideoDurationUnknown
	}
	videoURL := videoURLFromPayload(payload)
	if videoURL == "" {
		return 0, ErrVideoInputMissing
	}
	parsed, err := url.Parse(videoURL)
	if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") || parsed.Host == "" {
		return 0, ErrVideoDurationUnknown
	}
	seconds, err := ProbeRemoteMediaDuration(c.Request.Context(), videoURL)
	if err != nil || seconds <= 0 {
		seconds, err = ProbeRemoteMediaDurationFull(c.Request.Context(), videoURL)
	}
	if err != nil || seconds <= 0 {
		return 0, ErrVideoDurationUnknown
	}
	rounded, err := billableMeasuredSeconds(seconds, ErrVideoDurationTooLong)
	if err != nil {
		if seconds > float64(relaycommon.MaxTaskDurationSeconds) {
			return 0, ErrVideoDurationTooLong
		}
		return 0, ErrVideoDurationUnknown
	}
	return rounded, nil
}

// AudioDurationErrorMessage returns a user-facing message for audio duration errors.
func AudioDurationErrorMessage(err error) string {
	switch {
	case err == nil:
		return ""
	case errors.Is(err, ErrAudioInputMissing),
		errors.Is(err, ErrAudioDurationUnknown),
		errors.Is(err, ErrAudioDurationTooLong),
		errors.Is(err, ErrSubtitleDurationUnknown),
		errors.Is(err, ErrSubtitleBodyUnreadable),
		errors.Is(err, ErrSubtitleDurationTooLong):
		return err.Error()
	}
	return ""
}

func isAudioMediaCapability(publicID string) bool {
	return publicID == "audio-asr" || publicID == "audio-subtitles-auto"
}

func isSubtitleTranslateCapability(publicID string) bool {
	return publicID == "audio-subtitles-translate"
}

// IsAudioDurationCapability reports whether a capability is billed by a
// duration measured from the submitted media or subtitle timeline.
func IsAudioDurationCapability(publicID string) bool {
	publicID = strings.TrimSpace(publicID)
	return isAudioMediaCapability(publicID) || isSubtitleTranslateCapability(publicID)
}

// billableMeasuredSeconds rounds a measured duration up to whole seconds,
// charges at least one second, and rejects durations above the cap.
func billableMeasuredSeconds(seconds float64, tooLong error) (float64, error) {
	if seconds <= 0 || math.IsNaN(seconds) || math.IsInf(seconds, 0) {
		return 0, tooLong
	}
	rounded := math.Ceil(seconds - 1e-6)
	if rounded < minAudioBillSeconds {
		rounded = minAudioBillSeconds
	}
	if rounded > float64(relaycommon.MaxTaskDurationSeconds) {
		return 0, tooLong
	}
	return rounded, nil
}

// BillableMeasuredSeconds is used when settling on a measured duration.
func BillableMeasuredSeconds(seconds float64) float64 {
	rounded, err := billableMeasuredSeconds(seconds, ErrAudioDurationTooLong)
	if err != nil {
		if seconds > float64(relaycommon.MaxTaskDurationSeconds) {
			return float64(relaycommon.MaxTaskDurationSeconds)
		}
		return minAudioBillSeconds
	}
	return rounded
}

func resolveAudioBillingSeconds(c *gin.Context, capability *model.Capability, payload map[string]any) (float64, error) {
	if capability == nil {
		return 0, ErrAudioDurationUnknown
	}
	if isSubtitleTranslateCapability(capability.PublicID) {
		seconds, err := subtitleTimelineSeconds(payload)
		if err != nil {
			return 0, err
		}
		rounded, err := billableMeasuredSeconds(seconds, ErrSubtitleDurationTooLong)
		if err != nil {
			if errors.Is(err, ErrSubtitleDurationTooLong) && seconds > 0 {
				return 0, err
			}
			return 0, ErrSubtitleDurationUnknown
		}
		return rounded, nil
	}
	seconds, err := measureSubmittedAudioSeconds(c, payload)
	if err != nil {
		return 0, err
	}
	rounded, err := billableMeasuredSeconds(seconds, ErrAudioDurationTooLong)
	if err != nil {
		if seconds > float64(relaycommon.MaxTaskDurationSeconds) {
			return 0, ErrAudioDurationTooLong
		}
		return 0, ErrAudioDurationUnknown
	}
	return rounded, nil
}

func measureSubmittedAudioSeconds(c *gin.Context, payload map[string]any) (float64, error) {
	if c == nil || c.Request == nil {
		return 0, ErrAudioDurationUnknown
	}
	mediaType, _, _ := mime.ParseMediaType(c.GetHeader("Content-Type"))
	if strings.HasPrefix(mediaType, "multipart/") {
		form, err := common.ParseMultipartFormReusable(c)
		if err != nil {
			return 0, ErrAudioDurationUnknown
		}
		if files := form.File["file"]; len(files) > 0 {
			file, err := files[0].Open()
			if err != nil {
				return 0, ErrAudioDurationUnknown
			}
			defer file.Close()
			seconds, err := mediaDurationSeconds(file, files[0].Filename)
			if err != nil || seconds <= 0 {
				return 0, ErrAudioDurationUnknown
			}
			return seconds, nil
		}
	}
	audioURL, _ := payload["audio_url"].(string)
	audioURL = strings.TrimSpace(audioURL)
	if audioURL == "" {
		return 0, ErrAudioInputMissing
	}
	parsed, err := url.Parse(audioURL)
	if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") || parsed.Host == "" {
		return 0, ErrAudioDurationUnknown
	}
	seconds, err := ProbeRemoteMediaDuration(c.Request.Context(), audioURL)
	if err != nil || seconds <= 0 {
		seconds, err = ProbeRemoteMediaDurationFull(c.Request.Context(), audioURL)
	}
	if err != nil || seconds <= 0 {
		return 0, ErrAudioDurationUnknown
	}
	return seconds, nil
}

// ProbeRemoteMediaDurationFull downloads the remote file sequentially, up to
// audioFullDownloadMaxBytes, and measures its duration from the saved copy.
// It uses the same SSRF-safe client as the Range probe.
func ProbeRemoteMediaDurationFull(ctx context.Context, mediaURL string) (float64, error) {
	ctx, cancel := context.WithTimeout(ctx, audioFullDownloadTimeout)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, mediaURL, nil)
	if err != nil {
		return 0, err
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (compatible; NoctoProbe/1.0)")
	base := probeHTTPClient()
	client := *base
	client.Timeout = audioFullDownloadTimeout
	resp, err := client.Do(req)
	if err != nil {
		return 0, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK && resp.StatusCode != http.StatusPartialContent {
		return 0, errors.New("unexpected status")
	}
	if resp.ContentLength > audioFullDownloadMaxBytes {
		return 0, errors.New("media exceeds download limit")
	}
	tmp, err := os.CreateTemp("", "nocto-audio-probe-*")
	if err != nil {
		return 0, err
	}
	defer os.Remove(tmp.Name())
	defer tmp.Close()
	written, err := io.Copy(tmp, io.LimitReader(resp.Body, audioFullDownloadMaxBytes+1))
	if err != nil {
		return 0, err
	}
	if written > audioFullDownloadMaxBytes || written < 4 {
		return 0, errors.New("media exceeds download limit or is too short")
	}
	if _, err := tmp.Seek(0, io.SeekStart); err != nil {
		return 0, err
	}
	name := ""
	if parsed, err := url.Parse(mediaURL); err == nil {
		name = path.Base(parsed.Path)
	}
	return mediaDurationSeconds(tmp, name)
}

// ProbeRemoteMediaDuration reads container metadata of a remote audio or video
// file over HTTP Range requests and returns its duration in seconds.
func ProbeRemoteMediaDuration(ctx context.Context, mediaURL string) (float64, error) {
	ctx, cancel := context.WithTimeout(ctx, audioProbeTimeout)
	defer cancel()
	reader := &httpRangeReader{ctx: ctx, client: probeHTTPClient(), url: mediaURL, blocks: map[int64][]byte{}, rangeable: true}
	name := ""
	if parsed, err := url.Parse(mediaURL); err == nil {
		name = path.Base(parsed.Path)
	}
	return mediaDurationSeconds(reader, name)
}

func mediaDurationSeconds(reader io.ReadSeeker, name string) (float64, error) {
	if _, err := reader.Seek(0, io.SeekStart); err != nil {
		return 0, err
	}
	head := make([]byte, 16)
	n, err := io.ReadFull(reader, head)
	if err != nil && n < 4 {
		return 0, errors.New("media header is too short")
	}
	head = head[:n]
	kind := detectMediaKind(head, name)
	if _, err := reader.Seek(0, io.SeekStart); err != nil {
		return 0, err
	}
	switch kind {
	case "webm":
		return webmDurationSeconds(reader)
	case "mp4":
		return common.GetAudioDuration(context.Background(), reader, ".mp4")
	case "":
		return 0, errors.New("unsupported media format")
	default:
		return common.GetAudioDuration(context.Background(), reader, kind)
	}
}

func detectMediaKind(head []byte, name string) string {
	switch {
	case len(head) >= 4 && binary.BigEndian.Uint32(head[:4]) == 0x1A45DFA3:
		return "webm"
	case len(head) >= 8 && isMP4Box(string(head[4:8])):
		return "mp4"
	case len(head) >= 3 && string(head[:3]) == "ID3":
		return ".mp3"
	case len(head) >= 12 && string(head[:4]) == "RIFF" && string(head[8:12]) == "WAVE":
		return ".wav"
	case len(head) >= 4 && string(head[:4]) == "fLaC":
		return ".flac"
	case len(head) >= 4 && string(head[:4]) == "OggS":
		return ".ogg"
	case len(head) >= 12 && string(head[:4]) == "FORM" && (string(head[8:12]) == "AIFF" || string(head[8:12]) == "AIFC"):
		return ".aiff"
	case len(head) >= 2 && head[0] == 0xFF && head[1]&0xF6 == 0xF0:
		return ".aac"
	case len(head) >= 2 && head[0] == 0xFF && head[1]&0xE0 == 0xE0:
		return ".mp3"
	}
	switch strings.ToLower(path.Ext(name)) {
	case ".mp3", ".wav", ".flac", ".m4a", ".ogg", ".oga", ".opus", ".aac", ".aiff", ".aif":
		return strings.ToLower(path.Ext(name))
	case ".mp4", ".mov", ".m4v":
		return "mp4"
	case ".webm", ".mkv":
		return "webm"
	}
	return ""
}

func isMP4Box(box string) bool {
	switch box {
	case "ftyp", "moov", "mdat", "free", "wide", "skip":
		return true
	}
	return false
}

func webmDurationSeconds(reader io.ReadSeeker) (float64, error) {
	data, err := io.ReadAll(io.LimitReader(reader, audioProbeMaxBytes))
	if err != nil && len(data) == 0 {
		return 0, err
	}
	for _, top := range ebmlChildren(data, 0, len(data)) {
		if top.id != 0x18538067 {
			continue
		}
		for _, seg := range ebmlChildren(data, top.dataStart, top.dataEnd) {
			if seg.id != 0x1549A966 {
				continue
			}
			scale := 1000000.0
			duration := 0.0
			for _, field := range ebmlChildren(data, seg.dataStart, seg.dataEnd) {
				switch field.id {
				case 0x2AD7B1:
					if v := ebmlUint(data, field); v > 0 {
						scale = float64(v)
					}
				case 0x4489:
					duration = ebmlFloat(data, field)
				}
			}
			if duration > 0 {
				return duration * scale / 1e9, nil
			}
		}
	}
	return 0, errors.New("webm duration not found")
}

func ebmlFloat(data []byte, e ebmlElem) float64 {
	size := e.dataEnd - e.dataStart
	if e.dataStart < 0 || e.dataEnd > len(data) {
		return 0
	}
	switch size {
	case 4:
		return float64(math.Float32frombits(binary.BigEndian.Uint32(data[e.dataStart:e.dataEnd])))
	case 8:
		return math.Float64frombits(binary.BigEndian.Uint64(data[e.dataStart:e.dataEnd]))
	}
	return 0
}

// subtitleTimelineSeconds returns the largest cue end_ms, in seconds, from the
// last user message, which is the subtitle content forwarded for translation.
func subtitleTimelineSeconds(payload map[string]any) (float64, error) {
	messages, _ := payload["messages"].([]any)
	var content any
	found := false
	for _, item := range messages {
		message, _ := item.(map[string]any)
		if message == nil {
			continue
		}
		role, _ := message["role"].(string)
		if strings.EqualFold(strings.TrimSpace(role), "user") {
			content = message["content"]
			found = true
		}
	}
	if !found {
		return 0, ErrSubtitleDurationUnknown
	}
	obj := translateContentObject(content)
	if obj == nil {
		return 0, ErrSubtitleDurationUnknown
	}
	cues, _ := obj["cues"].([]any)
	maxEnd := 0.0
	for _, item := range cues {
		cue, _ := item.(map[string]any)
		if cue == nil {
			continue
		}
		if end := numberFromAny(cue["end_ms"]); end > maxEnd {
			maxEnd = end
		}
	}
	if maxEnd <= 0 {
		return 0, ErrSubtitleDurationUnknown
	}
	return maxEnd / 1000, nil
}

func translateContentObject(content any) map[string]any {
	switch typed := content.(type) {
	case map[string]any:
		return typed
	case string:
		return parseJSONObject(typed)
	case []any:
		var text strings.Builder
		for _, part := range typed {
			switch p := part.(type) {
			case string:
				text.WriteString(p)
			case map[string]any:
				if s, ok := p["text"].(string); ok {
					text.WriteString(s)
				}
			}
		}
		return parseJSONObject(text.String())
	}
	return nil
}

func parseJSONObject(text string) map[string]any {
	text = strings.TrimSpace(text)
	if !strings.HasPrefix(text, "{") {
		return nil
	}
	var obj map[string]any
	if err := common.Unmarshal([]byte(text), &obj); err != nil {
		return nil
	}
	return obj
}
