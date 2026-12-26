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
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'

import type { NoctoLocaleId } from './nocto-copy'
import { V19_T } from './nocto-copy-data'

export type CoverKind =
  | 'videoWm'
  | 'moderation'
  | 'subtitle'
  | 'mosaic'
  | 'imageWm'
  | 'llm'
  | 'voice'
export type V19Id =
  | 'moderation'
  | 'watermark'
  | 'upscale'
  | 'subtitle'
  | 'voice'
  | 'llm'

export function Hairline({
  children,
  radius = 20,
  tone = 'subtle',
  style,
}: {
  children: ReactNode
  radius?: number
  tone?: 'subtle' | 'warm' | 'bright'
  style?: CSSProperties
}) {
  let bg =
    'linear-gradient(145deg, rgba(255,255,255,0.20) 0%, rgba(255,255,255,0.05) 46%, rgba(255,107,26,0.28) 100%)'
  if (tone === 'warm') {
    bg =
      'linear-gradient(145deg, rgba(255,107,26,0.55) 0%, rgba(255,255,255,0.10) 48%, rgba(255,164,91,0.22) 100%)'
  }
  if (tone === 'bright') {
    bg =
      'linear-gradient(145deg, rgba(255,140,70,0.85) 0%, rgba(255,255,255,0.16) 42%, rgba(255,107,26,0.28) 100%)'
  }
  return (
    <div style={{ padding: 1, borderRadius: radius, background: bg, ...style }}>
      <div
        style={{
          height: '100%',
          borderRadius: radius - 1,
          background:
            'linear-gradient(180deg, rgba(22,26,33,0.92) 0%, rgba(12,14,18,0.96) 100%)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)',
          overflow: 'hidden',
        }}
      >
        {children}
      </div>
    </div>
  )
}

export function CapIcon({ kind }: { kind: CoverKind }) {
  return (
    <svg
      width='18'
      height='18'
      viewBox='0 0 18 18'
      fill='none'
      aria-hidden='true'
    >
      <rect
        x='1'
        y='1'
        width='16'
        height='16'
        rx='5'
        fill='rgba(255,107,26,0.16)'
        stroke='rgba(255,164,91,0.55)'
      />
      {kind === 'videoWm' && <path d='M6 5.5v7l6-3.5-6-3.5z' fill='#FFB27A' />}
      {kind === 'moderation' && (
        <path
          d='M9 4.2l4 1.6v3.1c0 2.3-1.6 3.8-4 4.7-2.4-.9-4-2.4-4-4.7V5.8L9 4.2z'
          stroke='#FFB27A'
          strokeWidth='1.2'
        />
      )}
      {kind === 'subtitle' && (
        <path
          d='M4.5 7h9M4.5 10.5h6'
          stroke='#FFB27A'
          strokeWidth='1.3'
          strokeLinecap='round'
        />
      )}
      {kind === 'mosaic' && (
        <g fill='#FFB27A'>
          <rect x='4.5' y='4.5' width='3.4' height='3.4' rx='0.4' />
          <rect
            x='9.6'
            y='4.5'
            width='3.4'
            height='3.4'
            rx='0.4'
            opacity='0.45'
          />
          <rect
            x='4.5'
            y='9.6'
            width='3.4'
            height='3.4'
            rx='0.4'
            opacity='0.45'
          />
          <rect x='9.6' y='9.6' width='3.4' height='3.4' rx='0.4' />
        </g>
      )}
      {kind === 'imageWm' && (
        <rect
          x='4.4'
          y='5'
          width='9.2'
          height='8'
          rx='1.2'
          stroke='#FFB27A'
          strokeWidth='1.2'
        />
      )}
      {kind === 'llm' && (
        <path
          d='M5 6.2h8M5 9h5.5M5 11.8h7'
          stroke='#FFB27A'
          strokeWidth='1.2'
          strokeLinecap='round'
        />
      )}
      {kind === 'voice' && (
        <path
          d='M9 3.6a1.8 1.8 0 0 1 1.8 1.8v3a1.8 1.8 0 0 1-3.6 0v-3A1.8 1.8 0 0 1 9 3.6zM5.4 8.4a3.6 3.6 0 0 0 7.2 0M9 12v2.4'
          stroke='#FFB27A'
          strokeWidth='1.2'
          strokeLinecap='round'
        />
      )}
    </svg>
  )
}

