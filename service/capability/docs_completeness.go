/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
package capability

import (
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
)

// DocsLocales are the eight public documentation locales.
var DocsLocales = []string{"zh-TW", "zh-CN", "en", "es", "fr", "ru", "ja", "vi"}

// DocsCheckItem is one missing publish-gate requirement.
type DocsCheckItem struct {
	ID      string `json:"id"`
	Message string `json:"message"`
}

// DocsCheckResult is the docs-completeness report for one capability.
type DocsCheckResult struct {
	Complete bool            `json:"complete"`
	Missing  []DocsCheckItem `json:"missing"`
}

var docsCheckMessages = map[string]map[string]string{
	"purpose": {
		"en":    "Purpose is missing in one or more locales",
		"zh-TW": "用途說明缺少部分語言",
		"zh-CN": "用途说明缺少部分语言",
		"es":    "Falta el propósito en uno o más idiomas",
		"fr":    "L'objectif manque dans une ou plusieurs langues",
		"ru":    "Назначение отсутствует в одном или нескольких языках",
		"ja":    "用途の説明が一部の言語で不足しています",
		"vi":    "Thiếu mô tả mục đích ở một hoặc nhiều ngôn ngữ",
	},
	"price": {
		"en":    "Price is missing",
		"zh-TW": "尚未設定價格",
		"zh-CN": "尚未设置价格",
		"es":    "Falta el precio",
		"fr":    "Le prix est manquant",
		"ru":    "Не указана цена",
		"ja":    "価格が未設定です",
		"vi":    "Chưa đặt giá",
	},
	"parameters": {
		"en":    "Parameter allowed values or defaults are incomplete",
		"zh-TW": "參數允許值或預設值不完整",
		"zh-CN": "参数允许值或默认值不完整",
		"es":    "Faltan valores permitidos o predeterminados de parámetros",
		"fr":    "Les valeurs autorisées ou par défaut des paramètres sont incomplètes",
		"ru":    "Неполные допустимые значения или значения по умолчанию параметров",
		"ja":    "パラメータの許可値または既定値が不足しています",
		"vi":    "Giá trị cho phép hoặc mặc định của tham số chưa đủ",
	},
	"input_limits": {
		"en":    "Input limits are missing",
		"zh-TW": "缺少輸入限制說明",
		"zh-CN": "缺少输入限制说明",
		"es":    "Faltan los límites de entrada",
		"fr":    "Les limites d'entrée sont manquantes",
		"ru":    "Не указаны ограничения входных данных",
		"ja":    "入力制限の説明がありません",
		"vi":    "Thiếu giới hạn đầu vào",
	},
	"request_example": {
		"en":    "Request example is missing",
		"zh-TW": "缺少請求範例",
		"zh-CN": "缺少请求示例",
		"es":    "Falta el ejemplo de petición",
		"fr":    "L'exemple de requête est manquant",
		"ru":    "Нет примера запроса",
		"ja":    "リクエスト例がありません",
		"vi":    "Thiếu ví dụ yêu cầu",
	},
	"response_example": {
		"en":    "Response example is missing",
		"zh-TW": "缺少回應範例",
		"zh-CN": "缺少响应示例",
		"es":    "Falta el ejemplo de respuesta",
		"fr":    "L'exemple de réponse est manquant",
		"ru":    "Нет примера ответа",
		"ja":    "レスポンス例がありません",
		"vi":    "Thiếu ví dụ phản hồi",
	},
	"locales": {
		"en":    "Docs text is missing in one or more of the 8 locales",
		"zh-TW": "文件文字缺少 8 種語言中的部分譯文",
		"zh-CN": "文档文字缺少 8 种语言中的部分译文",
		"es":    "Falta texto de documentación en uno o más de los 8 idiomas",
		"fr":    "Le texte de documentation manque dans une ou plusieurs des 8 langues",
		"ru":    "Текст документации отсутствует в одном или нескольких из 8 языков",
		"ja":    "ドキュメント文が 8 言語のいずれかで不足しています",
		"vi":    "Thiếu nội dung tài liệu ở một hoặc nhiều trong 8 ngôn ngữ",
	},
}

func docsMessage(id, lang string) string {
	table := docsCheckMessages[id]
	if table == nil {
		return id
	}
	if text := table[normalizeDocsLang(lang)]; text != "" {
		return text
	}
	return table["en"]
}

func normalizeDocsLang(lang string) string {
	value := strings.ToLower(strings.ReplaceAll(strings.TrimSpace(lang), "_", "-"))
	switch {
	case strings.HasPrefix(value, "zh-tw") || value == "zhtw" || strings.HasPrefix(value, "zh-hant"):
		return "zh-TW"
	case strings.HasPrefix(value, "zh"):
		return "zh-CN"
	case strings.HasPrefix(value, "es"):
		return "es"
	case strings.HasPrefix(value, "fr"):
		return "fr"
	case strings.HasPrefix(value, "ru"):
		return "ru"
	case strings.HasPrefix(value, "ja"):
		return "ja"
	case strings.HasPrefix(value, "vi"):
		return "vi"
	default:
		return "en"
	}
}

