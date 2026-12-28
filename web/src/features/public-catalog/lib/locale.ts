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
import type { CapabilityI18n } from '@/features/capabilities/types'

const PUBLIC_LOCALE_KEYS = [
  'zh-TW',
  'en',
  'es',
  'fr',
  'ru',
  'ja',
  'vi',
] as const

export function capabilityLocaleKey(language?: string | null): string {
  const value = (language || 'en').trim()
  if (
    value === 'zhTW' ||
    value === 'zh-TW' ||
    value === 'zh-Hant' ||
    value.startsWith('zh-TW') ||
    value.startsWith('zh-Hant')
  ) {
    return 'zh-TW'
  }
  if (
    value === 'zhCN' ||
    value === 'zh-CN' ||
    value === 'zh-Hans' ||
    value === 'zh'
  ) {
    return 'zh-CN'
  }
  if (value === 'es' || value.startsWith('es')) return 'es'
  if (value === 'fr' || value.startsWith('fr')) return 'fr'
  if (value === 'ru' || value.startsWith('ru')) return 'ru'
  if (value === 'ja' || value.startsWith('ja')) return 'ja'
  if (value === 'vi' || value.startsWith('vi')) return 'vi'
  return 'en'
}

export function capabilityLocaleFallbacks(language?: string | null): string[] {
  const requested = capabilityLocaleKey(language)
  if (requested === 'zh-TW') return ['zh-TW', 'en']
  if (requested === 'zh-CN') return ['zh-CN', 'zh-TW', 'en']
  if (requested === 'en') return ['en', 'zh-TW']
  return [requested, 'en', 'zh-TW']
}

export function localizedCapabilityText(
  values: CapabilityI18n | string | undefined,
  language?: string | null,
  fallback = ''
): string {
  const map = parseLocaleMap(values)
  for (const key of capabilityLocaleFallbacks(language)) {
    const text = map[key as keyof CapabilityI18n]
    if (text?.trim()) return text.trim()
  }
  for (const key of PUBLIC_LOCALE_KEYS) {
    const text = map[key]
    if (text?.trim()) return text.trim()
  }
  const leftover = Object.values(map).find(
    (text) => typeof text === 'string' && text.trim()
  )
  if (leftover?.trim()) return leftover.trim()
  return fallback
}

export function parseLocaleMap(
  values: CapabilityI18n | string | undefined
): CapabilityI18n {
  if (!values) return {}
  if (typeof values !== 'string') return values
  try {
    const parsed = JSON.parse(values) as CapabilityI18n
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}