export function WingSolid({
  fill = 'rgba(255,255,255,0.032)',
}: {
  fill?: string
}) {
  return (
    <svg
      viewBox='0 0 402 620'
      width='100%'
      height='100%'
      aria-hidden='true'
      preserveAspectRatio='xMidYMid meet'
      style={{ display: 'block', overflow: 'visible' }}
    >
      <g transform='translate(0,620) scale(0.1,-0.1)' fill={fill} stroke='none'>
        <path d='M3108 5522 l-527 -187 -36 -88 c-45 -115 -91 -182 -194 -289 -46 -49 -78 -88 -72 -88 58 0 826 188 986 242 201 67 336 238 390 494 19 90 19 104 -2 103 -10 0 -255 -85 -545 -187z M2215 5209 c-121 -44 -465 -168 -765 -275 -300 -108 -549 -199 -553 -203 -4 -5 21 -11 56 -15 256 -26 319 -190 183 -471 -94 -192 -231 -328 -436 -431 -39 -19 -73 -41 -76 -48 -3 -7 4 -55 14 -107 22 -111 21 -110 135 -53 371 186 628 553 669 954 6 63 14 119 18 123 4 4 58 18 121 32 417 88 599 176 750 363 75 93 139 214 112 211 -5 0 -107 -36 -228 -80z M3365 5034 c-180 -51 -681 -179 -840 -214 -198 -44 -192 -41 -206 -109 -6 -31 -17 -81 -25 -111 -20 -77 -18 -90 10 -90 96 0 784 65 854 81 161 36 284 173 342 381 32 116 40 112 -135 62z M1871 4680 c-167 -38 -307 -72 -311 -77 -17 -18 -20 -90 -5 -103 14 -12 552 -6 597 6 20 6 55 108 64 190 8 68 36 69 -345 -16z M3150 4490 c-168 -23 -523 -56 -739 -70 -90 -6 -167 -13 -172 -16 -12 -7 -111 -215 -105 -221 17 -18 453 -72 636 -80 214 -9 306 20 407 125 55 57 127 187 139 250 8 38 22 37 -166 12z M629 4430 c-46 -98 -186 -239 -256 -256 -17 -5 -51 6 -111 34 -95 45 -154 61 -219 62 l-43 0 0 -322 1 -323 38 72 c75 141 128 188 336 297 61 32 129 76 153 99 77 76 127 206 120 319 l-3 53 -16 -35z M1534 4392 c-11 -7 -34 -66 -34 -88 0 -7 17 -18 38 -23 68 -19 442 -82 464 -79 18 3 117 163 118 191 0 9 -572 9 -586 -1z M1465 4182 c-21 -15 -55 -65 -55 -82 0 -22 338 -180 385 -180 25 0 169 171 154 184 -6 5 -434 86 -455 86 -11 0 -24 -4 -29 -8z M1998 3999 c-92 -119 -92 -119 -82 -129 15 -15 237 -97 379 -140 383 -115 458 -110 615 49 74 75 147 181 136 199 -3 5 -72 12 -153 16 -188 9 -402 30 -620 61 -227 33 -202 38 -275 -56z M1312 3944 c-23 -31 -42 -60 -42 -64 0 -4 57 -51 126 -105 110 -86 128 -96 147 -87 40 19 172 128 172 141 0 9 -339 171 -359 171 -1 0 -21 -25 -44 -56z M419 3909 c-33 -20 -37 -26 -42 -75 -10 -100 -76 -163 -156 -150 -90 16 -79 26 -152 -139 l-68 -150 0 -98 -1 -97 36 39 c26 30 52 45 102 61 225 71 373 280 359 505 -8 134 -13 141 -78 104z M1138 3745 c-32 -30 -58 -59 -58 -66 0 -16 108 -156 125 -163 16 -6 215 89 215 103 0 10 -207 181 -218 181 -4 -1 -33 -25 -64 -55z M1785 3753 c-22 -19 -68 -58 -102 -85 -35 -27 -63 -53 -63 -58 0 -32 475 -301 609 -345 142 -47 366 56 463 213 26 43 24 44 -102 72 -168 36 -401 106 -587 176 -94 35 -173 64 -175 64 -2 -1 -21 -17 -43 -37z M862 3551 c-57 -33 -106 -62 -109 -65 -10 -9 27 -94 43 -100 29 -11 304 65 304 83 0 19 -102 141 -118 141 -9 -1 -63 -27 -120 -59z M1393 3489 c-62 -33 -113 -63 -113 -67 0 -13 151 -182 236 -265 140 -136 267 -219 354 -232 95 -14 236 38 353 131 74 59 73 68 -15 106 -195 85 -491 250 -637 356 -56 41 -46 42 -178 -29z M520 3497 c-61 -123 -167 -213 -315 -268 -68 -25 -120 -74 -169 -157 l-36 -63 2 -526 3 -526 152 254 c320 536 406 780 406 1155 0 169 -10 198 -43 131z M1045 3345 c-55 -19 -119 -39 -142 -44 -24 -6 -43 -17 -43 -25 0 -23 131 -234 198 -317 166 -207 312 -265 523 -208 73 20 169 69 169 86 0 5 -40 37 -89 71 -108 77 -263 222 -390 366 -51 58 -101 106 -110 105 -9 0 -61 -16 -116 -34z M666 3208 c-16 -129 -30 -200 -63 -307 -38 -128 -38 -128 37 -176 114 -72 313 -101 460 -67 94 22 94 20 -10 124 -103 101 -193 222 -281 375 -55 97 -55 98 -96 101 l-41 3 -6 -53z M432 2487 c-42 -80 -43 -73 34 -186 96 -138 177 -232 308 -359 146 -139 208 -174 330 -180 100 -5 212 14 182 32 -262 156 -538 400 -720 636 -48 63 -91 116 -95 117 -3 2 -21 -25 -39 -60z M316 2288 c-46 -70 -43 -78 140 -420 93 -172 214 -407 269 -521 54 -114 104 -207 110 -207 25 0 90 113 111 195 45 167 -8 309 -168 458 -116 106 -245 251 -335 374 -35 49 -74 101 -87 118 l-23 29 -17 -26z M180 2055 c-26 -54 -24 -68 25 -193 123 -316 175 -702 130 -957 -18 -99 -12 -106 59 -71 186 91 278 296 221 492 -28 97 -266 560 -389 756 -16 26 -22 23 -46 -27z M36 1805 l-36 -76 0 -652 0 -652 35 49 c220 309 269 710 140 1154 -42 146 -78 245 -92 249 -6 2 -27 -30 -47 -72z' />
      </g>
    </svg>
  )
}

