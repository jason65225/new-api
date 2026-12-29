package publicapi

import (
	"crypto/rand"
	"encoding/hex"
	"strings"
)

var moderationCategories = []string{
	"hate", "hate/threatening", "harassment", "harassment/threatening",
	"self-harm", "self-harm/intent", "self-harm/instructions",
	"sexual", "sexual/minors", "violence", "violence/graphic",
}

type ModerationFailure struct {
	Code   string
	Status int
}

// BuildModerationResponse converts an upstream moderation payload into the
// public OpenAI-compatible body. A non-nil failure means the caller must not charge.
func BuildModerationResponse(payload map[string]any, lang string) (map[string]any, *ModerationFailure) {
	if payload == nil {
		return nil, &ModerationFailure{Code: "moderation_failed", Status: 502}
	}
	if moderationImageFetchFailed(payload) {
		return nil, &ModerationFailure{Code: "image_fetch_failed", Status: 400}
	}
	if moderationAuditFailed(payload) {
		return nil, &ModerationFailure{Code: "moderation_failed", Status: 502}
	}

	results := normalizeModerationResults(payload["results"])
	if len(results) == 0 {
		results = []any{emptyModerationResult(boolField(payload, "flagged"))}
	}
	flagged := false
	for _, item := range results {
		if result, ok := item.(map[string]any); ok && boolField(result, "flagged") {
			flagged = true
		}
	}
	summaryKey := "moderation_passed"
	if flagged {
		summaryKey = "moderation_flagged"
	}
	body := map[string]any{
		"id":      "modr-" + randomID(),
		"model":   "moderation-multimodal",
		"results": results,
		"summary": Message(lang, summaryKey),
	}
	if imageResults := normalizeImageResults(payload); len(imageResults) > 0 {
		body["image_results"] = imageResults
	}
	return body, nil
}

func moderationImageFetchFailed(payload map[string]any) bool {
	if textContainsFetchFailure(stringField(payload, "message")) {
		return true
	}
	for _, key := range []string{"image_results", "image_hits", "results"} {
		if collectionFetchFailed(payload[key]) {
			return true
		}
	}
	return false
}

func collectionFetchFailed(value any) bool {
	switch typed := value.(type) {
	case []any:
		for _, item := range typed {
			if collectionFetchFailed(item) {
				return true
			}
		}
	case map[string]any:
		if textContainsFetchFailure(stringField(typed, "message")) || textContainsFetchFailure(stringField(typed, "error")) || textContainsFetchFailure(stringField(typed, "reason")) {
			return true
		}
		if code := strings.ToLower(stringField(typed, "code")); code == "image_fetch_failed" {
			return true
		}
	case string:
		return textContainsFetchFailure(typed)
	}
	return false
}

func textContainsFetchFailure(text string) bool {
	lower := strings.ToLower(text)
	return strings.Contains(text, "图片获取失败") || strings.Contains(text, "圖片獲取失敗") ||
		strings.Contains(lower, "image fetch") || strings.Contains(lower, "failed to fetch image") ||
		strings.Contains(lower, "image_fetch_failed")
}

func moderationAuditFailed(payload map[string]any) bool {
	if code := strings.ToLower(stringField(payload, "code")); code != "" && code != "ok" && code != "success" && code != "0" {
		if _, hasResults := payload["results"]; !hasResults {
			return true
		}
	}
	if errText := stringField(payload, "error"); errText != "" {
		return true
	}
	return false
}

func normalizeModerationResults(value any) []any {
	items, ok := value.([]any)
	if !ok {
		return nil
	}
	results := make([]any, 0, len(items))
	for _, item := range items {
		source, _ := item.(map[string]any)
		if source == nil {
			continue
		}
		results = append(results, map[string]any{
			"flagged":         boolField(source, "flagged"),
			"categories":      categoryMap(source["categories"], false),
			"category_scores": categoryMap(source["category_scores"], true),
		})
	}
	return results
}

func emptyModerationResult(flagged bool) map[string]any {
	return map[string]any{
		"flagged":         flagged,
		"categories":      categoryMap(nil, false),
		"category_scores": categoryMap(nil, true),
	}
}

func categoryMap(value any, scores bool) map[string]any {
	out := make(map[string]any, len(moderationCategories))
	source, _ := value.(map[string]any)
	for _, name := range moderationCategories {
		if scores {
			out[name] = 0.0
			if source != nil {
				if number, ok := source[name].(float64); ok {
					out[name] = number
				}
			}
			continue
		}
		out[name] = false
		if source != nil {
			if flag, ok := source[name].(bool); ok {
				out[name] = flag
			}
		}
	}
	return out
}

func normalizeImageResults(payload map[string]any) []any {
	source, _ := payload["image_results"].([]any)
	if len(source) == 0 {
		source, _ = payload["image_hits"].([]any)
	}
	if len(source) == 0 {
		return nil
	}
	results := make([]any, 0, len(source))
	for index, item := range source {
		entry := map[string]any{"index": index, "flagged": false}
		if object, ok := item.(map[string]any); ok {
			entry["flagged"] = boolField(object, "flagged") || boolField(object, "hit")
			if textContainsFetchFailure(stringField(object, "message")) || textContainsFetchFailure(stringField(object, "error")) {
				entry["error"] = "image_fetch_failed"
			}
		}
		results = append(results, entry)
	}
	return results
}

func boolField(payload map[string]any, key string) bool {
	value, _ := payload[key].(bool)
	return value
}

func randomID() string {
	var buf [12]byte
	if _, err := rand.Read(buf[:]); err != nil {
		return hex.EncodeToString([]byte("fallbackid01"))
	}
	return hex.EncodeToString(buf[:])
}
