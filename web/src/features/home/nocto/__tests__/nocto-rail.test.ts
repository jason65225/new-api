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
  NOCTO_RAIL_MAX_WIDTH,
  NOCTO_RAIL_PAD,
  NOCTO_RAIL_PAD_NARROW,
  fallbackNoctoRailBounds,
  measureNoctoRailBounds,
} from '../nocto-rail'

describe('Nocto page rail', () => {
  test('uses the current 1200px rail and 28px desktop padding', () => {
    expect(NOCTO_RAIL_MAX_WIDTH).toBe(1200)
    expect(NOCTO_RAIL_PAD).toBe(28)
    expect(NOCTO_RAIL_PAD_NARROW).toBe(20)
  })

  test('centers the content rail on a 1440px canvas', () => {
    const rail = fallbackNoctoRailBounds(1440, 1440)
    expect(rail.railLeft).toBe(148)
    expect(rail.railRight).toBe(1292)
    expect(rail.railWidth).toBe(1144)
  })

  test('measures live content bounds from the rendered rail element', () => {
    const canvas = document.createElement('canvas')
    const rail = document.createElement('div')
    canvas.getBoundingClientRect = () =>
      ({
        left: 0,
        right: 1440,
        width: 1440,
        top: 0,
        bottom: 900,
        height: 900,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect
    rail.getBoundingClientRect = () =>
      ({
        left: 120,
        right: 1320,
        width: 1200,
        top: 80,
        bottom: 700,
        height: 620,
        x: 120,
        y: 80,
        toJSON: () => ({}),
      }) as DOMRect
    rail.style.paddingLeft = '28px'
    rail.style.paddingRight = '28px'
    document.body.append(canvas, rail)
    const measured = measureNoctoRailBounds(rail, canvas)
    expect(measured).not.toBeNull()
    expect(measured?.railLeft).toBe(148)
    expect(measured?.railRight).toBe(1292)
    expect(measured?.railWidth).toBe(1144)
    canvas.remove()
    rail.remove()
  })
})