function V19Scene({ variant }: { variant: 'cine' | 'arch' }) {
  if (variant === 'cine') {
    return (
      <svg
        viewBox='0 0 640 360'
        width='100%'
        height='100%'
        preserveAspectRatio='xMidYMid slice'
        aria-hidden='true'
        style={{ display: 'block', position: 'absolute', inset: 0 }}
      >
        <defs>
          <linearGradient id='v19cSky' x1='0' y1='0' x2='0' y2='1'>
            <stop offset='0' stopColor='#0B1220' />
            <stop offset='.55' stopColor='#1B2336' />
            <stop offset='1' stopColor='#2A1E22' />
          </linearGradient>
          <radialGradient id='v19cMoon' cx='.5' cy='.5' r='.5'>
            <stop offset='0' stopColor='#FFE2C4' />
            <stop offset='.35' stopColor='#FF9A55' stopOpacity='.75' />
            <stop offset='1' stopColor='#FF6B1A' stopOpacity='0' />
          </radialGradient>
          <linearGradient id='v19cWater' x1='0' y1='0' x2='0' y2='1'>
            <stop offset='0' stopColor='#1A2233' />
            <stop offset='1' stopColor='#07090D' />
          </linearGradient>
        </defs>
        <rect width='640' height='360' fill='url(#v19cSky)' />
        <g
          className='v19-anim'
          style={{
            transformOrigin: '452px 118px',
            animation: 'v24MoonPulse 6s ease-in-out infinite',
          }}
        >
          <circle cx='452' cy='118' r='96' fill='url(#v19cMoon)' />
          <circle cx='452' cy='118' r='34' fill='#FFD9B0' opacity='.92' />
        </g>
        <g fill='#FFFFFF'>
          <circle
            className='v19-anim'
            cx='80'
            cy='48'
            r='1.4'
            style={{ animation: 'v24StarTwinkle 3.6s ease-in-out infinite' }}
          />
          <circle
            className='v19-anim'
            cx='150'
            cy='90'
            r='1.1'
            style={{
              animation: 'v24StarTwinkle 4.4s ease-in-out -1.2s infinite',
            }}
          />
          <circle
            className='v19-anim'
            cx='230'
            cy='40'
            r='1.3'
            style={{
              animation: 'v24StarTwinkle 3.2s ease-in-out -2.1s infinite',
            }}
          />
          <circle
            className='v19-anim'
            cx='310'
            cy='76'
            r='1'
            style={{
              animation: 'v24StarTwinkle 5s ease-in-out -0.8s infinite',
            }}
          />
          <circle
            className='v19-anim'
            cx='560'
            cy='52'
            r='1.3'
            style={{
              animation: 'v24StarTwinkle 3.8s ease-in-out -1.7s infinite',
            }}
          />
          <circle
            className='v19-anim'
            cx='600'
            cy='120'
            r='1'
            style={{
              animation: 'v24StarTwinkle 4.6s ease-in-out -2.8s infinite',
            }}
          />
          <circle
            className='v19-anim'
            cx='120'
            cy='150'
            r='1'
            style={{
              animation: 'v24StarTwinkle 4s ease-in-out -0.5s infinite',
            }}
          />
        </g>
        <g
          className='v19-anim'
          style={{ animation: 'v24MistDrift 14s ease-in-out infinite' }}
        >
          <ellipse
            cx='220'
            cy='176'
            rx='135'
            ry='18'
            fill='#5A6E94'
            opacity='.16'
          />
          <ellipse
            cx='470'
            cy='168'
            rx='120'
            ry='14'
            fill='#FF9A55'
            opacity='.10'
          />
        </g>
        <path
          d='M0 236 L70 190 L128 222 L196 160 L262 214 L330 176 L392 226 L470 184 L540 222 L640 178 L640 262 L0 262 Z'
          fill='#141A28'
        />
        <path
          d='M0 250 L90 222 L170 246 L250 214 L340 248 L430 220 L520 246 L640 216 L640 266 L0 266 Z'
          fill='#0E1320'
        />
        <rect y='262' width='640' height='98' fill='url(#v19cWater)' />
        <g
          className='v19-anim'
          style={{
            transformOrigin: '452px 300px',
            animation: 'v24ReflShimmer 4.2s ease-in-out infinite',
          }}
        >
          <ellipse
            cx='452'
            cy='300'
            rx='26'
            ry='40'
            fill='#FF9A55'
            opacity='.24'
          />
          <path
            d='M424 276 H480 M430 288 H474 M436 300 H468 M440 314 H464'
            stroke='#FFB578'
            strokeOpacity='.30'
            strokeWidth='1.4'
            strokeLinecap='round'
          />
        </g>
        <g
          className='v19-anim'
          stroke='#8FA3C4'
          strokeWidth='1'
          style={{ animation: 'v24RippleA 5.2s ease-in-out infinite' }}
        >
          <path d='M40 284 H150' />
          <path d='M380 286 H470' />
          <path d='M90 330 H220' />
        </g>
        <g
          className='v19-anim'
          stroke='#8FA3C4'
          strokeWidth='1'
          style={{ animation: 'v24RippleB 6.4s ease-in-out infinite' }}
        >
          <path d='M200 300 H330' />
          <path d='M500 312 H610' />
          <path d='M300 338 H420' />
        </g>
        <g
          className='v19-anim'
          style={{ animation: 'v24Meteor 4.6s ease-out infinite' }}
        >
          <line
            x1='120'
            y1='34'
            x2='188'
            y2='58'
            stroke='#FFE6C9'
            strokeWidth='1.8'
            strokeLinecap='round'
            strokeOpacity='.85'
          />
          <circle cx='188' cy='58' r='2.2' fill='#FFF2E0' />
        </g>
        <g
          className='v19-anim'
          style={{ animation: 'v24BoatFade 6.5s linear infinite' }}
        >
          <g
            className='v19-anim'
            style={{
              transformOrigin: '100px 266px',
              animation: 'v24BoatGlide 6.5s linear infinite',
            }}
          >
            {/* Moonlit sail with bright rim + warm orange lantern */}
            <path
              d='M96 262 V150'
              stroke='#475A78'
              strokeWidth='3.2'
              fill='none'
            />
            <path
              d='M97 152 L152 178 L97 204 Z'
              fill='#25344E'
              stroke='#8FA8D0'
              strokeWidth='1.4'
              strokeOpacity='.75'
            />
            <path
              d='M96 156 L66 210 L96 210 Z'
              fill='#1B263B'
              stroke='#6B83AA'
              strokeWidth='1.1'
              strokeOpacity='.55'
            />
            <path
              d='M58 262 H144 L130 276 H70 Z'
              fill='#0B0F17'
              stroke='#5E769B'
              strokeWidth='1.1'
              strokeOpacity='.55'
            />
            {/* Warm glowing bow lantern & water reflection */}
            <circle cx='136' cy='252' r='22' fill='#FF8A3D' opacity='.28' />
            <circle cx='136' cy='252' r='9' fill='#FFB87A' opacity='.55' />
            <circle cx='136' cy='252' r='3.4' fill='#FFF2DF' />
            <ellipse
              cx='136'
              cy='282'
              rx='14'
              ry='4'
              fill='#FF9A55'
              opacity='.42'
            />
            {/* Bright animated water wake */}
            <path
              d='M-12 277 H144'
              stroke='#FFB87A'
              strokeOpacity='.42'
              strokeWidth='1.6'
              strokeLinecap='round'
            />
            <path
              d='M-46 283 H108'
              stroke='#9BB2D6'
              strokeOpacity='.34'
              strokeWidth='1.2'
              strokeLinecap='round'
            />
          </g>
        </g>
      </svg>
    )
  }
  return (
    <svg
      viewBox='0 0 640 360'
      width='100%'
      height='100%'
      preserveAspectRatio='xMidYMid slice'
      aria-hidden='true'
      style={{ display: 'block', position: 'absolute', inset: 0 }}
    >
      <defs>
        <linearGradient id='v19aSky' x1='0' y1='0' x2='0' y2='1'>
          <stop offset='0' stopColor='#070A10' />
          <stop offset='1' stopColor='#151B27' />
        </linearGradient>
        <linearGradient id='v19aB1' x1='0' y1='0' x2='0' y2='1'>
          <stop offset='0' stopColor='#26324A' />
          <stop offset='1' stopColor='#0E131C' />
        </linearGradient>
        <linearGradient id='v19aB2' x1='0' y1='0' x2='1' y2='0'>
          <stop offset='0' stopColor='#1B2436' />
          <stop offset='1' stopColor='#2C3850' />
        </linearGradient>
        <radialGradient id='v19aGlow' cx='.5' cy='.5' r='.5'>
          <stop offset='0' stopColor='#FF8A3D' stopOpacity='.55' />
          <stop offset='1' stopColor='#FF6B1A' stopOpacity='0' />
        </radialGradient>
      </defs>
      <rect width='640' height='360' fill='url(#v19aSky)' />
      <circle cx='330' cy='150' r='150' fill='url(#v19aGlow)' />
      <g stroke='#FFFFFF' strokeOpacity='.05' strokeWidth='1'>
        {Array.from({ length: 16 }).map((_, i) => (
          <path key={`M${i * 42} 0 V360`} d={`M${i * 42} 0 V360`} />
        ))}
        {Array.from({ length: 9 }).map((_, i) => (
          <path key={`M0 ${i * 42} H640`} d={`M0 ${i * 42} H640`} />
        ))}
      </g>
      <rect x='40' y='120' width='110' height='240' fill='url(#v19aB1)' />
      <rect x='170' y='60' width='130' height='300' fill='url(#v19aB2)' />
      <rect x='320' y='100' width='90' height='260' fill='url(#v19aB1)' />
      <rect x='430' y='36' width='150' height='324' fill='url(#v19aB2)' />
      <path d='M505 36 V10' stroke='#FFB27A' strokeWidth='2' />
      <circle
        className='v19-anim'
        cx='505'
        cy='9'
        r='9'
        fill='#FF6B1A'
        opacity='.32'
        style={{
          transformOrigin: '505px 9px',
          animation: 'v25Beacon 2.2s ease-in-out infinite',
        }}
      />
      <circle
        className='v19-anim'
        cx='505'
        cy='9'
        r='3.2'
        fill='#FFD0A6'
        style={{
          transformOrigin: '505px 9px',
          animation: 'v25Beacon 2.2s ease-in-out infinite',
        }}
      />
      <g>
        {Array.from({ length: 7 }).map((_, r) =>
          Array.from({ length: 4 }).map((_, c) => {
            const idx = r * 4 + c
            const warm = (r * 3 + c) % 4 === 0
            const blink = idx % 3 === 0
            const dur = 2.8 + (idx % 5) * 0.9
            const delay = -((idx * 0.7) % 4.5)
            return (
              <rect
                key={`win-a-${184 + c * 28}-${78 + r * 36}`}
                className={blink ? 'v19-anim' : undefined}
                x={184 + c * 28}
                y={78 + r * 36}
                width='14'
                height='20'
                rx='1'
                fill={warm ? '#FFB27A' : '#9FB4D6'}
                opacity={warm ? '.92' : '.36'}
                style={
                  blink
                    ? {
                        animation: `${warm ? 'v25WinWarm' : 'v25WinCool'} ${dur}s ease-in-out ${delay}s infinite`,
                      }
                    : undefined
                }
              />
            )
          })
        )}
        {Array.from({ length: 8 }).map((_, r) =>
          Array.from({ length: 5 }).map((_, c) => {
            const idx = r * 5 + c
            const warm = (r + c * 2) % 5 === 0
            const blink = (idx + 1) % 3 === 0
            const dur = 2.5 + (idx % 4) * 1.1
            const delay = -((idx * 0.85) % 5.0)
            return (
              <rect
                key={`win-b-${444 + c * 26}-${54 + r * 34}`}
                className={blink ? 'v19-anim' : undefined}
                x={444 + c * 26}
                y={54 + r * 34}
                width='12'
                height='18'
                rx='1'
                fill={warm ? '#FFC08A' : '#A9BCDF'}
                opacity={warm ? '.95' : '.34'}
                style={
                  blink
                    ? {
                        animation: `${warm ? 'v25WinWarm' : 'v25WinFlash'} ${dur}s ease-in-out ${delay}s infinite`,
                      }
                    : undefined
                }
              />
            )
          })
        )}
        {Array.from({ length: 6 }).map((_, r) =>
          Array.from({ length: 3 }).map((_, c) => {
            const idx = r * 3 + c
            const blink = idx % 2 === 0
            const dur = 3.2 + (idx % 4) * 0.8
            const delay = -((idx * 0.9) % 4.0)
            return (
              <rect
                key={`win-c-${54 + c * 32}-${136 + r * 34}`}
                className={blink ? 'v19-anim' : undefined}
                x={54 + c * 32}
                y={136 + r * 34}
                width='14'
                height='18'
                rx='1'
                fill={idx % 5 === 0 ? '#FFB27A' : '#9FB4D6'}
                opacity={(r + c) % 3 === 0 ? '.62' : '.24'}
                style={
                  blink
                    ? {
                        animation: `${idx % 5 === 0 ? 'v25WinWarm' : 'v25WinCool'} ${dur}s ease-in-out ${delay}s infinite`,
                      }
                    : undefined
                }
              />
            )
          })
        )}
        {Array.from({ length: 6 }).map((_, r) =>
          Array.from({ length: 2 }).map((_, c) => {
            const idx = r * 2 + c
            const warm = (r * 2 + c) % 3 === 0
            const blink = idx % 2 === 1
            const dur = 2.6 + (idx % 3) * 1.0
            const delay = -((idx * 0.65) % 3.6)
            return (
              <rect
                key={`win-d-${336 + c * 38}-${116 + r * 36}`}
                className={blink ? 'v19-anim' : undefined}
                x={336 + c * 38}
                y={116 + r * 36}
                width='16'
                height='20'
                rx='1'
                fill={warm ? '#FFB27A' : '#9FB4D6'}
                opacity={warm ? '.88' : '.32'}
                style={
                  blink
                    ? {
                        animation: `${warm ? 'v25WinWarm' : 'v25WinFlash'} ${dur}s ease-in-out ${delay}s infinite`,
                      }
                    : undefined
                }
              />
            )
          })
        )}
      </g>
      <path
        d='M170 60 H300'
        stroke='#E6EEF9'
        strokeOpacity='.55'
        strokeWidth='1.5'
      />
      <path
        d='M430 36 H580'
        stroke='#E6EEF9'
        strokeOpacity='.55'
        strokeWidth='1.5'
      />
      <rect y='344' width='640' height='16' fill='#06080C' />
      <rect
        className='v19-anim'
        x='0'
        y='349'
        width='76'
        height='2.4'
        rx='1.2'
        fill='#FF8A3D'
        style={{ animation: 'v25CarR 4.2s linear infinite' }}
      />
      <rect
        className='v19-anim'
        x='0'
        y='354'
        width='54'
        height='2'
        rx='1'
        fill='#A9C4F5'
        style={{ animation: 'v25CarL 5.4s linear -1.8s infinite' }}
      />
    </svg>
  )
}

