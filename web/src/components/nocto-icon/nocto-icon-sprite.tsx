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
import { useLayoutEffect, useRef } from 'react'

import spriteMarkup from '@/assets/nocto-icons.svg?raw'

const NOCTO_ICON_SPRITE_ID = 'nocto-icon-sprite'

export function NoctoIconSprite() {
  const hostRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const host = hostRef.current
    if (!host || host.firstChild) return
    const parsed = new DOMParser().parseFromString(
      spriteMarkup,
      'image/svg+xml'
    )
    host.appendChild(document.importNode(parsed.documentElement, true))
  }, [])

  return (
    <div
      ref={hostRef}
      id={NOCTO_ICON_SPRITE_ID}
      aria-hidden='true'
      className='pointer-events-none absolute h-0 w-0 overflow-hidden'
    />
  )
}
