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
export const NOCTO_ICON_NAMES = [
  'mark',
  'wordmark',
  'wordmark-zh',
  'horizontal',
  'stacked',
  'horizontal-zh',
  'stacked-zh',
] as const

export type NoctoIconName = (typeof NOCTO_ICON_NAMES)[number]

export const NOCTO_ICON_VIEWBOX: Record<
  NoctoIconName,
  { width: number; height: number }
> = {
  mark: { width: 512, height: 512 },
  wordmark: { width: 960, height: 240 },
  'wordmark-zh': { width: 800, height: 447 },
  horizontal: { width: 1327, height: 496 },
  stacked: { width: 838, height: 757 },
  'horizontal-zh': { width: 1866, height: 502 },
  'stacked-zh': { width: 838, height: 917 },
}

export function noctoSymbolId(name: NoctoIconName): string {
  return `icon-nocto-${name}`
}

export function isChineseBrandLocale(language: string | undefined): boolean {
  if (!language) return false
  const normalized = language.toLowerCase()
  return (
    normalized === 'zh' ||
    normalized === 'zh-cn' ||
    normalized === 'zh-tw' ||
    normalized.startsWith('zh-')
  )
}

export function noctoLockupName(
  language: string | undefined,
  layout: 'horizontal' | 'stacked' = 'horizontal'
): NoctoIconName {
  if (layout === 'stacked') {
    return isChineseBrandLocale(language) ? 'stacked-zh' : 'stacked'
  }
  return isChineseBrandLocale(language) ? 'horizontal-zh' : 'horizontal'
}
