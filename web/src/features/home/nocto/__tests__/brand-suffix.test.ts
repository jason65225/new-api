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
import { describe, expect, test } from 'vitest'

import { brandLocaleSuffix, noctoLocaleFromLanguage } from '../nocto-copy'

describe('Nocto brand locale suffix', () => {
  test('shows Chinese and Japanese suffixes and hides the others', () => {
    expect(brandLocaleSuffix('zhCN')).toBe('靈梟')
    expect(brandLocaleSuffix('zhTW')).toBe('靈梟')
    expect(brandLocaleSuffix('ja')).toBe('霊梟')
    expect(brandLocaleSuffix('en')).toBeNull()
    expect(brandLocaleSuffix('es')).toBeNull()
    expect(brandLocaleSuffix('fr')).toBeNull()
    expect(brandLocaleSuffix('ru')).toBeNull()
    expect(brandLocaleSuffix('vi')).toBeNull()
  })

  test('maps interface language codes onto locked homepage locales', () => {
    expect(noctoLocaleFromLanguage('zhTW')).toBe('zh-Hant')
    expect(noctoLocaleFromLanguage('zh-TW')).toBe('zh-Hant')
    expect(noctoLocaleFromLanguage('zh')).toBe('zh-Hant')
    expect(noctoLocaleFromLanguage('zhCN')).toBe('zh-Hant')
    expect(noctoLocaleFromLanguage('zh-CN')).toBe('zh-Hant')
    expect(noctoLocaleFromLanguage('zh-Hans')).toBe('zh-Hant')
    expect(noctoLocaleFromLanguage('en')).toBe('en')
    expect(noctoLocaleFromLanguage('es')).toBe('es')
    expect(noctoLocaleFromLanguage('es-MX')).toBe('es')
    expect(noctoLocaleFromLanguage('ja')).toBe('ja')
    expect(noctoLocaleFromLanguage('fr')).toBe('fr')
    expect(noctoLocaleFromLanguage('ru')).toBe('ru')
    expect(noctoLocaleFromLanguage('vi')).toBe('vi')
  })
})
