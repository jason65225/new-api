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
/**
 * Application-wide constants
 */

// System Configuration Defaults
export const DEFAULT_SYSTEM_NAME = 'Nocto 灵枭'

export function localizedSystemName(name: string, language?: string | null): string {
  const configured = name.trim()
  if (configured !== '' && configured !== DEFAULT_SYSTEM_NAME && configured !== 'Nocto') {
    return configured
  }
  const lang = (language || '').trim()
  if (lang === 'zhTW' || lang === 'zh-TW' || lang.startsWith('zh-TW') || lang === 'zh-Hant') {
    return 'Nocto 靈梟'
  }
  if (lang === 'ja' || lang.startsWith('ja')) {
    return 'Nocto 霊梟'
  }
  if (lang === 'zhCN' || lang === 'zh' || lang === 'zh-CN' || lang.startsWith('zh-CN') || lang === 'zh-Hans') {
    return DEFAULT_SYSTEM_NAME
  }
  return 'Nocto'
}
export const DEFAULT_LOGO = '/logo.svg'
export const DEFAULT_FAVICON = '/logo.svg'

const DEFAULT_BRAND_LOGOS = new Set([
  DEFAULT_LOGO,
  '/logo.png',
  '/logo.svg',
  '/favicon.ico',
])

export function isDefaultBrandLogo(logo: string | undefined | null): boolean {
  if (!logo) return true
  return DEFAULT_BRAND_LOGOS.has(logo.trim())
}

// LocalStorage Keys
export const STORAGE_KEYS = {
  SYSTEM_NAME: 'system_name',
  LOGO: 'logo',
  FOOTER_HTML: 'footer_html',
} as const
