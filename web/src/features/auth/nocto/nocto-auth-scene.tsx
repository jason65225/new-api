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
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

const LATENCY_VALUES = ['118ms', '124ms', '121ms', '128ms', '116ms', '123ms']

const CODE_LINES: Array<Array<{ x: number; w: number; fill: string; o: number }>> =
  [
    [
      { x: 362, w: 26, fill: '#FF8A4C', o: 0.92 },
      { x: 394, w: 48, fill: '#60A5FA', o: 0.85 },
      { x: 448, w: 20, fill: '#A78BFA', o: 0.8 },
      { x: 534, w: 44, fill: '#FF8A4C', o: 0.9 },
      { x: 584, w: 32, fill: '#22D3EE', o: 0.85 },
    ],
    [
      { x: 372, w: 38, fill: '#22D3EE', o: 0.85 },
      { x: 416, w: 42, fill: '#94A3B8', o: 0.65 },
      { x: 534, w: 22, fill: '#A78BFA', o: 0.82 },
      { x: 562, w: 66, fill: '#60A5FA', o: 0.78 },
    ],
    [
      { x: 372, w: 56, fill: '#A78BFA', o: 0.88 },
      { x: 434, w: 28, fill: '#FF6B1A', o: 0.9 },
      { x: 546, w: 58, fill: '#FF8A4C', o: 0.86 },
      { x: 610, w: 24, fill: '#94A3B8', o: 0.65 },
    ],
    [
      { x: 382, w: 32, fill: '#60A5FA', o: 0.8 },
      { x: 420, w: 36, fill: '#22D3EE', o: 0.85 },
      { x: 546, w: 34, fill: '#22D3EE', o: 0.88 },
      { x: 586, w: 46, fill: '#A78BFA', o: 0.75 },
    ],
    [
      { x: 372, w: 74, fill: '#FF8A4C', o: 0.9 },
      { x: 452, w: 18, fill: '#60A5FA', o: 0.72 },
      { x: 534, w: 78, fill: '#FF6B1A', o: 0.88 },
    ],
    [
      { x: 362, w: 20, fill: '#94A3B8', o: 0.6 },
      { x: 388, w: 62, fill: '#60A5FA', o: 0.82 },
      { x: 534, w: 38, fill: '#60A5FA', o: 0.8 },
      { x: 578, w: 48, fill: '#22D3EE', o: 0.84 },
    ],
    [
      { x: 372, w: 46, fill: '#A78BFA', o: 0.85 },
      { x: 424, w: 40, fill: '#FF8A4C', o: 0.88 },
      { x: 546, w: 28, fill: '#FF8A4C', o: 0.9 },
      { x: 580, w: 52, fill: '#94A3B8', o: 0.68 },
    ],
    [
      { x: 382, w: 60, fill: '#22D3EE', o: 0.86 },
      { x: 448, w: 22, fill: '#A78BFA', o: 0.78 },
      { x: 546, w: 64, fill: '#22D3EE', o: 0.84 },
      { x: 616, w: 20, fill: '#FF8A4C', o: 0.85 },
    ],
    [
      { x: 372, w: 34, fill: '#FF6B1A', o: 0.92 },
      { x: 412, w: 52, fill: '#60A5FA', o: 0.8 },
      { x: 534, w: 50, fill: '#A78BFA', o: 0.85 },
      { x: 590, w: 36, fill: '#60A5FA', o: 0.78 },
    ],
    [
      { x: 362, w: 68, fill: '#60A5FA', o: 0.84 },
      { x: 436, w: 28, fill: '#22D3EE', o: 0.86 },
      { x: 534, w: 86, fill: '#FF8A4C', o: 0.86 },
    ],
    [
      { x: 372, w: 28, fill: '#A78BFA', o: 0.82 },
      { x: 406, w: 58, fill: '#FF8A4C', o: 0.9 },
      { x: 546, w: 42, fill: '#60A5FA', o: 0.82 },
      { x: 594, w: 38, fill: '#22D3EE', o: 0.88 },
    ],
    [
      { x: 382, w: 48, fill: '#22D3EE', o: 0.88 },
      { x: 436, w: 30, fill: '#94A3B8', o: 0.65 },
      { x: 546, w: 24, fill: '#FF6B1A', o: 0.9 },
      { x: 576, w: 54, fill: '#A78BFA', o: 0.8 },
    ],
  ]

