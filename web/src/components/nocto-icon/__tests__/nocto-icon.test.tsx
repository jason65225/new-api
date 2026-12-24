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
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'vitest'

import spriteMarkup from '@/assets/nocto-icons.svg?raw'

import { NoctoIcon } from '../nocto-icon'
import { noctoLockupName } from '../nocto-icon-names'
import { NoctoIconSprite } from '../nocto-icon-sprite'
import { SystemLogo } from '../system-logo'

afterEach(() => {
  cleanup()
})

describe('Nocto icon sprite', () => {
  test('sprite keeps orange accents and converts white fills to currentColor', () => {
    expect(spriteMarkup).toContain('id="icon-nocto-mark"')
    expect(spriteMarkup).toContain('id="icon-nocto-wordmark"')
    expect(spriteMarkup).toContain('id="icon-nocto-wordmark-zh"')
    expect(spriteMarkup).toContain('id="icon-nocto-horizontal"')
    expect(spriteMarkup).toContain('id="icon-nocto-stacked"')
    expect(spriteMarkup).toContain('id="icon-nocto-horizontal-zh"')
    expect(spriteMarkup).toContain('id="icon-nocto-stacked-zh"')
    expect(spriteMarkup).toContain('fill="currentColor"')
    expect(spriteMarkup).toContain('fill="#FF6B1A"')
    expect(spriteMarkup.toUpperCase()).not.toContain('#FFFFFF')
  })

  test('NoctoIcon references the matching sprite symbol', () => {
    const { container } = render(
      <>
        <NoctoIconSprite />
        <NoctoIcon name='mark' title='Nocto 灵枭' size={32} />
      </>
    )

    expect(container.querySelector('#icon-nocto-mark')).not.toBeNull()
    expect(container.querySelector('use')).toHaveAttribute(
      'href',
      '#icon-nocto-mark'
    )
    expect(container.querySelector('svg[role="img"]')).toHaveAttribute(
      'aria-label',
      'Nocto 灵枭'
    )
  })

  test('Chinese locales pick the bilingual lockup', () => {
    expect(noctoLockupName('zh')).toBe('horizontal-zh')
    expect(noctoLockupName('zh-TW')).toBe('horizontal-zh')
    expect(noctoLockupName('en')).toBe('horizontal')
    expect(noctoLockupName('zh', 'stacked')).toBe('stacked-zh')
  })

  test('Simplified Chinese interface code zhCN picks the bilingual horizontal lockup', () => {
    expect(noctoLockupName('zhCN')).toBe('horizontal-zh')
  })

  test('Traditional Chinese interface code zhTW picks the bilingual horizontal lockup', () => {
    expect(noctoLockupName('zhTW')).toBe('horizontal-zh')
  })

  test('Simplified Chinese interface code zhCN picks the bilingual stacked lockup', () => {
    expect(noctoLockupName('zhCN', 'stacked')).toBe('stacked-zh')
  })

  test('Traditional Chinese interface code zhTW picks the bilingual stacked lockup', () => {
    expect(noctoLockupName('zhTW', 'stacked')).toBe('stacked-zh')
  })

  test('hyphenated and underscored Chinese tags pick the bilingual lockup', () => {
    expect(noctoLockupName('zh-CN')).toBe('horizontal-zh')
    expect(noctoLockupName('zh_CN')).toBe('horizontal-zh')
    expect(noctoLockupName('zh_TW')).toBe('horizontal-zh')
    expect(noctoLockupName('zh-Hans')).toBe('horizontal-zh')
    expect(noctoLockupName('zh-Hant')).toBe('horizontal-zh')
  })

  test('non-Chinese interface languages keep the English lockup', () => {
    expect(noctoLockupName('ja')).toBe('horizontal')
    expect(noctoLockupName('fr')).toBe('horizontal')
    expect(noctoLockupName('ru')).toBe('horizontal')
    expect(noctoLockupName('vi')).toBe('horizontal')
    expect(noctoLockupName('ja', 'stacked')).toBe('stacked')
  })
})

describe('SystemLogo override', () => {
  test('default logo renders the Nocto mark instead of an image', () => {
    const { container } = render(
      <>
        <NoctoIconSprite />
        <SystemLogo logo='/logo.svg' alt='Nocto 灵枭' />
      </>
    )

    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('use')).toHaveAttribute(
      'href',
      '#icon-nocto-mark'
    )
  })

  test('custom logo URL keeps the admin image override', () => {
    const { container } = render(
      <SystemLogo logo='https://cdn.example.com/custom.png' alt='Custom' />
    )

    const image = container.querySelector('img')
    expect(image).toHaveAttribute('src', 'https://cdn.example.com/custom.png')
    expect(image).toHaveAttribute('alt', 'Custom')
    expect(container.querySelector('use')).toBeNull()
  })
})
