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

import {
  convertDetectedLanguage,
  interfaceLanguageOptionsForRole,
  normalizeInterfaceLanguage,
  publicInterfaceLanguage,
} from './languages'

describe('convertDetectedLanguage', () => {
  test('maps browser BCP-47 Chinese tags onto interface codes', () => {
    expect(convertDetectedLanguage('zh-TW')).toBe('zhTW')
    expect(convertDetectedLanguage('zh-HK')).toBe('zhTW')
    expect(convertDetectedLanguage('zh-MO')).toBe('zhTW')
    expect(convertDetectedLanguage('zh-Hant-TW')).toBe('zhTW')
    expect(convertDetectedLanguage('zh')).toBe('zhTW')
    expect(convertDetectedLanguage('zh-CN')).toBe('zhTW')
    expect(convertDetectedLanguage('zh-Hans')).toBe('zhTW')
  })

  test('keeps already-normalized interface codes stable (localStorage round-trip)', () => {
    expect(convertDetectedLanguage('zhTW')).toBe('zhTW')
    expect(convertDetectedLanguage('zhCN')).toBe('zhCN')
  })

  test('passes non-Chinese values through unchanged', () => {
    expect(convertDetectedLanguage('en')).toBe('en')
    expect(convertDetectedLanguage('fr-FR')).toBe('fr-FR')
    expect(convertDetectedLanguage('ja')).toBe('ja')
  })

  test('normalizes Spanish browser tags onto the es interface code', () => {
    expect(convertDetectedLanguage('es')).toBe('es')
    expect(convertDetectedLanguage('es-ES')).toBe('es')
    expect(convertDetectedLanguage('es-MX')).toBe('es')
  })
})

describe('normalizeInterfaceLanguage', () => {
  test('maps Spanish tags onto es and keeps public language order', () => {
    expect(normalizeInterfaceLanguage('es')).toBe('es')
    expect(normalizeInterfaceLanguage('es-ES')).toBe('es')
    expect(normalizeInterfaceLanguage('es_419')).toBe('es')
    expect(interfaceLanguageOptionsForRole(1).map((item) => item.code)).toEqual(
      ['zhTW', 'en', 'es', 'fr', 'ru', 'ja', 'vi']
    )
  })
})

describe('publicInterfaceLanguage', () => {
  test('hides Simplified Chinese unless the signed-in user is an admin', () => {
    expect(publicInterfaceLanguage('zhCN', 1)).toBe('zhTW')
    expect(publicInterfaceLanguage('zh-CN', undefined)).toBe('zhTW')
    expect(publicInterfaceLanguage('zh', undefined)).toBe('zhTW')
    expect(publicInterfaceLanguage('zhCN', 10)).toBe('zhCN')
    expect(
      interfaceLanguageOptionsForRole(1).some((item) => item.code === 'zhCN')
    ).toBe(false)
    expect(
      interfaceLanguageOptionsForRole(10).some((item) => item.code === 'zhCN')
    ).toBe(true)
  })
})
