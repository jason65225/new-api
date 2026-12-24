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
import type { CapabilityI18n } from '../types'

export function parseI18nField(
  raw: string | CapabilityI18n | undefined
): CapabilityI18n {
  if (!raw) return {}
  if (typeof raw !== 'string') return raw
  try {
    const parsed = JSON.parse(raw) as CapabilityI18n
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function stringifyI18nField(value: CapabilityI18n): string {
  return JSON.stringify({
    'zh-CN': value['zh-CN'] || '',
    'zh-TW': value['zh-TW'] || '',
    en: value.en || '',
  })
}

export function capabilityDisplayName(
  raw: string | CapabilityI18n | undefined,
  locale: string
): string {
  const values = parseI18nField(raw)
  if (locale.startsWith('zh-TW') || locale === 'zhTW') {
    return values['zh-TW'] || values['zh-CN'] || values.en || ''
  }
  if (locale.startsWith('zh')) {
    return values['zh-CN'] || values['zh-TW'] || values.en || ''
  }
  return values.en || values['zh-CN'] || values['zh-TW'] || ''
}
