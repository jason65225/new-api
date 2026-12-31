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
	"fmt"
	"regexp"
	"strings"
	"unicode"

	"github.com/QuantumNous/new-api/common"
)

var variantGroupPattern = regexp.MustCompile(`^[a-z0-9-]{1,64}$`)

var docsLayoutTopKeys = map[string]struct{}{
	"variant_group":      {},
	"variant_order":      {},
	"variant_label_i18n": {},
	"group_compare_rows": {},
	"compare_cells":      {},
	"limits":             {},
	"faq":                {},
}

var docsLayoutPresets = map[string]struct{}{
	"input":        {},
	"max_duration": {},
	"retention":    {},
	"formats":      {},
	"timeout":      {},
}

var docsLayoutBanned = []string{
	"xj/",
	"xingjian",
	"星鉴",
	"星鑑",
	"nova",
	"titan",
	"miaojiang",
	"妙匠",
	"sku",
	"閘道",
	"网关",
	"網關",
	"gateway",
	"上游",
	"upstream",
	"128 mb",
}

// DecodeDocsLayout returns a public object for a stored docs_layout value.
func DecodeDocsLayout(raw string) any {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return map[string]any{}
	}
	var value any
	if err := common.UnmarshalJsonStr(trimmed, &value); err != nil {
		return map[string]any{}
	}
	if value == nil {
		return map[string]any{}
	}
	return value
}

// NormalizeDocsLayoutJSON accepts a JSON object, a JSON string, or empty input.
func NormalizeDocsLayoutJSON(raw any) (string, error) {
	if raw == nil {
		return "", nil
	}
	switch typed := raw.(type) {
	case string:
		return strings.TrimSpace(typed), nil
	default:
		encoded, err := common.Marshal(typed)
		if err != nil {
			return "", fmt.Errorf("docs_layout must be a JSON object")
		}
		text := strings.TrimSpace(string(encoded))
		if text == "null" {
			return "", nil
		}
		return text, nil
	}
}

// ValidateDocsLayout checks the admin docs_layout payload.
func ValidateDocsLayout(raw string) error {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" || trimmed == "{}" {
		return nil
	}
	var payload map[string]any
	if err := common.UnmarshalJsonStr(trimmed, &payload); err != nil {
		return fmt.Errorf("docs_layout must be a JSON object")
	}
	if payload == nil {
		return fmt.Errorf("docs_layout must be a JSON object")
	}
	for key := range payload {
		if _, ok := docsLayoutTopKeys[key]; !ok {
			return fmt.Errorf("docs_layout.%s is not a supported field", key)
		}
	}
	group, _ := payload["variant_group"].(string)
	group = strings.TrimSpace(group)
	if group != "" && !variantGroupPattern.MatchString(group) {
		return fmt.Errorf("docs_layout.variant_group must match ^[a-z0-9-]{1,64}$")
	}
	if _, ok := payload["variant_order"]; ok && payload["variant_order"] != nil {
		if !isJSONInteger(payload["variant_order"]) {
			return fmt.Errorf("docs_layout.variant_order must be an integer")
		}
	}
	if group != "" {
		if err := requireLocaleEN(payload["variant_label_i18n"], "docs_layout.variant_label_i18n"); err != nil {
			return err
		}
	} else if payload["variant_label_i18n"] != nil {
		if err := optionalLocaleEN(payload["variant_label_i18n"], "docs_layout.variant_label_i18n"); err != nil {
			return err
		}
	}
	if err := validateCompareRows(payload["group_compare_rows"]); err != nil {
		return err
	}
	if err := validateCompareCells(payload["compare_cells"]); err != nil {
		return err
	}
	if err := validateLimits(payload["limits"]); err != nil {
		return err
	}
	if err := validateFAQ(payload["faq"]); err != nil {
		return err
	}
	return scanDocsLayoutBanned(payload, "docs_layout")
}

func validateCompareRows(raw any) error {
	if raw == nil {
		return nil
	}
	rows, ok := raw.([]any)
	if !ok {
		return fmt.Errorf("docs_layout.group_compare_rows must be an array")
	}
	for i, item := range rows {
		row, _ := item.(map[string]any)
		if row == nil {
			return fmt.Errorf("docs_layout.group_compare_rows[%d] must be an object", i)
		}
		key, _ := row["key"].(string)
		if strings.TrimSpace(key) == "" {
			return fmt.Errorf("docs_layout.group_compare_rows[%d].key is required", i)
		}
		if err := requireLocaleEN(row["label_i18n"], fmt.Sprintf("docs_layout.group_compare_rows[%d].label_i18n", i)); err != nil {
			return err
		}
	}
	return nil
}

