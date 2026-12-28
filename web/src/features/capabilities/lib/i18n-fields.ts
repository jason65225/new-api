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

export const CAPABILITY_PUBLIC_LOCALES = [
  'zh-TW',
  'en',
  'es',
  'fr',
  'ru',
  'ja',
  'vi',
] as const

export function stringifyI18nField(value: CapabilityI18n): string {
  return JSON.stringify({
    'zh-CN': value['zh-CN'] || '',
    'zh-TW': value['zh-TW'] || '',
    en: value.en || '',
    es: value.es || '',
    fr: value.fr || '',
    ru: value.ru || '',
    ja: value.ja || '',
    vi: value.vi || '',
  })
}

export function capabilityDisplayName(
  raw: string | CapabilityI18n | undefined,
  locale: string
): string {
  const values = parseI18nField(raw)
  let requested = locale
  if (
    locale.startsWith('zh-TW') ||
    locale === 'zhTW' ||
    locale.startsWith('zh')
  ) {
    requested = 'zh-TW'
  } else if (locale === 'es' || locale.startsWith('es')) {
    requested = 'es'
  }
  const order = [requested, 'en', 'zh-TW', 'zh-CN']
  for (const key of order) {
    const text = values[key as keyof CapabilityI18n]
    if (text?.trim()) return text
  }
  return (
    Object.values(values).find(
      (text) => typeof text === 'string' && text.trim()
    ) || ''
  )
}
