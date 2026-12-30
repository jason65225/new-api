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
export function MediaToolsChannelIcon(props: { size?: number; idSuffix?: string }) {
  const size = props.size ?? 24
  const suffix = props.idSuffix || 'mt'
  return (
    <svg
      width={size}
      height={size}
      viewBox='0 0 32 32'
      fill='none'
      aria-hidden='true'
    >
      <defs>
        <linearGradient
          id={`xjg1_${suffix}`}
          x1='4'
          y1='3'
          x2='28'
          y2='29'
          gradientUnits='userSpaceOnUse'
        >
          <stop offset='0' stopColor='#22D3EE' />
          <stop offset='1' stopColor='#6366F1' />
        </linearGradient>
        <linearGradient
          id={`xjg2_${suffix}`}
          x1='16'
          y1='6'
          x2='16'
          y2='27'
          gradientUnits='userSpaceOnUse'
        >
          <stop offset='0' stopColor='#A5F3FC' />
          <stop offset='1' stopColor='#818CF8' />
        </linearGradient>
      </defs>
      <path
        d='M16 2.8l11.4 6.6v13.2L16 29.2 4.6 22.6V9.4L16 2.8z'
        stroke={`url(#xjg1_${suffix})`}
        strokeWidth='1.6'
        strokeLinejoin='round'
      />
      <path
        d='M16 7.2l3 5.9 6.3 1.1-4.5 4.6.9 6.4L16 22.3l-5.7 2.9.9-6.4-4.5-4.6 6.3-1.1 3-5.9z'
        fill={`url(#xjg2_${suffix})`}
        fillOpacity='0.9'
      />
      <path
        d='M16 7.2v15.1M9.7 14.2l6.3 8.1 6.3-8.1'
        stroke='#0B0D0F'
        strokeOpacity='0.45'
        strokeWidth='0.9'
        strokeLinejoin='round'
      />
    </svg>
  )
}