func validateCompareCells(raw any) error {
	if raw == nil {
		return nil
	}
	cells, ok := raw.(map[string]any)
	if !ok {
		return fmt.Errorf("docs_layout.compare_cells must be an object")
	}
	for key, value := range cells {
		if err := requireLocaleEN(value, "docs_layout.compare_cells."+key); err != nil {
			return err
		}
	}
	return nil
}

func validateLimits(raw any) error {
	if raw == nil {
		return nil
	}
	items, ok := raw.([]any)
	if !ok {
		return fmt.Errorf("docs_layout.limits must be an array")
	}
	for i, item := range items {
		row, _ := item.(map[string]any)
		if row == nil {
			return fmt.Errorf("docs_layout.limits[%d] must be an object", i)
		}
		if err := requireLocaleEN(row["value_i18n"], fmt.Sprintf("docs_layout.limits[%d].value_i18n", i)); err != nil {
			return err
		}
		preset, _ := row["preset"].(string)
		preset = strings.TrimSpace(preset)
		if preset != "" {
			if _, ok := docsLayoutPresets[preset]; !ok {
				return fmt.Errorf("docs_layout.limits[%d].preset is unknown", i)
			}
			continue
		}
		if err := requireLocaleEN(row["label_i18n"], fmt.Sprintf("docs_layout.limits[%d].label_i18n", i)); err != nil {
			return err
		}
	}
	return nil
}

func validateFAQ(raw any) error {
	if raw == nil {
		return nil
	}
	items, ok := raw.([]any)
	if !ok {
		return fmt.Errorf("docs_layout.faq must be an array")
	}
	for i, item := range items {
		row, _ := item.(map[string]any)
		if row == nil {
			return fmt.Errorf("docs_layout.faq[%d] must be an object", i)
		}
		if err := requireLocaleEN(row["q_i18n"], fmt.Sprintf("docs_layout.faq[%d].q_i18n", i)); err != nil {
			return err
		}
		if err := requireLocaleEN(row["a_i18n"], fmt.Sprintf("docs_layout.faq[%d].a_i18n", i)); err != nil {
			return err
		}
	}
	return nil
}

func requireLocaleEN(raw any, path string) error {
	values, ok := raw.(map[string]any)
	if !ok || values == nil {
		return fmt.Errorf("%s.en is required", path)
	}
	en, _ := values["en"].(string)
	if strings.TrimSpace(en) == "" {
		return fmt.Errorf("%s.en is required", path)
	}
	return optionalLocaleEN(raw, path)
}

func optionalLocaleEN(raw any, path string) error {
	if raw == nil {
		return nil
	}
	values, ok := raw.(map[string]any)
	if !ok {
		return fmt.Errorf("%s must be a locale map", path)
	}
	if len(values) == 0 {
		return nil
	}
	en, _ := values["en"].(string)
	if strings.TrimSpace(en) == "" {
		return fmt.Errorf("%s.en is required", path)
	}
	for locale, value := range values {
		if _, ok := value.(string); !ok && value != nil {
			return fmt.Errorf("%s.%s must be a string", path, locale)
		}
	}
	return nil
}

func scanDocsLayoutBanned(value any, path string) error {
	switch typed := value.(type) {
	case string:
		lower := strings.ToLower(typed)
		for _, banned := range docsLayoutBanned {
			if strings.Contains(lower, banned) || strings.Contains(typed, banned) {
				return fmt.Errorf("%s contains a banned term", path)
			}
		}
	case []any:
		for i, item := range typed {
			if err := scanDocsLayoutBanned(item, fmt.Sprintf("%s[%d]", path, i)); err != nil {
				return err
			}
		}
	case map[string]any:
		for key, item := range typed {
			if err := scanDocsLayoutBanned(item, path+"."+key); err != nil {
				return err
			}
		}
	}
	return nil
}

func isJSONInteger(value any) bool {
	switch typed := value.(type) {
	case float64:
		return typed == float64(int(typed))
	case int:
		return true
	case int64:
		return true
	default:
		text := strings.TrimSpace(fmt.Sprint(value))
		if text == "" {
			return false
		}
		for _, r := range text {
			if r == '-' {
				continue
			}
			if !unicode.IsDigit(r) {
				return false
			}
		}
		return true
	}
}
