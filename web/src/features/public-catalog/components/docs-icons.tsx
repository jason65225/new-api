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
type IconProps = {
  name: string
  size?: number
}

export function DocsNavIcon(props: IconProps) {
  const size = props.size ?? 15
  return (
    <svg
      viewBox='0 0 24 24'
      width={size}
      height={size}
      fill='none'
      aria-hidden='true'
    >
      {iconPath(props.name)}
    </svg>
  )
}

function iconPath(name: string) {
  if (name === 'quick-start') {
    return (
      <>
        <path
          d='M7 4.5h7.2L18 8.3V19.5H7V4.5Z'
          stroke='currentColor'
          strokeWidth='1.6'
        />
        <path d='M14 4.5V8.5H18' stroke='currentColor' strokeWidth='1.6' />
      </>
    )
  }
  if (name === 'authentication') {
    return (
      <>
        <circle
          cx='8.5'
          cy='12'
          r='3.2'
          stroke='currentColor'
          strokeWidth='1.6'
        />
        <path
          d='M11.5 12H20v2.4h-2.2V16H15.4v-1.6'
          stroke='currentColor'
          strokeWidth='1.6'
          strokeLinecap='round'
        />
      </>
    )
  }
  if (name === 'async-task-polling') {
    return (
      <>
        <circle
          cx='12'
          cy='12'
          r='7.2'
          stroke='currentColor'
          strokeWidth='1.6'
        />
        <path
          d='M12 8.2V12l2.6 1.8'
          stroke='currentColor'
          strokeWidth='1.6'
          strokeLinecap='round'
        />
      </>
    )
  }
  if (name === 'error-codes') {
    return (
      <>
        <path
          d='M12 4.6 20.2 19H3.8L12 4.6Z'
          stroke='currentColor'
          strokeWidth='1.6'
          strokeLinejoin='round'
        />
        <path
          d='M12 10v4.2'
          stroke='currentColor'
          strokeWidth='1.6'
          strokeLinecap='round'
        />
        <circle cx='12' cy='16.4' r='0.8' fill='currentColor' />
      </>
    )
  }
  if (name === 'cli-tool') {
    return (
      <>
        <rect
          x='3.8'
          y='5.4'
          width='16.4'
          height='13.2'
          rx='1.8'
          stroke='currentColor'
          strokeWidth='1.6'
        />
        <path
          d='m7.2 10.2 2.4 2-2.4 2M12.2 14.2h4.4'
          stroke='currentColor'
          strokeWidth='1.6'
          strokeLinecap='round'
          strokeLinejoin='round'
        />
      </>
    )
  }
  if (name === 'agent-skill') {
    return (
      <>
        <path
          d='M12 3.6v2.2'
          stroke='currentColor'
          strokeWidth='1.6'
          strokeLinecap='round'
        />
        <circle cx='12' cy='3.2' r='0.9' fill='currentColor' />
        <rect
          x='5.4'
          y='6.2'
          width='13.2'
          height='11.4'
          rx='3.2'
          stroke='currentColor'
          strokeWidth='1.6'
        />
        <circle cx='9.3' cy='11.4' r='1.15' fill='currentColor' />
        <circle cx='14.7' cy='11.4' r='1.15' fill='currentColor' />
        <path
          d='M9.2 14.6h5.6'
          stroke='currentColor'
          strokeWidth='1.6'
          strokeLinecap='round'
        />
      </>
    )
  }
  if (name === 'mcp-service') {
    return (
      <>
        <circle
          cx='7.2'
          cy='12'
          r='2.4'
          stroke='currentColor'
          strokeWidth='1.6'
        />
        <circle
          cx='16.8'
          cy='7.4'
          r='2.4'
          stroke='currentColor'
          strokeWidth='1.6'
        />
        <circle
          cx='16.8'
          cy='16.6'
          r='2.4'
          stroke='currentColor'
          strokeWidth='1.6'
        />
        <path
          d='M9.4 11.1 14.5 8.3M9.4 12.9l5.1 2.8'
          stroke='currentColor'
          strokeWidth='1.6'
        />
      </>
    )
  }
  if (name === 'billing-rules') {
    return (
      <>
        <ellipse
          cx='12'
          cy='7'
          rx='6.4'
          ry='2.4'
          stroke='currentColor'
          strokeWidth='1.6'
        />
        <path
          d='M5.6 7v10c0 1.3 2.9 2.4 6.4 2.4s6.4-1.1 6.4-2.4V7'
          stroke='currentColor'
          strokeWidth='1.6'
        />
      </>
    )
  }
  if (name === 'video') {
    return (
      <>
        <rect
          x='3.6'
          y='7'
          width='11.2'
          height='10'
          rx='1.6'
          stroke='currentColor'
          strokeWidth='1.6'
        />
        <path
          d='M14.8 10.2 20 7.8v8.4l-5.2-2.4'
          stroke='currentColor'
          strokeWidth='1.6'
          strokeLinejoin='round'
        />
      </>
    )
  }
  if (name === 'image') {
    return (
      <>
        <rect
          x='4'
          y='5.5'
          width='16'
          height='13'
          rx='1.8'
          stroke='currentColor'
          strokeWidth='1.6'
        />
        <path
          d='m7.2 15.2 3.1-3.4 2.4 2.5 2.2-2.6 2.9 3.5'
          stroke='currentColor'
          strokeWidth='1.6'
          strokeLinejoin='round'
        />
      </>
    )
  }
  if (name === 'audio') {
    return (
      <path
        d='M5 12h1.6M8.4 8.4v7.2M12 6.2v11.6M15.6 8.4v7.2M19 12h1.6'
        stroke='currentColor'
        strokeWidth='1.6'
        strokeLinecap='round'
      />
    )
  }
  return (
    <>
      <rect
        x='4'
        y='5.5'
        width='16'
        height='13'
        rx='1.8'
        stroke='currentColor'
        strokeWidth='1.6'
      />
      <path
        d='m8 10 2.2 2L8 14'
        stroke='currentColor'
        strokeWidth='1.6'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
      <path
        d='M12.4 14.2h3.6'
        stroke='currentColor'
        strokeWidth='1.6'
        strokeLinecap='round'
      />
    </>
  )
}
