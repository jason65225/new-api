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

import { capabilityDisplayName, parseI18nField } from '../i18n-fields'

describe('capabilityDisplayName', () => {
  const raw = JSON.stringify({
    'zh-CN': '视频去水印',
    'zh-TW': '影片去浮水印',
    en: 'Video watermark removal',
  })

  test('returns the matching locale and falls back when a locale is empty', () => {
    expect(capabilityDisplayName(raw, 'zhCN')).toBe('影片去浮水印')
    expect(capabilityDisplayName(raw, 'zhTW')).toBe('影片去浮水印')
    expect(capabilityDisplayName(raw, 'en')).toBe('Video watermark removal')
    expect(capabilityDisplayName('{"en":"Only English"}', 'zhCN')).toBe(
      'Only English'
    )
  })

  test('returns an empty object when the stored JSON is invalid', () => {
    expect(parseI18nField('{')).toEqual({})
  })
})
