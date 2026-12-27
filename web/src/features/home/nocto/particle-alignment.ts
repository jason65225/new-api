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

const DESKTOP_CENTER_MIN = 0.72
const DESKTOP_CENTER_MAX = 0.76
const DESKTOP_CENTER_TARGET = 0.74
const DESKTOP_COPY_CLEAR = 0.46
const DESKTOP_RIGHT_INSET = 8
const DESKTOP_SCALE_BOOST = 1.18

export function computeParticleAlignment(input: {
  width: number
  height: number
  heroHeight: number
  viewportWidth: number
  viewportHeight: number
  railLeft?: number
  railRight?: number
}): ParticleAlignment {
  const width = Math.max(320, input.width)
  const height = Math.max(480, input.height)
  const heroH =
    input.heroHeight > 200
      ? Math.min(input.heroHeight, height)
      : Math.max(320, height - 260)
  const viewportWidth = input.viewportWidth || width
  const stacked = viewportWidth < 1024 || width < 860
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

  const minCenter = railLeft + railWidth * DESKTOP_CENTER_MIN
  const maxCenter = railLeft + railWidth * DESKTOP_CENTER_MAX
  const targetCenter = railLeft + railWidth * DESKTOP_CENTER_TARGET
  const copyClear = railLeft + railWidth * DESKTOP_COPY_CLEAR
  const maxRight = railRight - DESKTOP_RIGHT_INSET
  let scale =
    Math.min(width * 0.262, (input.viewportHeight || height) * 0.292) *
    DESKTOP_SCALE_BOOST
  let centerX = Math.min(maxCenter, Math.max(minCenter, targetCenter))
  const maxOuter = Math.max(
    24,
    Math.min(centerX - copyClear, maxRight - centerX)
  )
  scale = Math.min(scale, maxOuter / SCULPTURE_PROJECTED_EXTENT)
  const outer = scale * SCULPTURE_PROJECTED_EXTENT
  if (centerX + outer > maxRight) centerX = maxRight - outer
  if (centerX - outer < copyClear) centerX = copyClear + outer
  centerX = Math.min(maxCenter, Math.max(minCenter, centerX))
  const centerY = heroH * 0.575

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
