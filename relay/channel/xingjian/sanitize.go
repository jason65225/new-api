package xingjian

import (
	"strings"
	"unicode"

	"github.com/QuantumNous/new-api/common"
)

var leakMarkers = []string{
	"litellm",
	"openaiexception",
	"openai exception",
	"上游返回",
	"nova.miaojiang",
	"miaojiang.ai",
	"aiaipic",
	"aiaibase",
	"internal_video_id",
	"upstream_task_id",
	"build_commit",
	"custom_llm_provider",
}

var strippedJSONKeys = map[string]struct{}{
	"internal_video_id":        {},
	"upstream":                 {},
	"upstream_task_id":         {},
	"build_commit":             {},
	"deployment_id":            {},
	"provider_specific_fields": {},
}

func SanitizeErrorMessage(message string) string {
	trimmed := strings.TrimSpace(message)
	if trimmed == "" {
		return "The request failed"
	}
	lower := strings.ToLower(trimmed)
	for _, marker := range leakMarkers {
		if strings.Contains(lower, marker) {
			return "The upstream task failed"
		}
	}
	if strings.Contains(trimmed, "video_") && looksLikeOpaqueID(trimmed) {
		return "The upstream task failed"
	}
	if strings.Contains(lower, "http://") || strings.Contains(lower, "https://") {
		return "The upstream task failed"
	}
	return trimmed
}

func looksLikeOpaqueID(value string) bool {
	for _, field := range strings.FieldsFunc(value, func(r rune) bool {
		return unicode.IsSpace(r) || r == '"' || r == '\'' || r == ','
	}) {
		if strings.HasPrefix(field, "video_") && len(field) > 24 {
			return true
		}
	}
	return false
}

func StripInternalFields(value any) any {
	switch typed := value.(type) {
	case map[string]any:
		cleaned := make(map[string]any, len(typed))
		for key, item := range typed {
			if _, drop := strippedJSONKeys[key]; drop {
				continue
			}
			cleaned[key] = StripInternalFields(item)
		}
		return cleaned
	case []any:
		cleaned := make([]any, len(typed))
		for i := range typed {
			cleaned[i] = StripInternalFields(typed[i])
		}
		return cleaned
	default:
		return value
	}
}

func SanitizeChatContent(content string) string {
	trimmed := strings.TrimSpace(content)
	if trimmed == "" {
		return content
	}
	if !strings.HasPrefix(trimmed, "{") && !strings.HasPrefix(trimmed, "[") {
		return content
	}
	var parsed any
	if err := unmarshalJSON([]byte(trimmed), &parsed); err != nil {
		return content
	}
	cleaned := StripInternalFields(parsed)
	if obj, ok := cleaned.(map[string]any); ok {
		delete(obj, "out_data")
	}
	cleaned = common.RewriteResultURLs(cleaned)
	encoded, err := marshalJSON(cleaned)
	if err != nil {
		return content
	}
	return string(encoded)
}
