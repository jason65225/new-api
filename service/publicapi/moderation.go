package publicapi

import (
	"crypto/rand"
	"encoding/hex"
	"strings"
)

var moderationCategories = []string{
	"minor", "qrcode", "ad", "blood_violence", "contact",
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

	hits := extractHitMap(payload["hits"])
	scores := extractConfidenceMap(payload["confidence"])
	results := normalizeModerationResults(payload["results"], hits, scores)
	if len(results) == 0 {
		results = []any{emptyModerationResult(boolField(payload, "flagged"), hits, scores)}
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

func extractHitMap(value any) map[string]bool {
	source, ok := value.(map[string]any)
	if !ok || len(source) == 0 {
		return nil
	}
	out := make(map[string]bool, len(source))
	for k, v := range source {
		if b, ok := v.(bool); ok && b {
			out[strings.ToLower(strings.TrimSpace(k))] = true
		}
	}
	return out
}

func extractConfidenceMap(value any) map[string]float64 {
	items, ok := value.([]any)
	if !ok || len(items) == 0 {
		return nil
	}
	out := make(map[string]float64, len(items))
	for _, item := range items {
		obj, _ := item.(map[string]any)
		if obj == nil {
			continue
		}
		label := strings.ToLower(strings.TrimSpace(stringField(obj, "label")))
		if label == "" {
			continue
		}
		if score, ok := obj["confidence"].(float64); ok && score > out[label] {
			out[label] = score
		}
	}
	return out
}

func normalizeModerationResults(value any, hits map[string]bool, scores map[string]float64) []any {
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
		entry := map[string]any{
			"flagged": boolField(source, "flagged"),
		}
		rawCats, _ := source["categories"].(map[string]any)
		rawScores, _ := source["category_scores"].(map[string]any)
		if len(rawCats) > 0 || len(rawScores) > 0 || len(hits) > 0 || len(scores) > 0 {
			entry["categories"] = mapModerationFlags(rawCats, hits)
			entry["category_scores"] = mapModerationScores(rawScores, scores)
		}
		results = append(results, entry)
	}
	return results
}

func emptyModerationResult(flagged bool, hits map[string]bool, scores map[string]float64) map[string]any {
	entry := map[string]any{
		"flagged": flagged,
	}
	if len(hits) > 0 || len(scores) > 0 {
		entry["categories"] = mapModerationFlags(nil, hits)
		entry["category_scores"] = mapModerationScores(nil, scores)
	}
	return entry
}

var moderationCategoryAliases = map[string][]string{
	"minor":          {"minor", "minor_present", "sexual/minors", "sexual_minors"},
	"qrcode":         {"qrcode"},
	"ad":             {"ad", "harassment"},
	"blood_violence": {"blood_violence", "violence/graphic", "violence_graphic"},
	"contact":        {"contact"},
}

func mapModerationFlags(source map[string]any, hits map[string]bool) map[string]any {
	out := make(map[string]any, len(moderationCategories))
	for _, name := range moderationCategories {
		flagged := false
		for _, alias := range moderationCategoryAliases[name] {
			if hits[alias] {
				flagged = true
				break
			}
			if source != nil {
				if v, ok := source[alias].(bool); ok && v {
					flagged = true
					break
				}
			}
		}
		out[name] = flagged
	}
	return out
}

func mapModerationScores(source map[string]any, conf map[string]float64) map[string]any {
	out := make(map[string]any, len(moderationCategories))
	for _, name := range moderationCategories {
		best := 0.0
		for _, alias := range moderationCategoryAliases[name] {
			if v, ok := conf[alias]; ok && v > best {
				best = v
			}
			if source != nil {
				if v, ok := source[alias].(float64); ok && v > best {
					best = v
				}
			}
		}
		out[name] = best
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
