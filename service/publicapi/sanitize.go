package publicapi

import (
	"net/url"
	"regexp"
	"strconv"
	"strings"

	"github.com/QuantumNous/new-api/common"
)

var (
	requiredParamPattern = regexp.MustCompile(`(?i)\b([a-z][a-z0-9_]*)\s+is required\b`)
	missingParamPattern  = regexp.MustCompile(`(?i)missing required parameter:\s*([a-z][a-z0-9_]*)`)
	moneyPattern         = regexp.MustCompile(`[＄$]\s*([0-9]+(?:\.[0-9]+)?)`)
	stackPattern         = regexp.MustCompile(`(?i)(\.js:\d+|\.go:\d+|plugin\s+\S+@\d)`)
	internalWordPattern  = regexp.MustCompile(`(?i)\b(upstream|channel|group|quota)\b`)
)

var leakTokens = []string{
	"xingjian", "星鉴", "星鑑", "miaojiang", "aiaipic", "aiaibase", "nova.miaojiang",
}

var leakHosts = []string{
	"miaojiang", "aiaipic", "aiaibase", "xingjian",
}

var dropKeys = map[string]struct{}{
	"internal_video_id": {}, "upstream": {}, "upstream_task_id": {}, "upstream_id": {},
	"build_commit": {}, "deployment_id": {}, "provider_specific_fields": {},
	"model_version": {}, "image_hits": {}, "reasons": {}, "channel": {},
	"channel_id": {}, "channel_name": {}, "sku": {}, "sku_match_key": {}, "sku_prices": {},
	"plugin": {}, "plugin_version": {},
}

var resultURLKeys = map[string]struct{}{
	"url": {}, "video_url": {}, "audio_url": {}, "image_url": {}, "result_url": {},
	"output_url": {}, "download_url": {}, "file_url": {}, "subtitle_url": {},
}

func ContainsLeak(message string) bool {
	lower := strings.ToLower(message)
	for _, token := range leakTokens {
		if strings.Contains(lower, token) || strings.Contains(message, token) {
			return true
		}
	}
	if internalWordPattern.MatchString(message) {
		return true
	}
	if strings.Contains(lower, "xj/") || stackPattern.MatchString(message) {
		return true
	}
	if strings.Contains(lower, "titan") && (strings.Contains(lower, "http") || strings.Contains(lower, "host")) {
		return true
	}
	return hostLeaks(message)
}

func hostLeaks(message string) bool {
	lower := strings.ToLower(message)
	for _, host := range leakHosts {
		if strings.Contains(lower, host) {
			return true
		}
	}
	return false
}

func ExtractRequiredParam(message string) string {
	if match := missingParamPattern.FindStringSubmatch(message); len(match) == 2 {
		return match[1]
	}
	if match := requiredParamPattern.FindStringSubmatch(message); len(match) == 2 {
		return match[1]
	}
	return ""
}

func ParseHoldAmounts(message string) (need string, remain string, ok bool) {
	matches := moneyPattern.FindAllStringSubmatch(message, -1)
	if len(matches) < 2 {
		return "", "", false
	}
	remainRaw, needRaw := matches[0][1], matches[1][1]
	lower := strings.ToLower(message)
	needAt := strings.Index(lower, "need")
	remainAt := strings.Index(lower, "remain")
	if needAt >= 0 && remainAt >= 0 && needAt < remainAt {
		needRaw, remainRaw = matches[0][1], matches[1][1]
	}
	needValue, needErr := strconv.ParseFloat(needRaw, 64)
	remainValue, remainErr := strconv.ParseFloat(remainRaw, 64)
	if needErr != nil || remainErr != nil {
		return "", "", false
	}
	return FormatUSD(needValue), FormatUSD(remainValue), true
}

// SanitizeSuccess walks a decoded JSON value and removes vendor fields,
// leaky hosts, and result URLs that are not served by the download proxy.
func SanitizeSuccess(value any, publicModel string) any {
	rewritten := common.RewriteResultURLs(value)
	return sanitizeValue(rewritten, "", publicModel)
}

func sanitizeValue(value any, key string, publicModel string) any {
	switch typed := value.(type) {
	case map[string]any:
		cleaned := make(map[string]any, len(typed))
		for childKey, item := range typed {
			if _, drop := dropKeys[strings.ToLower(childKey)]; drop {
				continue
			}
			sanitized := sanitizeValue(item, childKey, publicModel)
			if sanitized == nil {
				continue
			}
			cleaned[childKey] = sanitized
		}
		if publicModel != "" {
			if model, ok := cleaned["model"].(string); ok && looksInternalModel(model) {
				cleaned["model"] = publicModel
			}
		}
		return cleaned
	case []any:
		cleaned := make([]any, 0, len(typed))
		for _, item := range typed {
			sanitized := sanitizeValue(item, key, publicModel)
			if sanitized == nil {
				continue
			}
			cleaned = append(cleaned, sanitized)
		}
		return cleaned
	case string:
		return sanitizeString(typed, key)
	default:
		return value
	}
}

func sanitizeString(value, key string) any {
	if key == "id" && strings.Contains(strings.ToLower(value), "xj/") {
		return nil
	}
	if !strings.HasPrefix(value, "http://") && !strings.HasPrefix(value, "https://") {
		if (key == "message" || key == "error" || key == "fail_reason" || key == "summary") && ContainsLeak(value) {
			return "The request failed"
		}
		return value
	}
	parsed, err := url.Parse(value)
	if err != nil {
		return value
	}
	host := strings.ToLower(parsed.Hostname())
	if hostLeaks(host) {
		return nil
	}
	if _, isResult := resultURLKeys[strings.ToLower(key)]; isResult && host != "" && host != "dl.noctoapi.com" {
		return nil
	}
	return value
}

func looksInternalModel(value string) bool {
	lower := strings.ToLower(value)
	return strings.Contains(lower, "xj/") || strings.Contains(lower, "xingjian")
}
