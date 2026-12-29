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
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestCatalogCapabilitiesPassDocsGate(t *testing.T) {
	catalog, err := LoadDocsCatalog()
	require.NoError(t, err)
	require.Len(t, catalog, 10)
	for id, entry := range catalog {
		schema, marshalErr := common.Marshal(entry.DocSchema)
		require.NoError(t, marshalErr)
		row := &model.Capability{
			PublicID:        id,
			NameI18n:        CatalogLocaleJSON(entry.NameI18n),
			DescriptionI18n: CatalogLocaleJSON(entry.DescriptionI18n),
			DocSchema:       string(schema),
			PricePerUnit:    0.01,
			BillingMode:     model.CapabilityBillingPerCall,
		}
		result := CheckCapabilityDocs(row, "zh-TW")
		assert.True(t, result.Complete, "%s missing %#v", id, result.Missing)
	}
}

func TestCheckCapabilityDocsReportsMissingItems(t *testing.T) {
	row := &model.Capability{
		PublicID:        "demo",
		NameI18n:        `{"en":"Demo"}`,
		DescriptionI18n: `{"en":"Demo purpose"}`,
		DocSchema:       `{"parameters":[{"name":"model","description_i18n":{"en":"id"}}]}`,
	}
	result := CheckCapabilityDocs(row, "en")
	require.False(t, result.Complete)
	ids := map[string]bool{}
	for _, item := range result.Missing {
		ids[item.ID] = true
	}
	assert.True(t, ids["purpose"])
	assert.True(t, ids["price"])
	assert.True(t, ids["input_limits"])
	assert.True(t, ids["request_example"])
	assert.True(t, ids["response_example"])
	assert.True(t, ids["locales"])
}
