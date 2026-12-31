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
	_ "embed"
	"errors"
	"regexp"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"gorm.io/gorm"
)

const docsLayoutSeedOption = "NoctoDocsLayoutSeedV1"

//go:embed docs_layout_seed.json
var docsLayoutSeedJSON []byte

var docsLayoutPublicIDs = []string{
	"video-watermark-remove",
	"video-watermark-remove-audit",
	"video-watermark-remove-vsr",
	"video-upscale",
	"video-subtitle-render",
	"image-watermark-remove",
	"moderation-multimodal",
	"audio-asr",
	"audio-subtitles-auto",
	"audio-subtitles-translate",
}

var bodyLimitClause = regexp.MustCompile(`(?i)([;；,，.]?\s*)((请求内容上限|請求內容上限|閘道請求內容上限|网关请求内容上限|網關請求內容上限)\s*128\s*MB|Request bodies are limited to 128 MB\.?|Request body limit 128 MB|Body limit 128 MB|Gateway body limit 128 MB|Cuerpo:?\s*128 MB|Corps\s*:?\s*128 Mo|Тело(?: запроса)?(?: до)? 128 МБ|本文(?:は)?\s*128 MB(?: まで)?|Nội dung(?: yêu cầu)? 128 MB)`)
var imageThenBody = regexp.MustCompile(`(?i)Image downloads default to 64 MB\.\s*Request bodies[^.]*\.`)
var extensionClause = regexp.MustCompile(`(?i)([;；,，.]?\s*)(副檔名未強制列出|扩展名未强制列出|支援的副檔名未在閘道強制列出|支持的扩展名未在网关强制列出|No forced extension list|The gateway does not publish a forced file-extension list|Sin lista forzada de extensiones|Pas de liste d'extensions imposée|Жёсткого списка расширений нет|拡張子の強制リストなし|Không bắt buộc phần mở rộng)`)
var retentionClause = regexp.MustCompile(`(?i)([;；,，.]?\s*)((完成後保留|完成后保留|保留)\s*72\s*(小時|小时)|kept for 72 hours after completion|Kept 72 hours|72 hours|se conservan 72 horas|72 horas|restent 72 heures|72 heures|хранятся 72 часа|72 часа|完了後 72 時間保持されます|完了後 72 時間保持|72 時間保持|được giữ 72 giờ|Giữ 72 giờ|Result files are served via dl\.noctoapi\.com and kept for 72 hours after completion|Los archivos se sirven en dl\.noctoapi\.com y se conservan 72 horas|Les fichiers passent par dl\.noctoapi\.com et restent 72 heures|Файлы отдаются через dl\.noctoapi\.com и хранятся 72 часа|結果は dl\.noctoapi\.com 経由で、完了後 72 時間保持されます|Tệp đi qua dl\.noctoapi\.com và được giữ 72 giờ)`)

// MigrateCapabilityDocsLayoutV1 writes docs_layout and cleans stored docs once.
func MigrateCapabilityDocsLayoutV1() error {
	if model.DB == nil {
		return nil
	}
	done, err := docsLayoutSeedDone()
	if err != nil {
		return err
	}
	if done {
		return nil
	}
	layouts, err := loadDocsLayoutSeed()
	if err != nil {
		return err
	}
	updated := 0
	err = model.DB.Transaction(func(tx *gorm.DB) error {
		for _, publicID := range docsLayoutPublicIDs {
			var row model.Capability
			findErr := tx.Where("public_id = ?", publicID).First(&row).Error
			if errors.Is(findErr, gorm.ErrRecordNotFound) {
				continue
			}
			if findErr != nil {
				return findErr
			}
			desc := transformCapabilityDescription(publicID, row.DescriptionI18n)
			schema := transformCapabilityDocSchema(publicID, row.DocSchema)
			layout := layouts[publicID]
			if layout == "" {
				layout = "{}"
			}
			if err := tx.Model(&model.Capability{}).Where("id = ?", row.ID).Updates(map[string]any{
				"description_i18n": desc,
				"doc_schema":       schema,
				"docs_layout":      layout,
				"updated_time":     common.GetTimestamp(),
			}).Error; err != nil {
				return err
			}
			updated++
		}
		return upsertDocsLayoutSeedOption(tx, "done")
	})
	if err != nil {
		return err
	}
	common.SysLog(common.LogText("migrated capability docs layout for %d capabilities", updated))
	return nil
}

