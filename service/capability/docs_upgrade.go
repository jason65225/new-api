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

// UpgradePublishedCapabilityDocs fills incomplete docs for known public
// capabilities. It never changes Enabled, prices, or upstream mapping.
func UpgradePublishedCapabilityDocs() error {
	if model.DB == nil {
		return nil
	}
	catalog, err := LoadDocsCatalog()
	if err != nil {
		return err
	}
	for publicID, entry := range catalog {
		var row model.Capability
		if err := model.DB.Where("public_id = ?", publicID).First(&row).Error; err != nil {
			continue
		}
		if !capabilityDocsNeedUpgrade(&row) {
			continue
		}
		updates := map[string]any{}
		if name := CatalogLocaleJSON(entry.NameI18n); name != "" {
			updates["name_i18n"] = name
		}
		if desc := CatalogLocaleJSON(entry.DescriptionI18n); desc != "" {
			updates["description_i18n"] = desc
		}
		if schema := CatalogDocSchemaJSON(publicID); schema != "" {
			updates["doc_schema"] = schema
		}
		if len(updates) == 0 {
			continue
		}
		updates["updated_time"] = common.GetTimestamp()
		if err := model.DB.Model(&model.Capability{}).Where("id = ?", row.ID).Updates(updates).Error; err != nil {
			return err
		}
	}
	return nil
}

func capabilityDocsNeedUpgrade(row *model.Capability) bool {
	if row == nil {
		return false
	}
	check := CheckCapabilityDocs(row, "en")
	if !check.Complete {
		return true
	}
	schema := strings.ToLower(row.DocSchema)
	if strings.Contains(schema, "image_hits") || strings.Contains(schema, `"reasons"`) {
		return true
	}
	if strings.Contains(row.EndpointPath, "/v1/videos") && !strings.Contains(row.DocSchema, `"video_url"`) {
		return true
	}
	return false
}
