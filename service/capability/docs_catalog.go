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
	"embed"
	"io/fs"
	"strings"

	"github.com/QuantumNous/new-api/common"
)

//go:embed docsdata/*.json
var docsCatalogFS embed.FS

// DocsCatalogEntry is the published docs payload for one public capability.
type DocsCatalogEntry struct {
	PublicID        string         `json:"public_id"`
	NameI18n        map[string]any `json:"name_i18n"`
	DescriptionI18n map[string]any `json:"description_i18n"`
	DocSchema       map[string]any `json:"doc_schema"`
}

func LoadDocsCatalog() (map[string]DocsCatalogEntry, error) {
	entries := map[string]DocsCatalogEntry{}
	err := fs.WalkDir(docsCatalogFS, "docsdata", func(path string, d fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		if d.IsDir() || !strings.HasSuffix(path, ".json") {
			return nil
		}
		raw, readErr := docsCatalogFS.ReadFile(path)
		if readErr != nil {
			return readErr
		}
		var entry DocsCatalogEntry
		if unmarshalErr := common.Unmarshal(raw, &entry); unmarshalErr != nil {
			return unmarshalErr
		}
		if strings.TrimSpace(entry.PublicID) == "" {
			return nil
		}
		entries[entry.PublicID] = entry
		return nil
	})
	return entries, err
}

func CatalogDocSchemaJSON(publicID string) string {
	entries, err := LoadDocsCatalog()
	if err != nil {
		return ""
	}
	entry, ok := entries[publicID]
	if !ok || entry.DocSchema == nil {
		return ""
	}
	encoded, err := common.Marshal(entry.DocSchema)
	if err != nil {
		return ""
	}
	return string(encoded)
}

func CatalogLocaleJSON(values map[string]any) string {
	if len(values) == 0 {
		return ""
	}
	encoded, err := common.Marshal(values)
	if err != nil {
		return ""
	}
	return string(encoded)
}