function V19Split({ id }: { id: 'watermark' | 'upscale' }) {
  const [pct, setPct] = useState<number>(50)
  const [vidSec, setVidSec] = useState<number>(0)
  useEffect(() => {
    if (id !== 'watermark') return
    const t = window.setInterval(() => setVidSec((v) => (v + 1) % 7), 1000)
    return () => window.clearInterval(t)
  }, [id])
  const ref = useRef<HTMLDivElement | null>(null)
  const dragging = useRef<boolean>(false)
  const update = (clientX: number) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    if (r.width <= 0) return
    const p = ((clientX - r.left) / r.width) * 100
    setPct(Math.round(Math.min(90, Math.max(10, p)) * 10) / 10)
  }
  const wm = id === 'watermark'
  const leftLabel = wm ? 'WATERMARK' : '480P'
  const rightLabel = wm ? 'CLEAN' : '4K UHD'
  const tagStyle: React.CSSProperties = {
    position: 'absolute',
    top: 12,
    zIndex: 3,
    fontSize: 10,
    letterSpacing: '0.14em',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    padding: '3px 7px',
    borderRadius: 6,
    background: 'rgba(8,10,13,0.62)',
    border: '1px solid rgba(255,255,255,0.14)',
    color: '#E6ECF5',
    pointerEvents: 'none',
  }
  return (
    <div
      ref={ref}
      className='v19-split'
      data-split-card={id}
      data-split={pct}
      role='slider'
      aria-label={
        wm
          ? 'Before / after watermark removal'
          : 'Before / after super-resolution'
      }
      aria-valuemin={10}
      aria-valuemax={90}
      aria-valuenow={Math.round(pct)}
      tabIndex={0}
      onPointerDown={(e) => {
        dragging.current = true
        try {
          e.currentTarget.setPointerCapture(e.pointerId)
        } catch {}
        update(e.clientX)
        e.preventDefault()
      }}
      onPointerMove={(e) => {
        if (dragging.current) update(e.clientX)
      }}
      onPointerUp={(e) => {
        dragging.current = false
        try {
          e.currentTarget.releasePointerCapture(e.pointerId)
        } catch {}
      }}
      onPointerCancel={() => {
        dragging.current = false
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') {
          setPct((p) => Math.max(10, p - 5))
          e.preventDefault()
        }
        if (e.key === 'ArrowRight') {
          setPct((p) => Math.min(90, p + 5))
          e.preventDefault()
        }
      }}
      style={{
        position: 'absolute',
        inset: 0,
        cursor: 'col-resize',
        touchAction: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        overflow: 'hidden',
      }}
    >
      {/* right side: clean / sharp */}
      <V19Scene variant={wm ? 'cine' : 'arch'} />
      {!wm && (
        <div
          aria-hidden='true'
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(ellipse 50% 60% at 52% 42%, rgba(255,138,61,0.10), transparent 70%)',
            mixBlendMode: 'screen',
          }}
        />
      )}
      {/* left side: watermarked / low-res */}
      <div
        aria-hidden='true'
        style={{
          position: 'absolute',
          inset: 0,
          clipPath: 'inset(0 ' + (100 - pct) + '% 0 0)',
          overflow: 'hidden',
        }}
      >
        {wm ? (
          <>
            <V19Scene variant='cine' />
            <div
              style={{
                position: 'absolute',
                inset: '-30%',
                transform: 'rotate(-24deg)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 26,
                opacity: 1,
              }}
            >
              {['wm-a', 'wm-b', 'wm-c', 'wm-d', 'wm-e', 'wm-f', 'wm-g'].map(
                (rowId, r) => (
                  <div
                    key={rowId}
                    style={{
                      display: 'flex',
                      gap: 34,
                      whiteSpace: 'nowrap',
                      marginLeft: r % 2 ? -60 : 0,
                      fontFamily:
                        'ui-monospace, SFMono-Regular, Menlo, monospace',
                      fontSize: 15,
                      letterSpacing: '0.28em',
                      fontWeight: 700,
                      color: 'rgba(255,255,255,0.30)',
                      textShadow: '0 1px 0 rgba(0,0,0,0.35)',
                    }}
                  >
                    {['c1', 'c2', 'c3', 'c4', 'c5'].map((colId) => (
                      <span key={`${rowId}-${colId}`}>NOCTO © PREVIEW</span>
                    ))}
                  </div>
                )
              )}
            </div>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                backgroundImage:
                  'repeating-linear-gradient(90deg, rgba(255,255,255,0.07) 0 1px, transparent 1px 48px), repeating-linear-gradient(0deg, rgba(255,255,255,0.07) 0 1px, transparent 1px 48px)',
              }}
            />
            <div
              style={{
                position: 'absolute',
                left: 16,
                top: 50,
                padding: '4px 8px',
                border: '1.5px solid rgba(255,255,255,0.42)',
                borderRadius: 4,
                color: 'rgba(255,255,255,0.55)',
                fontSize: 11,
                letterSpacing: '0.2em',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                transform: 'rotate(-6deg)',
              }}
            >
              SAMPLE
            </div>
            <div
              style={{
                position: 'absolute',
                right: 54,
                bottom: 70,
                padding: '4px 8px',
                border: '1.5px solid rgba(255,255,255,0.36)',
                borderRadius: 4,
                color: 'rgba(255,255,255,0.5)',
                fontSize: 11,
                letterSpacing: '0.2em',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                transform: 'rotate(-6deg)',
              }}
            >
              © NOCTO
            </div>
          </>
        ) : (
          <>
            <div
              style={{
                position: 'absolute',
                inset: -8,
                filter: 'blur(3.2px) contrast(.86) saturate(.8)',
              }}
            >
              <V19Scene variant='arch' />
            </div>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                opacity: 0.55,
                backgroundImage:
                  'linear-gradient(90deg, rgba(255,255,255,0.07) 0 1px, transparent 1px 6px), linear-gradient(0deg, rgba(0,0,0,0.16) 0 1px, transparent 1px 6px)',
              }}
            />
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(20,24,32,0.18)',
              }}
            />
          </>
        )}
      </div>
      <span
        style={{
          ...tagStyle,
          left: 12,
          opacity: pct > 24 ? 1 : 0,
          transition: 'opacity .2s',
        }}
      >
        {leftLabel}
      </span>
      <span
        style={{
          ...tagStyle,
          right: 12,
          top: 42,
          opacity: pct < 76 ? 1 : 0,
          transition: 'opacity .2s',
        }}
      >
        {rightLabel}
      </span>
      {/* divider + handle */}
      <div
        aria-hidden='true'
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: pct + '%',
          width: 2,
          marginLeft: -1,
          background:
            'linear-gradient(180deg, rgba(255,154,85,.2), #FF7A2A 20%, #FF7A2A 80%, rgba(255,154,85,.2))',
          boxShadow: '0 0 12px rgba(255,107,26,.75)',
          zIndex: 4,
          pointerEvents: 'none',
        }}
      />
      <div
        aria-hidden='true'
        style={{
          position: 'absolute',
          top: '46%',
          left: pct + '%',
          width: 34,
          height: 34,
          marginLeft: -17,
          marginTop: -17,
          borderRadius: 999,
          background: 'linear-gradient(135deg, #FF9A55, #FF5E12)',
          color: '#1A0C04',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 15,
          fontWeight: 700,
          boxShadow:
            '0 0 0 3px rgba(255,107,26,.22), 0 6px 18px rgba(0,0,0,.45)',
          zIndex: 5,
          pointerEvents: 'none',
        }}
      >
        ↔
      </div>
      <span
        aria-hidden='true'
        style={{
          position: 'absolute',
          top: 10,
          right: 10,
          zIndex: 3,
          fontSize: 10,
          letterSpacing: '0.12em',
          color: '#FFD7B8',
          border: '1px solid rgba(255,176,120,0.35)',
          background: 'rgba(11,13,15,0.55)',
          borderRadius: 999,
          padding: '3px 7px',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          pointerEvents: 'none',
        }}
      >
        DRAG ↔
      </span>
      {wm && (
        <span
          className='v19-demo-badge'
          aria-hidden='true'
          style={{
            transition: 'opacity 200ms ease',
            position: 'absolute',
            right: 12,
            bottom: 16,
            zIndex: 3,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            fontSize: 10,
            letterSpacing: '0.1em',
            color: '#FFD7B8',
            border: '1px solid rgba(255,176,120,0.28)',
            background: 'rgba(11,13,15,0.62)',
            borderRadius: 999,
            padding: '2px 8px',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            pointerEvents: 'none',
          }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: 999,
              background: '#FF6B1A',
              boxShadow: '0 0 6px #FF6B1A',
            }}
          />
          00:0{vidSec} / 00:06
        </span>
      )}
      <div
        aria-hidden='true'
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 2,
          background: 'rgba(255,255,255,0.08)',
          zIndex: 6,
          pointerEvents: 'none',
        }}
      >
        <div
          className='v19-anim'
          style={{
            width: '100%',
            height: '100%',
            transformOrigin: 'left center',
            background:
              'linear-gradient(90deg, rgba(255,107,26,0.35), #FF6B1A 75%, #FFD0A6)',
            boxShadow: '0 0 8px rgba(255,107,26,0.65)',
            animation: wm
              ? 'v24VidBar 6.5s linear infinite'
              : 'v24VidBar 8s linear infinite',
          }}
        />
      </div>
    </div>
  )
}

