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
import { cn } from '@/lib/utils'

import {
  NOCTO_ICON_VIEWBOX,
  noctoSymbolId,
  type NoctoIconName,
} from './nocto-icon-names'

export interface NoctoIconProps {
  name: NoctoIconName
  className?: string
  size?: number
  width?: number | string
  height?: number | string
  title?: string
}

export function NoctoIcon(props: NoctoIconProps) {
  const viewBox = NOCTO_ICON_VIEWBOX[props.name]
  const height = props.height ?? props.size ?? 24
  const width =
    props.width ??
    (typeof height === 'number'
      ? (height * viewBox.width) / viewBox.height
      : undefined)
  const labelled = Boolean(props.title)

  return (
    <svg
      xmlns='http://www.w3.org/2000/svg'
      viewBox={`0 0 ${viewBox.width} ${viewBox.height}`}
      width={width}
      height={height}
      className={cn('inline-block shrink-0 text-current', props.className)}
      role={labelled ? 'img' : undefined}
      aria-hidden={labelled ? undefined : true}
      aria-label={props.title}
      focusable='false'
    >
      {props.title ? <title>{props.title}</title> : null}
      <use href={`#${noctoSymbolId(props.name)}`} />
    </svg>
  )
}
