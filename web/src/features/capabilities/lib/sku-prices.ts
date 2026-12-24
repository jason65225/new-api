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
import type { CapabilitySkuPrice } from '../types'

export function parseSkuPrices(
  raw: string | CapabilitySkuPrice[] | undefined,
  legacyTiers?: string
): CapabilitySkuPrice[] {
  if (Array.isArray(raw)) return raw
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw) as CapabilitySkuPrice[]
      if (Array.isArray(parsed)) {
        return parsed.map((row, index) => ({
          ...row,
          id: row.id || `sku-${row.value || index}`,
        }))
      }
    } catch {
      return migrateLegacyTiers(legacyTiers)
    }
  }
  return migrateLegacyTiers(legacyTiers)
}

function migrateLegacyTiers(raw?: string): CapabilitySkuPrice[] {
  if (!raw?.trim()) return []
  try {
    const parsed = JSON.parse(raw) as Record<string, number>
    return Object.entries(parsed)
      .filter(([value]) => value.trim())
      .map(([value, price]) => ({
        id: `sku-${value}`,
        value,
        price_per_unit: Number(price) || 0,
      }))
  } catch {
    return []
  }
}

export function stringifySkuPrices(rows: CapabilitySkuPrice[]): string {
  return JSON.stringify(
    rows
      .filter((row) => row.value.trim())
      .map((row) => ({
        value: row.value.trim(),
        label: row.label?.trim() || undefined,
        price_per_unit: Number(row.price_per_unit) || 0,
        is_default: Boolean(row.is_default),
      }))
  )
}