function V19DemoBadge() {
  return (
    <span
      className='v19-demo-badge'
      aria-hidden='true'
      style={{
        transition: 'opacity 200ms ease',
        position: 'absolute',
        left: 12,
        bottom: 46,
        zIndex: 3,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        fontSize: 10,
        letterSpacing: '0.14em',
        color: '#FFD7B8',
        border: '1px solid rgba(255,176,120,0.30)',
        background: 'rgba(11,13,15,0.55)',
        borderRadius: 999,
        padding: '3px 8px 3px 5px',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        pointerEvents: 'none',
      }}
    >
      <span
        className='v19-anim'
        style={{
          width: 12,
          height: 12,
          borderRadius: 999,
          background: 'rgba(255,107,26,.9)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          animation: 'v19Play 2.4s ease-in-out infinite',
        }}
      >
        <span
          style={{
            width: 0,
            height: 0,
            borderTop: '3px solid transparent',
            borderBottom: '3px solid transparent',
            borderLeft: '5px solid #1A0C04',
            marginLeft: 1,
          }}
        />
      </span>
      DEMO
    </span>
  )
}

function V19Moderation() {
  const rows = [
    {
      ch: 'VISION',
      score: '99.4%',
      pct: 99,
      status: 'SAFE',
      color: '#5EE0A0',
      bg: 'rgba(94,224,160,.14)',
      border: 'rgba(94,224,160,.32)',
    },
    {
      ch: 'AUDIO',
      score: '99.8%',
      pct: 99.5,
      status: 'PASS',
      color: '#5EE0A0',
      bg: 'rgba(94,224,160,.14)',
      border: 'rgba(94,224,160,.32)',
    },
    {
      ch: 'TEXT',
      score: '0.02%',
      pct: 18,
      status: 'LOW',
      color: '#FF9A52',
      bg: 'rgba(255,107,26,.14)',
      border: 'rgba(255,138,61,.35)',
    },
  ]
  return (
    <div
      aria-hidden='true'
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        background:
          'radial-gradient(ellipse 68% 72% at 28% 45%, rgba(255,107,26,.11), transparent 58%), radial-gradient(ellipse 60% 65% at 75% 50%, rgba(40,64,92,.22), #090C11 78%)',
      }}
    >
      {/* Subtle precision micro-grid */}
      <svg
        viewBox='0 0 400 225'
        width='100%'
        height='100%'
        preserveAspectRatio='xMidYMid slice'
        style={{ position: 'absolute', inset: 0, opacity: 0.35 }}
      >
        <defs>
          <pattern
            id='modGrid'
            width='24'
            height='24'
            patternUnits='userSpaceOnUse'
          >
            <path
              d='M 24 0 L 0 0 0 24'
              fill='none'
              stroke='rgba(255,255,255,0.06)'
              strokeWidth='0.7'
            />
          </pattern>
        </defs>
        <rect width='400' height='225' fill='url(#modGrid)' />
      </svg>

      {/* Main split glass frame: Left optical iris/radar scanner, Right 3-channel telemetry */}
      <div
        style={{
          position: 'absolute',
          left: '6.5%',
          right: '6.5%',
          top: '16%',
          bottom: '22%',
          display: 'grid',
          gridTemplateColumns: '0.92fr 1.18fr',
          gap: 12,
          alignItems: 'center',
        }}
      >
        {/* Left: Optical Iris / Shield Reticle */}
        <div
          style={{
            position: 'relative',
            height: '100%',
            borderRadius: 10,
            border: '1px solid rgba(255,255,255,.09)',
            background:
              'linear-gradient(155deg, rgba(20,27,38,.85), rgba(10,13,19,.92))',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <svg
            viewBox='0 0 140 120'
            width='100%'
            height='100%'
            style={{ position: 'absolute', inset: 0 }}
          >
            {/* Corner targeting brackets */}
            <path
              d='M14 28 V14 H28 M112 14 H126 V28 M14 92 V106 H28 M112 106 H126 V92'
              fill='none'
              stroke='rgba(255,138,61,.55)'
              strokeWidth='1.4'
              strokeLinecap='round'
            />
            {/* Concentric optical rings */}
            <circle
              cx='70'
              cy='60'
              r='38'
              fill='none'
              stroke='rgba(255,255,255,.08)'
              strokeWidth='1'
              strokeDasharray='3 4'
            />
            <circle
              cx='70'
              cy='60'
              r='26'
              fill='none'
              stroke='rgba(94,224,160,.35)'
              strokeWidth='1.1'
            />
            <circle
              cx='70'
              cy='60'
              r='14'
              fill='rgba(255,107,26,.12)'
              stroke='rgba(255,138,61,.75)'
              strokeWidth='1.2'
            />
            {/* Shield / Eye core */}
            <path
              d='M70 49 L79 53 V60 C79 66 75 70 70 72 C65 70 61 66 61 60 V53 Z'
              fill='rgba(94,224,160,.22)'
              stroke='#5EE0A0'
              strokeWidth='1.2'
            />
            <path
              d='M66.5 60.5 L69 63 L74 57.5'
              fill='none'
              stroke='#BFF3D8'
              strokeWidth='1.4'
              strokeLinecap='round'
              strokeLinejoin='round'
            />
            {/* Crosshair ticks */}
            <path
              d='M70 16 V24 M70 96 V104 M24 60 H34 M106 60 H116'
              stroke='rgba(255,255,255,.16)'
              strokeWidth='1'
            />
          </svg>
          {/* Sweeping orange laser scanline */}
          <div
            className='v19-anim'
            style={{
              position: 'absolute',
              left: 8,
              right: 8,
              height: 1.5,
              top: '6%',
              background:
                'linear-gradient(90deg, transparent, #FF8A3D, transparent)',
              boxShadow: '0 0 12px rgba(255,107,26,.85)',
              animation: 'v19Scan 3.2s cubic-bezier(.45,0,.55,1) infinite',
            }}
          />
        </div>

        {/* Right: 3-channel live risk telemetry stack */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 7,
            justifyContent: 'center',
          }}
        >
          {rows.map((r, i) => (
            <div
              key={r.ch}
              style={{
                padding: '6px 9px',
                borderRadius: 8,
                border: '1px solid rgba(255,255,255,.08)',
                background: 'rgba(13,17,24,.78)',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontSize: 9.5,
                  letterSpacing: '.09em',
                }}
              >
                <span style={{ color: '#C8D2DF' }}>{r.ch}</span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <span style={{ color: '#8E9BAA', fontSize: 9 }}>
                    {r.score}
                  </span>
                  <span
                    style={{
                      color: r.color,
                      background: r.bg,
                      border: '1px solid ' + r.border,
                      borderRadius: 4,
                      padding: '0.5px 5px',
                      fontSize: 8.5,
                      fontWeight: 700,
                    }}
                  >
                    {r.status}
                  </span>
                </span>
              </div>
              <div
                style={{
                  height: 3,
                  borderRadius: 99,
                  background: 'rgba(255,255,255,.07)',
                  overflow: 'hidden',
                }}
              >
                <div
                  className='v19-anim'
                  style={{
                    width: r.pct + '%',
                    height: '100%',
                    borderRadius: 99,
                    background:
                      i === 2
                        ? 'linear-gradient(90deg, #FF6B1A, #FFB27A)'
                        : 'linear-gradient(90deg, rgba(94,224,160,.45), #5EE0A0)',
                    animation:
                      'v19Box 3s ease-in-out ' + i * 0.5 + 's infinite',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Top-left subtle status pill (matches Card 5) */}
      <span
        style={{
          position: 'absolute',
          left: 14,
          top: 12,
          fontSize: 9.5,
          letterSpacing: '.1em',
          color: '#BFF3D8',
          border: '1px solid rgba(94,224,160,.35)',
          background: 'rgba(11,13,15,.62)',
          borderRadius: 999,
          padding: '2.5px 8px',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        }}
      >
        ● REALTIME GUARD
      </span>
      <V19DemoBadge />
    </div>
  )
}

function V19Subtitle({ locale }: { locale: NoctoLocaleId }) {
  const t = V19_T[locale] || V19_T['zh-Hant']
  const en = [
    'The night wind is soft.',
    "We'll wait for you on the bridge.",
    'The signal is connected.',
  ]
  return (
    <div
      aria-hidden='true'
      style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}
    >
      <V19Scene variant='cine' />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(180deg, rgba(6,8,12,.15), rgba(6,8,12,.55))',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: '10%',
          right: '10%',
          top: '16%',
          height: 26,
          display: 'flex',
          alignItems: 'center',
          gap: 2,
        }}
      >
        {Array.from({ length: 56 }).map((_, i) => {
          const h =
            20 +
            Math.abs(Math.sin(i * 1.7) * 70) * (0.5 + 0.5 * Math.cos(i * 0.37))
          return (
            <span
              key={`sub-bar-${h.toFixed(4)}`}
              className='v19-anim'
              style={{
                flex: 1,
                height: Math.min(100, h) + '%',
                borderRadius: 2,
                background:
                  i % 7 === 0
                    ? 'rgba(255,138,61,.85)'
                    : 'rgba(200,214,236,.45)',
                transformOrigin: 'center',
                animation:
                  'v19Bar ' +
                  (1.2 + (i % 5) * 0.18) +
                  's ease-in-out ' +
                  -(i % 9) * 0.13 +
                  's infinite',
              }}
            />
          )
        })}
      </div>
      {en.map((line, i) => (
        <div
          key={line}
          className='v19-anim'
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 50,
            textAlign: 'center',
            opacity: 0,
            animation: 'v19Sub 9s ease-in-out ' + i * 3 + 's infinite',
          }}
        >
          <div
            style={{
              display: 'inline-block',
              padding: '3px 10px',
              borderRadius: 6,
              background: 'rgba(6,8,12,.62)',
              fontSize: 12.5,
              color: '#F4F7FB',
              lineHeight: 1.45,
            }}
          >
            <span
              style={{
                color: '#FFB27A',
                fontSize: 9.5,
                letterSpacing: '.12em',
                marginRight: 6,
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              }}
            >
              EN
            </span>
            {line}
            <br />
            {locale !== 'en' && (
              <>
                <br />
                <span
                  style={{
                    color: '#9FD0FF',
                    fontSize: 9.5,
                    letterSpacing: '.12em',
                    marginRight: 6,
                    fontFamily:
                      'ui-monospace, SFMono-Regular, Menlo, monospace',
                  }}
                >
                  {locale === 'zh-Hans' || locale === 'zh-Hant'
                    ? '繁中'
                    : locale.toUpperCase()}
                </span>
                {t.sub[i]}
              </>
            )}
          </div>
        </div>
      ))}
      <V19DemoBadge />
    </div>
  )
}

