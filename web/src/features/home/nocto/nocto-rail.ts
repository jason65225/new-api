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
export const NOCTO_RAIL_MAX_WIDTH = 1200
export const NOCTO_RAIL_PAD = 28
export const NOCTO_RAIL_PAD_NARROW = 20
export const NOCTO_RAIL_NARROW_MAX = 768

export type NoctoRailBounds = {
  railLeft: number
  railRight: number
  railWidth: number
}

export function noctoRailPad(viewportWidth: number): number {
  if (viewportWidth <= NOCTO_RAIL_NARROW_MAX) return NOCTO_RAIL_PAD_NARROW
  return NOCTO_RAIL_PAD
}

export function fallbackNoctoRailBounds(
  canvasWidth: number,
  viewportWidth: number
): NoctoRailBounds {
  const width = Math.max(320, canvasWidth)
  const outerWidth = Math.min(width, NOCTO_RAIL_MAX_WIDTH)
  const outerLeft = (width - outerWidth) / 2
  const pad = noctoRailPad(viewportWidth || width)
  const railLeft = outerLeft + pad
  const railRight = outerLeft + outerWidth - pad
  return {
    railLeft,
    railRight,
    railWidth: Math.max(0, railRight - railLeft),
  }
}

export function measureNoctoRailBounds(
  railEl: HTMLElement | null,
  canvasEl: HTMLElement | null
): NoctoRailBounds | null {
  if (!railEl || !canvasEl) return null
  const railRect = railEl.getBoundingClientRect()
  const canvasRect = canvasEl.getBoundingClientRect()
  if (!railRect.width || !canvasRect.width) return null
  const style = getComputedStyle(railEl)
  const padLeft = Number.parseFloat(style.paddingLeft) || 0
  const padRight = Number.parseFloat(style.paddingRight) || 0
  const railLeft = railRect.left - canvasRect.left + padLeft
  const railRight = railRect.right - canvasRect.left - padRight
  return {
    railLeft,
    railRight,
    railWidth: Math.max(0, railRight - railLeft),
  }
}
