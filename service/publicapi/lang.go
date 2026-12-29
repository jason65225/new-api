package publicapi

import (
	"strings"
)

const (
	LangEN   = "en"
	LangZhTW = "zh-TW"
	LangJA   = "ja"
	LangFR   = "fr"
	LangRU   = "ru"
	LangVI   = "vi"
	LangES   = "es"
)

// RequestLanguage returns the API error language from Accept-Language.
// Unsupported or missing values fall back to English.
func RequestLanguage(header string) string {
	for part := range strings.SplitSeq(header, ",") {
		tag, _, _ := strings.Cut(part, ";")
		tag = strings.ToLower(strings.ReplaceAll(strings.TrimSpace(tag), "_", "-"))
		if tag == "" || tag == "*" {
			continue
		}
		switch {
		case tag == "zh-tw" || tag == "zhtw" || strings.HasPrefix(tag, "zh-tw") ||
			strings.HasPrefix(tag, "zh-hk") || strings.HasPrefix(tag, "zh-mo") ||
			strings.HasPrefix(tag, "zh-hant") || strings.HasPrefix(tag, "zh"):
			return LangZhTW
		case strings.HasPrefix(tag, "ja"):
			return LangJA
		case strings.HasPrefix(tag, "fr"):
			return LangFR
		case strings.HasPrefix(tag, "ru"):
			return LangRU
		case strings.HasPrefix(tag, "vi"):
			return LangVI
		case strings.HasPrefix(tag, "es"):
			return LangES
		case strings.HasPrefix(tag, "en"):
			return LangEN
		}
	}
	return LangEN
}