function V19Voice() {
  return (
    <div
      aria-hidden='true'
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        background:
          'radial-gradient(ellipse 55% 60% at 50% 50%, #1B1A22, #090B10 75%)',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: '8%',
          right: '8%',
          top: '22%',
          bottom: '30%',
          display: 'flex',
          alignItems: 'center',
          gap: 3,
        }}
      >
        {Array.from({ length: 48 }).map((_, i) => {
          const env = Math.sin((i / 47) * Math.PI)
          const h = 12 + env * (40 + 45 * Math.abs(Math.sin(i * 0.9)))
          const core = Math.abs(i - 23.5) < 10
          return (
            <span
              key={`voice-slot-${h.toFixed(4)}-${Math.sin(i * 0.9).toFixed(4)}`}
              className='v19-anim'
              style={{
                flex: 1,
                height: h + '%',
                borderRadius: 3,
                transformOrigin: 'center',
                background: core
                  ? 'linear-gradient(180deg, #FFB27A, #FF6B1A)'
                  : 'linear-gradient(180deg, rgba(190,205,230,.55), rgba(120,140,170,.35))',
                boxShadow: core ? '0 0 10px rgba(255,107,26,.55)' : 'none',
                animation:
                  'v19Bar ' +
                  (0.9 + (i % 6) * 0.14) +
                  's ease-in-out ' +
                  -(i % 7) * 0.11 +
                  's infinite',
              }}
            />
          )
        })}
      </div>
      <svg
        viewBox='0 0 400 60'
        width='100%'
        height='40'
        preserveAspectRatio='none'
        style={{ position: 'absolute', left: 0, bottom: '24%', opacity: 0.55 }}
      >
        <path
          d='M0 30 Q 25 5 50 30 T 100 30 T 150 30 T 200 30 T 250 30 T 300 30 T 350 30 T 400 30'
          fill='none'
          stroke='#FF9A55'
          strokeWidth='1.4'
        />
      </svg>
      <span
        style={{
          position: 'absolute',
          left: 14,
          top: 12,
          fontSize: 10,
          letterSpacing: '.1em',
          color: '#FFD7B8',
          border: '1px solid rgba(255,176,120,.35)',
          background: 'rgba(11,13,15,.6)',
          borderRadius: 999,
          padding: '3px 8px',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        }}
      >
        TTS · ASR · &lt;200ms
      </span>
      <V19DemoBadge />
    </div>
  )
}