// CheckCapabilityDocs reports whether a capability can be published.
func CheckCapabilityDocs(capability *model.Capability, lang string) DocsCheckResult {
	result := DocsCheckResult{Missing: []DocsCheckItem{}}
	if capability == nil {
		result.Missing = append(result.Missing, DocsCheckItem{ID: "purpose", Message: docsMessage("purpose", lang)})
		return result
	}
	name := localeMap(capability.NameI18n)
	desc := localeMap(capability.DescriptionI18n)
	schema := schemaMap(capability.DocSchema)
	summary := localeMapFromAny(schema["summary_i18n"])
	if !hasAllLocales(name) || (!hasAllLocales(desc) && !hasAllLocales(summary)) {
		result.Missing = append(result.Missing, DocsCheckItem{ID: "purpose", Message: docsMessage("purpose", lang)})
	}
	if !capabilityHasPrice(capability) {
		result.Missing = append(result.Missing, DocsCheckItem{ID: "price", Message: docsMessage("price", lang)})
	}
	if !parametersComplete(schema) {
		result.Missing = append(result.Missing, DocsCheckItem{ID: "parameters", Message: docsMessage("parameters", lang)})
	}
	if !hasAllLocales(localeMapFromAny(schema["input_limits_i18n"])) {
		result.Missing = append(result.Missing, DocsCheckItem{ID: "input_limits", Message: docsMessage("input_limits", lang)})
	}
	if !hasExample(schema["example_request"]) {
		result.Missing = append(result.Missing, DocsCheckItem{ID: "request_example", Message: docsMessage("request_example", lang)})
	}
	if !hasExample(schema["example_response"]) {
		result.Missing = append(result.Missing, DocsCheckItem{ID: "response_example", Message: docsMessage("response_example", lang)})
	}
	if !docsLocalesComplete(name, desc, schema) {
		result.Missing = append(result.Missing, DocsCheckItem{ID: "locales", Message: docsMessage("locales", lang)})
	}
	result.Complete = len(result.Missing) == 0
	return result
}

func capabilityHasPrice(capability *model.Capability) bool {
	if capability.IsFree {
		return true
	}
	if capability.PricePerUnit > 0 || capability.InputPrice > 0 || capability.OutputPrice > 0 {
		return true
	}
	return len(capability.SkuPriceList()) > 0 || len(capability.PricingTierMap()) > 0
}

func parametersComplete(schema map[string]any) bool {
	raw, _ := schema["parameters"].([]any)
	if len(raw) == 0 {
		return false
	}
	for _, item := range raw {
		param, _ := item.(map[string]any)
		if param == nil {
			return false
		}
		name, _ := param["name"].(string)
		if strings.TrimSpace(name) == "" {
			return false
		}
		desc := localeMapFromAny(param["description_i18n"])
		if fallback, _ := param["description"].(string); fallback != "" && desc["en"] == "" {
			desc["en"] = fallback
		}
		if !hasAllLocales(desc) {
			return false
		}
		children, _ := param["children"].([]any)
		for _, child := range children {
			childRow, _ := child.(map[string]any)
			if childRow == nil {
				return false
			}
			childDesc := localeMapFromAny(childRow["description_i18n"])
			if fallback, _ := childRow["description"].(string); fallback != "" && childDesc["en"] == "" {
				childDesc["en"] = fallback
			}
			if !hasAllLocales(childDesc) {
				return false
			}
		}
	}
	return true
}

func docsLocalesComplete(name, desc map[string]string, schema map[string]any) bool {
	if !hasAllLocales(name) || !hasAllLocales(desc) {
		return false
	}
	if summary := localeMapFromAny(schema["summary_i18n"]); len(summary) > 0 && !hasAllLocales(summary) {
		return false
	}
	if notes := localeMapFromAny(schema["notes_i18n"]); len(notes) > 0 && !hasAllLocales(notes) {
		return false
	}
	if limits := localeMapFromAny(schema["input_limits_i18n"]); len(limits) > 0 && !hasAllLocales(limits) {
		return false
	}
	for _, key := range []string{"parameters", "response_fields"} {
		raw, _ := schema[key].([]any)
		for _, item := range raw {
			row, _ := item.(map[string]any)
			if row == nil {
				return false
			}
			if !hasAllLocales(localeMapFromAny(row["description_i18n"])) {
				return false
			}
			if key == "parameters" {
				children, _ := row["children"].([]any)
				for _, child := range children {
					childRow, _ := child.(map[string]any)
					if childRow == nil {
						return false
					}
					if !hasAllLocales(localeMapFromAny(childRow["description_i18n"])) {
						return false
					}
				}
			}
		}
	}
	return true
}

func hasAllLocales(values map[string]string) bool {
	for _, locale := range DocsLocales {
		if strings.TrimSpace(values[locale]) == "" {
			return false
		}
	}
	return true
}

func hasExample(value any) bool {
	switch typed := value.(type) {
	case nil:
		return false
	case string:
		return strings.TrimSpace(typed) != ""
	case map[string]any:
		return len(typed) > 0
	case []any:
		return len(typed) > 0
	default:
		return true
	}
}

func localeMap(raw string) map[string]string {
	out := map[string]string{}
	if strings.TrimSpace(raw) == "" {
		return out
	}
	var parsed map[string]any
	if err := common.Unmarshal([]byte(raw), &parsed); err != nil {
		return out
	}
	return localeMapFromAny(parsed)
}

func localeMapFromAny(raw any) map[string]string {
	out := map[string]string{}
	parsed, _ := raw.(map[string]any)
	for key, value := range parsed {
		text, _ := value.(string)
		if strings.TrimSpace(text) != "" {
			out[key] = strings.TrimSpace(text)
		}
	}
	return out
}

func schemaMap(raw string) map[string]any {
	out := map[string]any{}
	if strings.TrimSpace(raw) == "" {
		return out
	}
	_ = common.Unmarshal([]byte(raw), &out)
	if out == nil {
		return map[string]any{}
	}
	return out
}
