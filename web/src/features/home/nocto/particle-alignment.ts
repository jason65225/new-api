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
export type ParticleAlignment = {
  scale: number
  offsetX: number
  offsetY: number
  centerNdcX: number
  centerNdcY: number
  centerX: number
  centerY: number
}

export function computeParticleAlignment(input: {
  width: number
  height: number
  heroHeight: number
  viewportWidth: number
  viewportHeight: number
}): ParticleAlignment {
  const width = Math.max(320, input.width)
  const height = Math.max(480, input.height)
  const heroH =
    input.heroHeight > 200
      ? Math.min(input.heroHeight, height)
      : Math.max(320, height - 260)
  const viewportWidth = input.viewportWidth || width
  const stacked = viewportWidth <= 1024 || width < 860

  if (stacked) {
    const compact = viewportWidth <= 480
    const scale = compact
      ? Math.min(width * 0.24, heroH * 0.15)
      : Math.min(width * 0.3, heroH * 0.18)
    const centerX = width * 0.5
    const centerY = compact ? heroH * 0.9 : heroH * 0.86
    return {
      scale,
      offsetX: 0,
      offsetY: 0,
      centerX,
      centerY,
      centerNdcX: (centerX / width) * 2 - 1,
      centerNdcY: -((centerY / height) * 2 - 1),
    }
  }

  const leftCopyEnd = Math.min(width * 0.5, 620 + 84)
  const rightArrowPad = viewportWidth >= 1440 ? 88 : 76
  const available = Math.max(280, width - leftCopyEnd - rightArrowPad)
  const scale = Math.min(
    available * 0.46,
    heroH * 0.4,
    input.viewportHeight * 0.3,
    width * 0.24
  )
  const offsetX = viewportWidth >= 1600 ? 12 : 0
  const offsetY = heroH > 680 ? -8 : 0
  const centerX = leftCopyEnd + available * 0.52 + offsetX
  const centerY = heroH * 0.575 + offsetY

  return {
    scale,
    offsetX,
    offsetY,
    centerX,
    centerY,
    centerNdcX: (centerX / width) * 2 - 1,
    centerNdcY: -((centerY / height) * 2 - 1),
  }
}
