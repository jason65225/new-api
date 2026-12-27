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
import { fallbackNoctoRailBounds } from './nocto-rail'

export type ParticleAlignment = {
  scale: number
  offsetX: number
  offsetY: number
  centerNdcX: number
  centerNdcY: number
  centerX: number
  centerY: number
  railLeft: number
  railRight: number
}

// Worst-case projected |x| of a unit sculpture after shape scale, 3D rotation,
// orbit tilt, and perspective. Alignment clamps scale * this extent to the rail.
export const SCULPTURE_PROJECTED_EXTENT = 1.42

const DESKTOP_RAIL_OUTER = 1256
const DESKTOP_RAIL_PAD = 28
const DESKTOP_RAIL_CONTENT = 1200
const DESKTOP_CENTER_FRAC = 0.685
const DESKTOP_FIT_MUL = [0.96, 0.94, 1.06, 0.95] as const
const DESKTOP_FIT_DX = [0, 0, 0, 0] as const

export function computeParticleAlignment(input: {
  width: number
  height: number
  heroHeight: number
  viewportWidth: number
  viewportHeight: number
  railLeft?: number
  railRight?: number
  slide?: number
}): ParticleAlignment {
  const width = Math.max(320, input.width)
  const height = Math.max(480, input.height)
  const heroH =
    input.heroHeight > 200
      ? Math.min(input.heroHeight, height)
      : Math.max(320, height - 260)
  const viewportWidth = input.viewportWidth || width
  const stacked = width < 860
  const fallback = fallbackNoctoRailBounds(width, viewportWidth)
  const railLeft =
    typeof input.railLeft === 'number' ? input.railLeft : fallback.railLeft
  const railRight =
    typeof input.railRight === 'number' ? input.railRight : fallback.railRight
  const railWidth = Math.max(1, railRight - railLeft)

  if (stacked) {
    const compact = viewportWidth <= 480
    let scale = compact
      ? Math.min(width * 0.22, heroH * 0.13)
      : Math.min(width * 0.28, heroH * 0.16)
    const centerX = (railLeft + railRight) / 2
    const maxOuter = Math.max(24, railWidth * 0.5 - 8)
    scale = Math.min(scale, maxOuter / SCULPTURE_PROJECTED_EXTENT)
    const centerY = compact ? heroH * 0.3 : heroH * 0.32
    return {
      scale,
      offsetX: 0,
      offsetY: 0,
      centerX,
      centerY,
      centerNdcX: (centerX / width) * 2 - 1,
      centerNdcY: -((centerY / height) * 2 - 1),
      railLeft,
      railRight,
    }
  }

  const slide = Math.max(0, Math.min(3, input.slide ?? 0))
  const railSide = Math.max(0, (width - DESKTOP_RAIL_OUTER) / 2)
  const desktopRailLeft = railSide + DESKTOP_RAIL_PAD
  const railW = Math.min(DESKTOP_RAIL_CONTENT, width - 56)
  const cxFrac = (desktopRailLeft + railW * DESKTOP_CENTER_FRAC) / width
  const scaleDesk = Math.min(
    railW * 0.305,
    heroH * 0.54,
    (input.viewportHeight || height) * 0.34
  )
  const fitMul = DESKTOP_FIT_MUL[slide] ?? 1
  const fitDx = DESKTOP_FIT_DX[slide] ?? 0
  const scale = scaleDesk * fitMul
  const centerX = cxFrac * width + fitDx * scale
  const owlLift = slide === 0 ? 0.01 : 0
  const centerY = heroH * 0.575 - owlLift * scale

  return {
    scale,
    offsetX: fitDx * scale,
    offsetY: owlLift * scale,
    centerX,
    centerY,
    centerNdcX: (centerX / width) * 2 - 1,
    centerNdcY: -((centerY / height) * 2 - 1),
    railLeft: desktopRailLeft,
    railRight: desktopRailLeft + railW,
  }
}
