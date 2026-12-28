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
type CategoryGlyphProps = {
  category: string
}

export function CategoryGlyph(props: CategoryGlyphProps) {
  return (
    <svg
      className='nocto-cap-glyph'
      viewBox='0 0 64 64'
      width='64'
      height='64'
      aria-hidden='true'
    >
      <circle
        cx='32'
        cy='32'
        r='28'
        fill='rgba(255,107,26,0.08)'
        stroke='rgba(255,176,120,0.45)'
      />
      <circle
        cx='32'
        cy='32'
        r='21'
        fill='none'
        stroke='rgba(255,255,255,0.12)'
      />
      {glyphPath(props.category)}
    </svg>
  )
}

function glyphPath(category: string) {
  if (category === 'moderation') {
    return (
      <path
        d='M32 16l12 5v10c0 8-5 13-12 16-7-3-12-8-12-16V21l12-5z'
        fill='none'
        stroke='#FFB27A'
        strokeWidth='2'
      />
    )
  }
  if (category === 'video') {
    return <path d='M26 22v20l16-10-16-10z' fill='#FFB27A' />
  }
  if (category === 'image') {
    return (
      <path
        d='M20 40l8-10 6 7 4-5 6 8H20z'
        fill='none'
        stroke='#FFB27A'
        strokeWidth='2'
      />
    )
  }
  if (category === 'audio') {
    return (
      <path
        d='M24 28v8M30 24v16M36 20v24M42 26v12'
        stroke='#FFB27A'
        strokeWidth='2.4'
        strokeLinecap='round'
      />
    )
  }
  return (
    <path
      d='M22 26h20M22 32h20M22 38h12'
      stroke='#FFB27A'
      strokeWidth='2.2'
      strokeLinecap='round'
    />
  )
}