func docsLayoutSeedDone() (bool, error) {
	var option model.Option
	err := model.DB.First(&option, model.Option{Key: docsLayoutSeedOption}).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	return strings.TrimSpace(option.Value) == "done", nil
}

func upsertDocsLayoutSeedOption(tx *gorm.DB, value string) error {
	option := model.Option{Key: docsLayoutSeedOption, Value: value}
	return tx.Save(&option).Error
}

func loadDocsLayoutSeed() (map[string]string, error) {
	var raw map[string]any
	if err := common.Unmarshal(docsLayoutSeedJSON, &raw); err != nil {
		return nil, err
	}
	out := map[string]string{}
	for key, value := range raw {
		encoded, err := common.Marshal(value)
		if err != nil {
			return nil, err
		}
		out[key] = string(encoded)
	}
	return out, nil
}

func transformCapabilityDescription(publicID, raw string) string {
	values := localeMap(raw)
	cleaned := cleanedCapabilityDescription(publicID)
	if cleaned == nil {
		return raw
	}
	for locale, text := range cleaned {
		values[locale] = text
	}
	encoded, err := common.Marshal(values)
	if err != nil {
		return raw
	}
	return string(encoded)
}

func transformCapabilityDocSchema(publicID, raw string) string {
	schema := schemaMap(raw)
	if len(schema) == 0 {
		return raw
	}
	schema["notes_i18n"] = emptyLocaleMap()
	schema["notes"] = ""
	if summary := localeMapFromAny(schema["summary_i18n"]); len(summary) > 0 {
		schema["summary_i18n"] = cleanSummaryMap(publicID, summary)
	}
	if limits := localeMapFromAny(schema["input_limits_i18n"]); len(limits) > 0 {
		schema["input_limits_i18n"] = cleanInputLimitsMap(limits)
	}
	if params, ok := schema["parameters"].([]any); ok {
		schema["parameters"] = transformParameters(publicID, params)
	}
	if fields, ok := schema["response_fields"].([]any); ok {
		schema["response_fields"] = transformResponseFields(fields)
	}
	encoded, err := common.Marshal(schema)
	if err != nil {
		return raw
	}
	return string(encoded)
}

func transformParameters(publicID string, params []any) []any {
	hasResolutionTiers := publicID == "video-watermark-remove" ||
		publicID == "video-watermark-remove-audit" ||
		publicID == "video-watermark-remove-vsr" ||
		publicID == "video-upscale"
	videoURLCaps := map[string]struct{}{
		"video-watermark-remove":       {},
		"video-watermark-remove-audit": {},
		"video-watermark-remove-vsr":   {},
		"video-upscale":                {},
		"video-subtitle-render":        {},
	}
	for i, item := range params {
		param, _ := item.(map[string]any)
		if param == nil {
			continue
		}
		name, _ := param["name"].(string)
		if name == "video_url" {
			if _, ok := videoURLCaps[publicID]; ok {
				param["description_i18n"] = videoURLDescription()
			}
		}
		if name == "resolution" && hasResolutionTiers {
			param["description_i18n"] = appendPriceDepends(localeMapFromAny(param["description_i18n"]))
		}
		if name == "seconds" {
			param["description_i18n"] = secondsDescription()
		}
		if name == "prompt" {
			if desc := promptDescription(publicID); desc != nil {
				param["description_i18n"] = desc
			}
			if children := promptChildren(publicID); len(children) > 0 {
				param["children"] = children
				param["type"] = "object"
			}
		}
		params[i] = param
	}
	return params
}

func transformResponseFields(fields []any) []any {
	for i, item := range fields {
		field, _ := item.(map[string]any)
		if field == nil {
			continue
		}
		name, _ := field["name"].(string)
		if name == "status" {
			field["description_i18n"] = statusDescription()
		}
		if name == "url" {
			field["description_i18n"] = cleanURLDescription(localeMapFromAny(field["description_i18n"]))
		}
		fields[i] = field
	}
	return fields
}

func emptyLocaleMap() map[string]string {
	out := map[string]string{}
	for _, locale := range DocsLocales {
		out[locale] = ""
	}
	return out
}

