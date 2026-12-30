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
  fallbackNoctoRailBounds,
} from '../nocto-rail'
import {
  SCULPTURE_PROJECTED_EXTENT,
  computeParticleAlignment,
} from '../particle-alignment'

function desktopRail(viewportWidth: number) {
  return fallbackNoctoRailBounds(viewportWidth, viewportWidth)
}

describe('computeParticleAlignment', () => {
  test.each([1280, 1440])(
    'keeps the 1200px-rail baseline at %ipx independent of slide',
    (viewportWidth) => {
      const aligned = computeParticleAlignment({
        width: viewportWidth,
        height: 900,
        heroHeight: 640,
        viewportWidth,
        viewportHeight: 900,
      })
      const railSide = Math.max(0, (viewportWidth - 1256) / 2)
      const railLeft = railSide + 28
      const railW = Math.min(1200, viewportWidth - 56)
      const baseScale = Math.min(railW * 0.305, 640 * 0.54, 900 * 0.34)
      expect(aligned.centerX).toBeCloseTo(railLeft + railW * 0.685, 5)
      expect(aligned.scale).toBeCloseTo(baseScale, 5)
      expect(aligned.centerY).toBeCloseTo(640 * 0.575, 5)
      expect(aligned.offsetX).toBe(0)
      expect(aligned.offsetY).toBe(0)
    }
  )

  test('keeps 1440x820 desktop scale equal to the rail baseline', () => {
    const aligned = computeParticleAlignment({
      width: 1440,
      height: 924,
      heroHeight: 664,
      viewportWidth: 1440,
      viewportHeight: 820,
    })
    const baseScale = Math.min(1200 * 0.305, 664 * 0.54, 820 * 0.34)
    expect(aligned.scale).toBeCloseTo(baseScale, 5)
    expect(aligned.centerX).toBeCloseTo(120 + 1200 * 0.685, 5)
    expect(aligned.centerY).toBeCloseTo(664 * 0.575, 5)
  })

  test.each([
    [1920, 1080, 700],
    [2560, 1440, 700],
  ] as const)(
    'grows with viewport width then stays clear of the arrow at %ix%i',
    (viewportWidth, viewportHeight, heroHeight) => {
      const first = computeParticleAlignment({
        width: viewportWidth,
        height: heroHeight + 260,
        heroHeight,
        viewportWidth,
        viewportHeight,
      })
      const second = computeParticleAlignment({
        width: viewportWidth,
        height: heroHeight + 260,
        heroHeight,
        viewportWidth,
        viewportHeight,
      })
      const railSide = Math.max(0, (viewportWidth - 1256) / 2)
      const railLeft = railSide + 28
      const railW = 1200
      const centerX = railLeft + railW * 0.685
      const centerY = heroHeight * 0.575
      const baseScale = Math.min(
        railW * 0.305,
        heroHeight * 0.54,
        viewportHeight * 0.34
      )
      const arrowRailW = 1368
      const arrowLeft = (viewportWidth - arrowRailW) / 2 + arrowRailW - 16 - 40
      const rightLimit = arrowLeft - 28
      expect(first.scale).toBe(second.scale)
      expect(first.centerX).toBeCloseTo(centerX, 5)
      expect(first.centerY).toBeCloseTo(centerY, 5)
      expect(first.centerX + first.scale * 1.357).toBeLessThanOrEqual(
        rightLimit + 1e-6
      )
      expect(first.centerY - first.scale * 1.05).toBeGreaterThanOrEqual(
        72 - 1e-6
      )
      expect(first.centerY + first.scale * 1.05).toBeLessThanOrEqual(
        heroHeight - 22 + 1e-6
      )
      expect(first.scale).toBeGreaterThan(0)
      expect(first.scale).toBeLessThanOrEqual(baseScale * 1.3)
    }
  )

  test('does not let a 1920px sculpture follow the full viewport past the 1200px rail', () => {
    const rail = desktopRail(1920)
    const aligned = computeParticleAlignment({
      width: 1920,
      height: 1080,
      heroHeight: 640,
      viewportWidth: 1920,
      viewportHeight: 1080,
      railLeft: rail.railLeft,
      railRight: rail.railRight,
    })
    expect(rail.railRight).toBe(
      (1920 - NOCTO_RAIL_MAX_WIDTH) / 2 + NOCTO_RAIL_MAX_WIDTH - NOCTO_RAIL_PAD
    )
    expect(aligned.railRight).toBe(rail.railRight)
    expect(aligned.railRight).toBe(360 + 1200 - NOCTO_RAIL_PAD)
    expect(aligned.centerX).toBeCloseTo(360 + 1200 * 0.685, 5)
    expect(aligned.centerX + aligned.scale).toBeLessThan(1920 - 76)
  })

  test('centers and shrinks the sculpture on a 390px mobile viewport', () => {
    const rail = fallbackNoctoRailBounds(390, 390)
    const aligned = computeParticleAlignment({
      width: 390,
      height: 720,
      heroHeight: 640,
      viewportWidth: 390,
      viewportHeight: 844,
      railLeft: rail.railLeft,
      railRight: rail.railRight,
    })
    const outer = aligned.scale * SCULPTURE_PROJECTED_EXTENT
    expect(aligned.centerX).toBeCloseTo((rail.railLeft + rail.railRight) / 2, 0)
    expect(aligned.scale).toBeLessThan(110)
    expect(aligned.centerY).toBeLessThan(240)
    expect(aligned.centerY - aligned.scale).toBeGreaterThan(40)
    expect(aligned.centerX - outer).toBeGreaterThanOrEqual(rail.railLeft)
    expect(aligned.centerX + outer).toBeLessThanOrEqual(rail.railRight)
  })
})