const PARTICLES = [
  { cls: 'o lg', left: '14%', top: '36%', dur: '5.4s', delay: '0s' },
  { cls: 'c lg', left: '84%', top: '30%', dur: '6.2s', delay: '-1.1s' },
  { cls: 'v', left: '62%', top: '20%', dur: '5.8s', delay: '-2.4s' },
  { cls: 'o', left: '36%', top: '22%', dur: '6.8s', delay: '-3.6s' },
  { cls: 'c', left: '78%', top: '64%', dur: '6.0s', delay: '-0.8s' },
  { cls: 'v lg', left: '22%', top: '64%', dur: '5.6s', delay: '-2.9s' },
  { cls: 'o sm', left: '52%', top: '16%', dur: '6.4s', delay: '-1.8s' },
  { cls: 'c sm', left: '42%', top: '38%', dur: '5.2s', delay: '-0.5s' },
  { cls: 'o lg', left: '68%', top: '46%', dur: '6.6s', delay: '-3.1s' },
  { cls: 'v sm', left: '29%', top: '48%', dur: '5.9s', delay: '-1.6s' },
  { cls: 'c', left: '88%', top: '50%', dur: '6.3s', delay: '-2.2s' },
  { cls: 'o sm', left: '18%', top: '24%', dur: '6.1s', delay: '-4.0s' },
]