func cleanSummaryMap(publicID string, values map[string]string) map[string]string {
	out := map[string]string{}
	for locale, text := range values {
		out[locale] = cleanSummaryText(publicID, text)
	}
	return out
}

func cleanSummaryText(publicID, text string) string {
	phrases := []string{
		"公開 ID 含 audit，不是內容審核。",
		"公开 ID 含 audit，不是内容审核。",
		"The public ID contains audit; this is not content moderation.",
		"The audit in the ID is not content moderation.",
		"ID 中的 audit 不是內容審核。",
		"ID 中的 audit 不是内容审核。",
		"公開 ID 含 vsr，不是超解析放大。",
		"公开 ID 含 vsr，不是超分辨率放大。",
		"The public ID contains vsr; this is not super-resolution.",
		"The vsr in the ID is not super-resolution.",
		"ID 中的 vsr 不是超解析。",
		"ID 中的 vsr 不是超分辨率。",
		"audit en el ID no es moderación.",
		"audit dans l'ID n'est pas de la modération.",
		"ID の audit は内容審査ではありません。",
		"audit в ID — не модерация.",
		"audit trong ID không phải kiểm duyệt.",
		"vsr no es superresolución.",
		"vsr n'est pas de la super-résolution.",
		"ID の vsr は超解像ではありません。",
		"vsr — не суперразрешение.",
		"vsr không phải siêu phân giải.",
	}
	if publicID != "video-watermark-remove-audit" && publicID != "video-watermark-remove-vsr" {
		return strings.TrimSpace(text)
	}
	out := text
	for _, phrase := range phrases {
		out = strings.ReplaceAll(out, " "+phrase+" ", " ")
		out = strings.ReplaceAll(out, phrase+" ", "")
		out = strings.ReplaceAll(out, " "+phrase, "")
		out = strings.ReplaceAll(out, phrase, "")
	}
	return strings.TrimSpace(out)
}

func cleanInputLimitsMap(values map[string]string) map[string]string {
	out := map[string]string{}
	for locale, text := range values {
		cleaned := imageThenBody.ReplaceAllString(text, "Image downloads default to 64 MB.")
		cleaned = bodyLimitClause.ReplaceAllString(cleaned, "")
		cleaned = extensionClause.ReplaceAllString(cleaned, "")
		cleaned = strings.ReplaceAll(cleaned, "  ", " ")
		cleaned = strings.TrimSpace(cleaned)
		cleaned = strings.Trim(cleaned, " ;；,，.")
		if cleaned == "" {
			cleaned = text
		}
		out[locale] = cleaned
	}
	return out
}

func cleanURLDescription(values map[string]string) map[string]string {
	out := map[string]string{}
	for locale, text := range values {
		cleaned := retentionClause.ReplaceAllString(text, "")
		cleaned = strings.ReplaceAll(cleaned, "完成後保留 72 小時。", "")
		cleaned = strings.ReplaceAll(cleaned, "完成后保留 72 小时。", "")
		cleaned = strings.TrimSpace(cleaned)
		cleaned = strings.Trim(cleaned, " ;；,，")
		if cleaned == "" {
			cleaned = text
		}
		out[locale] = cleaned
	}
	if len(out) == 0 {
		return urlDescription()
	}
	return out
}

func appendPriceDepends(values map[string]string) map[string]string {
	suffix := map[string]string{
		"zh-TW": "價格依此選擇。",
		"zh-CN": "价格依此选择。",
		"en":    "The price depends on this choice.",
		"es":    "El precio depende de esta elección.",
		"fr":    "Le prix dépend de ce choix.",
		"ru":    "Цена зависит от этого выбора.",
		"ja":    "価格はこの選択で決まります。",
		"vi":    "Giá phụ thuộc vào lựa chọn này.",
	}
	out := map[string]string{}
	for _, locale := range DocsLocales {
		text := strings.TrimSpace(values[locale])
		extra := suffix[locale]
		if text == "" {
			out[locale] = extra
			continue
		}
		if strings.Contains(text, extra) || strings.Contains(text, "價格依此選擇") || strings.Contains(text, "The price depends on this choice") {
			out[locale] = text
			continue
		}
		if !strings.HasSuffix(text, "。") && !strings.HasSuffix(text, ".") {
			text += "."
		}
		out[locale] = strings.TrimSpace(text + " " + extra)
	}
	return out
}