function V19LLM() {
  const nodes = [
    { x: 300, y: 34, n: 'gpt' },
    { x: 300, y: 72, n: 'claude' },
    { x: 300, y: 110, n: 'gemini' },
    { x: 300, y: 148, n: 'grok' },
  ]
  return (
    <div
      aria-hidden='true'
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        background: '#0A0D12',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: '6%',
          right: '6%',
          top: '12%',
          bottom: '17%',
          borderRadius: 8,
          border: '1px solid rgba(255,255,255,.10)',
          background: 'linear-gradient(180deg, #10151E, #0B0E14)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: 18,
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            padding: '0 8px',
            borderBottom: '1px solid rgba(255,255,255,.07)',
          }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: 9,
              background: '#FF6B1A',
            }}
          />
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: 9,
              background: '#3A4354',
            }}
          />
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: 9,
              background: '#3A4354',
            }}
          />
          <span
            style={{
              marginLeft: 6,
              fontSize: 9,
              color: '#7F8B9C',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            }}
          >
            POST /v1/chat/completions
          </span>
        </div>
        <div
          style={{
            position: 'absolute',
            left: 10,
            top: 30,
            width: '40%',
            display: 'flex',
            flexDirection: 'column',
            gap: 9,
          }}
        >
          {[78, 92, 60, 86, 48].map((w) => (
            <span
              key={`llm-tok-${w}`}
              className='v19-anim'
              style={{
                display: 'block',
                height: 5,
                width: w + '%',
                borderRadius: 3,
                transformOrigin: 'left',
                background:
                  w === 78 ? 'rgba(255,138,61,.85)' : 'rgba(170,186,212,.42)',
                animation: `v19Tok 4.5s ease-in-out ${(100 - w) * 0.02}s infinite`,
              }}
            />
          ))}
          <span
            className='v19-anim'
            style={{
              display: 'block',
              width: 6,
              height: 10,
              background: '#FF9A55',
              animation: 'v19Blink 1s steps(1) infinite',
            }}
          />
        </div>
        <svg
          viewBox='0 0 360 180'
          preserveAspectRatio='xMidYMid meet'
          style={{
            position: 'absolute',
            right: 0,
            top: 18,
            width: '56%',
            height: 'calc(100% - 18px)',
          }}
        >
          <rect
            x='14'
            y='76'
            width='62'
            height='28'
            rx='7'
            fill='rgba(255,107,26,.16)'
            stroke='rgba(255,164,91,.6)'
          />
          <text
            x='45'
            y='94'
            textAnchor='middle'
            fontSize='11'
            fill='#FFD7B8'
            fontFamily='ui-monospace, monospace'
          >
            nocto
          </text>
          {nodes.map((nd, i) => (
            <g key={nd.n}>
              <path
                d={'M76 90 C 150 90, 170 ' + nd.y + ', 236 ' + nd.y}
                fill='none'
                stroke='rgba(255,255,255,.14)'
                strokeWidth='1.2'
              />
              <path
                className='v19-anim'
                d={'M76 90 C 150 90, 170 ' + nd.y + ', 236 ' + nd.y}
                fill='none'
                stroke='#FF8A3D'
                strokeWidth='2'
                strokeLinecap='round'
                strokeDasharray='26 220'
                style={{
                  animation: 'v19Pulse 3.2s linear ' + i * 0.8 + 's infinite',
                }}
              />
              <rect
                x='236'
                y={nd.y - 12}
                width='70'
                height='24'
                rx='6'
                fill='#161C27'
                stroke='rgba(255,255,255,.14)'
              />
              <text
                x='271'
                y={nd.y + 4}
                textAnchor='middle'
                fontSize='11'
                fill='#D6DEEA'
                fontFamily='ui-monospace, monospace'
              >
                {nd.n}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <V19DemoBadge />
    </div>
  )
}

export function V19CardArt({
  id,
  locale,
}: {
  id: V19Id
  locale: NoctoLocaleId
}) {
  if (id === 'watermark' || id === 'upscale') {
    return <V19Split id={id} />
  }
  if (id === 'moderation') return <V19Moderation />
  if (id === 'subtitle') return <V19Subtitle locale={locale} />
  if (id === 'voice') return <V19Voice />
  return <V19LLM />
}