export function NoctoAuthScene() {
  const { t } = useTranslation()
  const stageRef = useRef<HTMLDivElement>(null)
  const tiltRef = useRef<HTMLDivElement>(null)
  const [latency, setLatency] = useState(LATENCY_VALUES[1])

  useEffect(() => {
    let index = 1
    const timer = window.setInterval(() => {
      index = (index + 1) % LATENCY_VALUES.length
      setLatency(LATENCY_VALUES[index])
    }, 2800)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const stage = stageRef.current
    const tilt = tiltRef.current
    if (!stage || !tilt) return
    const stageEl = stage
    const tiltEl = tilt

    function onMove(event: MouseEvent) {
      const rect = stageEl.getBoundingClientRect()
      const x = (event.clientX - rect.left) / rect.width - 0.5
      const y = (event.clientY - rect.top) / rect.height - 0.5
      tiltEl.style.animation = 'none'
      tiltEl.style.transform = `rotateY(${x * 6}deg) rotateX(${-y * 6}deg) translate3d(${x * 6}px, ${y * 6}px, 0)`
    }
    function onLeave() {
      tiltEl.style.transform = ''
      tiltEl.style.animation = ''
    }
    stageEl.addEventListener('mousemove', onMove)
    stageEl.addEventListener('mouseleave', onLeave)
    return () => {
      stageEl.removeEventListener('mousemove', onMove)
      stageEl.removeEventListener('mouseleave', onLeave)
    }
  }, [])

  const scrollLines = [...CODE_LINES, ...CODE_LINES]

  return (
    <div className='v4-stage' ref={stageRef}>
      <div className='v4-aura' />
      <div className='v4-tilt-layer' ref={tiltRef}>
        <img
          className='v4-art-img'
          src='/nocto-auth-dev-scene.webp'
          alt='Nocto Developer Workspace'
        />
        <div className='v4-lamp-glow' />
        <div className='v5-monitor-glow' />
        <svg
          className='v5-svg-overlay'
          viewBox='0 0 1000 1000'
          fill='none'
          xmlns='http://www.w3.org/2000/svg'
        >
          <defs>
            <filter id='glowOrange' x='-40%' y='-40%' width='180%' height='180%'>
              <feGaussianBlur stdDeviation='5' result='b' />
              <feMerge>
                <feMergeNode in='b' />
                <feMergeNode in='SourceGraphic' />
              </feMerge>
            </filter>
            <filter id='glowCyan' x='-40%' y='-40%' width='180%' height='180%'>
              <feGaussianBlur stdDeviation='4.5' result='b' />
              <feMerge>
                <feMergeNode in='b' />
                <feMergeNode in='SourceGraphic' />
              </feMerge>
            </filter>
            <linearGradient id='cardDark' x1='0' y1='0' x2='1' y2='1'>
              <stop offset='0%' stopColor='#171B24' stopOpacity='0.96' />
              <stop offset='100%' stopColor='#0C0F14' stopOpacity='0.98' />
            </linearGradient>
            <linearGradient id='orangeStroke' x1='0' y1='0' x2='1' y2='1'>
              <stop offset='0%' stopColor='#FF9A52' />
              <stop offset='100%' stopColor='#FF6B1A' />
            </linearGradient>
            <linearGradient id='cyanVioletStroke' x1='0' y1='0' x2='1' y2='1'>
              <stop offset='0%' stopColor='#22D3EE' />
              <stop offset='100%' stopColor='#8B5CF6' />
            </linearGradient>
            <path id='pathTopFlow' d='M 520 96 L 642 96' />
            <path id='pathRightFlow' d='M 776 96 L 916 96 L 916 132' />
            <path id='pathTermToMon' d='M 502 362 L 502 414' />
            <path id='pathLeftToMon' d='M 146 572 L 220 572 L 260 532' />
            <linearGradient id='monFadeTop' x1='0' y1='0' x2='0' y2='1'>
              <stop offset='0%' stopColor='#0B0F17' stopOpacity='0.95' />
              <stop offset='100%' stopColor='#0B0F17' stopOpacity='0' />
            </linearGradient>
            <linearGradient id='monFadeBot' x1='0' y1='0' x2='0' y2='1'>
              <stop offset='0%' stopColor='#0B0F17' stopOpacity='0' />
              <stop offset='100%' stopColor='#0B0F17' stopOpacity='0.95' />
            </linearGradient>
            <mask id='monitorScreenMask'>
              <rect x='344' y='450' width='310' height='162' rx='4' fill='white' />
              <path
                d='M 451 438 L 449 462 L 466 481 L 472 500 L 460 515 C 434 522 412 538 402 560 L 374 626 L 622 626 L 594 560 C 584 538 562 522 535 515 L 524 500 L 529 481 L 543 462 L 542 438 Z'
                fill='black'
              />
            </mask>
          </defs>
          <g mask='url(#monitorScreenMask)'>
            <rect x='344' y='450' width='310' height='162' fill='#0B0F17' fillOpacity='0.93' />
            <g className='v6-code-scroll'>
              {scrollLines.map((line, lineIndex) => {
                const y = 456 + lineIndex * 16
                return (
                  <g key={`${y}-${lineIndex}`}>
                    <rect x='352' y={y + 1} width='4' height='4' rx='1' fill='#475569' fillOpacity='0.55' />
                    {line.map((seg) => (
                      <rect
                        key={`${seg.x}-${seg.w}`}
                        x={seg.x}
                        y={y}
                        width={seg.w}
                        height='6'
                        rx='3'
                        fill={seg.fill}
                        fillOpacity={seg.o}
                      />
                    ))}
                  </g>
                )
              })}
            </g>
            <rect x='344' y='450' width='310' height='20' fill='url(#monFadeTop)' />
            <rect x='344' y='592' width='310' height='20' fill='url(#monFadeBot)' />
          </g>
          <use href='#pathTopFlow' stroke='#FF8A4C' strokeOpacity='0.55' strokeWidth='1.6' className='v5-flow-line' />
          <circle r='3.5' fill='#FF9A52' filter='url(#glowOrange)'>
            <animateMotion dur='2.1s' repeatCount='indefinite'>
              <mpath href='#pathTopFlow' />
            </animateMotion>
          </circle>
          <use href='#pathRightFlow' stroke='#22D3EE' strokeOpacity='0.45' strokeWidth='1.5' className='v5-flow-line' />
          <circle r='3.2' fill='#22D3EE' filter='url(#glowCyan)'>
            <animateMotion dur='2.6s' repeatCount='indefinite' begin='0.5s'>
              <mpath href='#pathRightFlow' />
            </animateMotion>
          </circle>
          <use href='#pathTermToMon' stroke='#FF6B1A' strokeOpacity='0.55' strokeWidth='1.6' className='v5-flow-line' />
          <circle r='3.2' fill='#FF6B1A' filter='url(#glowOrange)'>
            <animateMotion dur='1.7s' repeatCount='indefinite'>
              <mpath href='#pathTermToMon' />
            </animateMotion>
          </circle>
          <use href='#pathLeftToMon' stroke='#22D3EE' strokeOpacity='0.38' strokeWidth='1.4' className='v5-flow-line-rev' />
          <circle r='2.8' fill='#22D3EE' filter='url(#glowCyan)'>
            <animateMotion dur='2.9s' repeatCount='indefinite' begin='0.9s'>
              <mpath href='#pathLeftToMon' />
            </animateMotion>
          </circle>
          <g className='v5-icon-float-2'>
            <rect x='644' y='64' width='130' height='78' rx='12' fill='url(#cardDark)' stroke='rgba(167,139,250,0.42)' strokeWidth='1.5' />
            <rect x='645' y='65' width='128' height='76' rx='11' stroke='rgba(255,255,255,0.06)' strokeWidth='1' />
            <path id='nodeTri' d='M 709 84 L 678 122 L 740 122 Z' stroke='#FF8A4C' strokeOpacity='0.7' strokeWidth='2' strokeLinejoin='round' />
            <circle r='3' fill='#22D3EE' filter='url(#glowCyan)'>
              <animateMotion dur='3.0s' repeatCount='indefinite'>
                <mpath href='#nodeTri' />
              </animateMotion>
            </circle>
            <circle cx='709' cy='84' r='6.5' fill='#FF6B1A' filter='url(#glowOrange)' className='v5-node-pulse' />
            <circle cx='709' cy='84' r='3' fill='#FFF3E8' />
            <circle cx='678' cy='122' r='5.5' fill='#A78BFA' />
            <circle cx='678' cy='122' r='2.4' fill='#F5F3FF' />
            <circle cx='740' cy='122' r='5.5' fill='#22D3EE' />
            <circle cx='740' cy='122' r='2.4' fill='#ECFEFF' />
          </g>
          <g className='v5-icon-float-1'>
            <rect x='444' y='248' width='116' height='108' rx='14' fill='url(#cardDark)' stroke='url(#orangeStroke)' strokeWidth='2.2' filter='url(#glowOrange)' />
            <line x1='445' y1='274' x2='559' y2='274' stroke='rgba(255,107,26,0.35)' strokeWidth='1.2' />
            <circle cx='462' cy='261' r='3' fill='#FF6B1A' fillOpacity='0.9' />
            <circle cx='473' cy='261' r='3' fill='#FBBF24' fillOpacity='0.75' />
            <circle cx='484' cy='261' r='3' fill='#22D3EE' fillOpacity='0.75' />
            <path d='M 476 297 L 496 313 L 476 329' stroke='#FF8A4C' strokeWidth='5.5' strokeLinecap='round' strokeLinejoin='round' filter='url(#glowOrange)' />
            <rect x='504' y='324' width='24' height='5.5' rx='2.75' fill='#FFFFFF' className='v5-cursor-blink' filter='url(#glowOrange)' />
          </g>
          <g className='v5-icon-float-3'>
            <rect x='56' y='524' width='84' height='84' rx='16' fill='url(#cardDark)' stroke='url(#cyanVioletStroke)' strokeWidth='1.8' filter='url(#glowCyan)' />
            <path d='M 98 545 L 122 557 L 98 569 L 74 557 Z' fill='rgba(34,211,238,0.22)' stroke='#22D3EE' strokeWidth='2' strokeLinejoin='round' />
            <path d='M 74 568 L 98 580 L 122 568' stroke='#A78BFA' strokeWidth='2.2' strokeLinecap='round' strokeLinejoin='round' />
            <path d='M 74 579 L 98 591 L 122 579' stroke='#FF8A4C' strokeWidth='2.2' strokeLinecap='round' strokeLinejoin='round' />
          </g>
        </svg>
        <div className='v4-particles'>
          {PARTICLES.map((dot) => (
            <span
              key={`${dot.left}-${dot.top}`}
              className={`v4-dot ${dot.cls}`}
              style={{
                left: dot.left,
                top: dot.top,
                ['--dur' as string]: dot.dur,
                ['--delay' as string]: dot.delay,
              }}
            />
          ))}
        </div>
      </div>
      <div className='v4-pill p1'>
        <span className='v4-pill-dot' />
        <span>
          200 OK · <em style={{ fontStyle: 'normal', color: '#22D3EE' }}>{latency}</em>
        </span>
      </div>
      <div className='v4-pill p2'>
        <span className='v4-pill-dot' />
        <span>&gt;_ nocto-cli</span>
      </div>
      <div className='v4-pill p3'>
        <span className='v4-pill-dot' />
        <span>{t('MCP · Connected')}</span>
      </div>
    </div>
  )
}
