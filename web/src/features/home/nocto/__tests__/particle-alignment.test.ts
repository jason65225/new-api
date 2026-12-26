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

import { computeParticleAlignment } from '../particle-alignment'

describe('computeParticleAlignment', () => {
  test('keeps desktop sculptures in the right column and clear of the right arrow', () => {
    const aligned = computeParticleAlignment({
      width: 1440,
      height: 900,
      heroHeight: 640,
      viewportWidth: 1440,
      viewportHeight: 900,
    })
    expect(aligned.centerX).toBeGreaterThan(900)
    expect(aligned.centerY).toBeCloseTo(640 * 0.575, 5)
    expect(aligned.scale).toBeGreaterThan(180)
    expect(aligned.centerX - aligned.scale).toBeGreaterThan(148 + 680)
    expect(aligned.centerX + aligned.scale).toBeLessThan(1440 - 64)
  })

  test('centers and shrinks the sculpture on a 390px mobile viewport', () => {
    const aligned = computeParticleAlignment({
      width: 390,
      height: 720,
      heroHeight: 640,
      viewportWidth: 390,
      viewportHeight: 844,
    })
    expect(aligned.centerX).toBeCloseTo(195, 0)
    expect(aligned.scale).toBeLessThan(110)
    expect(aligned.centerY).toBeLessThan(240)
    expect(aligned.centerY - aligned.scale).toBeGreaterThan(40)
  })
})
