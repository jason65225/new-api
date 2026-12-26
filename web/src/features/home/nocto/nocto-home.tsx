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
import { Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'

import { useAuthStore } from '@/stores/auth-store'

import {
  CODE_LANGS,
  codeSample,
  highlightLine,
  type CodeLang,
  type EndpointId,
} from './api-code'
import { B2_IMAGES } from './b2-images'
import { ICON_ORANGE, ICON_WHITE } from './brand-paths'
import { NoctoBrandLockup } from './nocto-brand-lockup'
import { NoctoContainer } from './nocto-container'
import { useNoctoCopy } from './nocto-copy'
import { NOCTO_HOME_CSS } from './nocto-css'
import { NoctoHeader } from './nocto-header'
import { CapIcon, Hairline, V19CardArt, WingSolid } from './nocto-visuals'
import { ParticleStage } from './particle-engine'

const V19_FAMILIES = [
  { id: 'moderation' as const, cover: 'moderation' as const },
  { id: 'watermark' as const, cover: 'videoWm' as const },
  { id: 'upscale' as const, cover: 'imageWm' as const },
  { id: 'subtitle' as const, cover: 'subtitle' as const },
  { id: 'voice' as const, cover: 'voice' as const },
  { id: 'llm' as const, cover: 'llm' as const },
]

function endpointPath(endpoint: EndpointId): string {
  if (endpoint === 'moderation') return 'moderations'
  if (endpoint === 'llm') return 'chat/completions'
  return 'tasks'
}

function mapFooterHref(href: string): string {
  if (href === '/terms') return '/user-agreement'
  if (href === '/privacy') return '/privacy-policy'
  return href
}

export function NoctoHome() {
  const copy = useNoctoCopy()
  const user = useAuthStore((s) => s.auth.user)
  const heroSectionRef = useRef<HTMLElement | null>(null)
  const heroRailRef = useRef<HTMLDivElement | null>(null)
  const swipeStartX = useRef<number | null>(null)
  const [slide, setSlide] = useState(0)
  const [copySlide, setCopySlide] = useState(0)
  const [copyPhase, setCopyPhase] = useState<'idle' | 'out' | 'in'>('idle')
  const [heroIntro, setHeroIntro] = useState<'wait' | 'play' | 'done'>(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'done'
      : 'wait'
  )
  const [autoPlay, setAutoPlay] = useState(true)
  const [heroHover, setHeroHover] = useState(false)
  const [hoveredCard, setHoveredCard] = useState<string | null>(null)
  const [codeLang, setCodeLang] = useState<CodeLang>('curl')
  const [endpoint, setEndpoint] = useState<EndpointId>('video')
  const [copied, setCopied] = useState(false)
  const [viewport, setViewport] = useState(() =>
    typeof window === 'undefined' ? 1440 : window.innerWidth
  )
  const copyTimer = useRef<number | null>(null)
  const copySlideRef = useRef(0)
  const startHref = user ? '/dashboard' : '/sign-up'
  const narrow = viewport <= 768
  const stackedHero = viewport < 1024
  let arrowInset = 16
  if (stackedHero) arrowInset = 8
  else if (viewport >= 1440) arrowInset = 24
  const slides = copy.slides
  const active = slides[copySlide] ?? slides[0]
  const page = copy.page
  const families = copy.families

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) {
      return
    }
    let settle = 0
    const begin = () => {
      setHeroIntro('play')
      settle = window.setTimeout(() => setHeroIntro('done'), 1500)
    }
    if (
      (window as unknown as { __noctoParticlesReady?: boolean })
        .__noctoParticlesReady
    ) {
      begin()
    } else {
      window.addEventListener('nocto-particles-ready', begin, { once: true })
    }
    const fallback = window.setTimeout(() => {
      setHeroIntro((cur) => (cur === 'wait' ? 'play' : cur))
    }, 2500)
    return () => {
      window.removeEventListener('nocto-particles-ready', begin)
      window.clearTimeout(settle)
      window.clearTimeout(fallback)
    }
  }, [])

  let visibleHeroIntro = heroIntro
  if (slide !== 0) visibleHeroIntro = 'done'

  let heroClass: string | undefined
  if (visibleHeroIntro === 'play') heroClass = 'nocto-hero-intro'
  else if (visibleHeroIntro === 'wait') heroClass = 'nocto-hero-wait'

  useEffect(() => {
    if (slide === copySlideRef.current) return
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) {
      copySlideRef.current = slide
      return
    }
    const outTimer = window.setTimeout(() => {
      setCopyPhase('out')
    }, 0)
    copyTimer.current = window.setTimeout(() => {
      window.clearTimeout(outTimer)
      copySlideRef.current = slide
      setCopySlide(slide)
      setCopyPhase('in')
      copyTimer.current = window.setTimeout(() => {
        setCopyPhase('idle')
        copyTimer.current = null
      }, 755)
    }, 320)
  }, [slide])

  useEffect(() => {
    const measure = () => setViewport(window.innerWidth)
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  useEffect(() => {
    if (!autoPlay || heroHover) return
    const id = window.setInterval(() => {
      setSlide((prev) => (prev + 1) % 4)
    }, 6000)
    return () => window.clearInterval(id)
  }, [autoPlay, heroHover, slide])

  const go = (dir: number) => setSlide((prev) => (prev + dir + 4) % 4)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        setSlide((prev) => (prev + 3) % 4)
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        setSlide((prev) => (prev + 1) % 4)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const code = codeSample(codeLang, endpoint)
  const codeLines = code.split('\n').map((line, lineNo) => ({
    id: `code-line-${lineNo + 1}`,
    line,
    lineNo: lineNo + 1,
  }))

  return (
    <div
      className='nocto-public'
      style={{
        minHeight: '100vh',
        background: '#0B0D0F',
        color: '#F5F7FA',
        fontFamily:
          '"PingFang SC", "Noto Sans SC", "Noto Sans TC", "Segoe UI", sans-serif',
        position: 'relative',
        overflowX: 'clip',
      }}
    >
      <style>{NOCTO_HOME_CSS}</style>
      <div
        className='nocto-ambient'
        aria-hidden='true'
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 0,
          overflow: 'visible',
          animation: 'noctoDrift 18s ease-in-out infinite',
          backgroundImage: [
            'radial-gradient(ellipse 60% 16% at 80% 14%, rgba(255,107,26,0.08), transparent 72%)',
            'radial-gradient(ellipse 52% 14% at 14% 34%, rgba(72,110,170,0.06), transparent 74%)',
            'radial-gradient(ellipse 58% 14% at 72% 56%, rgba(255,107,26,0.07), transparent 72%)',
            'radial-gradient(ellipse 50% 12% at 20% 76%, rgba(72,110,170,0.06), transparent 74%)',
            'radial-gradient(ellipse 56% 10% at 60% 94%, rgba(255,107,26,0.07), transparent 72%)',
          ].join(', '),
          backgroundPosition: '0 0, 0 0, 0 0, 0 0, 0 0',
          maskImage:
            'linear-gradient(to bottom, transparent 0%, #000 8%, #000 92%, transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 0%, #000 8%, #000 92%, transparent 100%)',
        }}
      />
      <div
        aria-hidden='true'
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 0,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute',
            right: '-12%',
            top: '73%',
            width: 480,
            height: 740,
            transform: 'scaleX(-1) rotate(6deg)',
          }}
        >
          <WingSolid fill='rgba(255,255,255,0.017)' />
        </div>
      </div>

      <NoctoHeader />

      <section
        className={heroClass}
        ref={heroSectionRef}
        onMouseEnter={() => setHeroHover(true)}
        onMouseLeave={() => setHeroHover(false)}
        onPointerDown={(event) => {
          swipeStartX.current = event.clientX
        }}
        onPointerUp={(event) => {
          if (swipeStartX.current === null) return
          const delta = event.clientX - swipeStartX.current
          swipeStartX.current = null
          if (Math.abs(delta) < 48) return
          go(delta < 0 ? 1 : -1)
        }}
        style={{
          position: 'relative',
          marginTop: -68,
          paddingTop: 68,
          minHeight: stackedHero ? 860 : 'clamp(624px, 70vh, 646px)',
          boxSizing: 'border-box',
          width: '100%',
          display: 'flex',
          alignItems: stackedHero ? 'flex-end' : 'center',
          overflow: 'visible',
        }}
      >
        <ParticleStage
          slide={slide}
          iconWhite={ICON_WHITE}
          iconOrange={ICON_ORANGE}
          heroRef={heroSectionRef}
          railRef={heroRailRef}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 1,
            pointerEvents: 'none',
            backgroundImage: stackedHero
              ? [
                  'linear-gradient(180deg, rgba(11,13,15,0.18) 0%, rgba(11,13,15,0.08) 36%, rgba(11,13,15,0.72) 62%, rgba(11,13,15,0.92) 100%)',
                  'linear-gradient(180deg, rgba(11,13,15,0.28) 0%, transparent 16%)',
                ].join(', ')
              : [
                  'radial-gradient(ellipse 44% 50% at 70% 52%, rgba(255,107,26,0.10) 0%, rgba(255,107,26,0.025) 48%, transparent 72%)',
                  'linear-gradient(90deg, rgba(11,13,15,0.78) 0%, rgba(11,13,15,0.52) 34%, rgba(11,13,15,0.14) 55%, transparent 74%)',
                  'linear-gradient(180deg, rgba(11,13,15,0.28) 0%, transparent 16%)',
                ].join(', '),
          }}
        />
        <NoctoContainer
          ref={heroRailRef}
          style={{
            position: 'relative',
            zIndex: 10,
            paddingTop: stackedHero ? 360 : 96,
            paddingBottom: stackedHero ? 96 : 64,
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              width: stackedHero ? '100%' : '60%',
              maxWidth: stackedHero ? '100%' : 680,
              pointerEvents: 'none',
            }}
          >
            <div className='nocto-hero-copy' data-phase={copyPhase}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '6px 13px',
                  borderRadius: 999,
                  background: 'rgba(255,107,26,0.09)',
                  backdropFilter: 'blur(10px)',
                  boxShadow: 'inset 0 0 0 1px rgba(255,140,70,0.34)',
                  color: '#FFB27A',
                  fontSize: 12.5,
                  letterSpacing: '0.04em',
                  marginBottom: 24,
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 99,
                    background: '#FF6B1A',
                    boxShadow: '0 0 10px #FF6B1A',
                  }}
                />
                {active.eyebrow}
              </div>
              <h1
                style={{
                  margin: 0,
                  fontSize: stackedHero
                    ? 'clamp(2rem, 7vw, 2.5rem)'
                    : 'clamp(2.15rem, 2.85vw, 2.65rem)',
                  maxWidth: '100%',
                  lineHeight: 1.12,
                  letterSpacing: '-0.03em',
                  fontWeight: 620,
                  color: '#FFFFFF',
                  textShadow: '0 4px 28px rgba(0,0,0,0.45)',
                }}
              >
                {active.title}
                <br />
                <span
                  style={{
                    background:
                      'linear-gradient(125deg, #FFB87A 0%, #FF7422 48%, #DE4400 100%)',
                    WebkitBackgroundClip: 'text',
                    backgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }}
                >
                  {active.accent}
                </span>
              </h1>
              <p
                style={{
                  margin: '22px 0 32px',
                  color: '#B4BECB',
                  fontSize: narrow ? 15.5 : 16.5,
                  lineHeight: 1.78,
                  maxWidth: 540,
                  whiteSpace: 'pre-line',
                }}
              >
                {active.desc}
              </p>
              <div
                style={{
                  display: 'flex',
                  gap: 12,
                  flexWrap: 'wrap',
                  pointerEvents: 'auto',
                }}
              >
                <Link
                  to={startHref}
                  style={{
                    textDecoration: 'none',
                    borderRadius: 999,
                    padding: '13px 24px',
                    background:
                      'linear-gradient(135deg, #FF8E4D 0%, #FF5E12 100%)',
                    color: '#1A0C04',
                    fontWeight: 700,
                    fontSize: 14.5,
                    boxShadow: '0 10px 30px rgba(255,107,26,0.34)',
                    display: 'inline-block',
                  }}
                >
                  {copy.ui.heroPrimary}
                </Link>
                <Link
                  to='/docs'
                  style={{
                    textDecoration: 'none',
                    borderRadius: 999,
                    padding: '12px 22px',
                    background: 'rgba(18,22,28,0.55)',
                    backdropFilter: 'blur(10px)',
                    color: '#F2F5F8',
                    border: '1px solid rgba(255,255,255,0.16)',
                    fontSize: 14.5,
                    display: 'inline-block',
                  }}
                >
                  {copy.ui.heroSecondary}
                </Link>
              </div>
            </div>
          </div>
        </NoctoContainer>
        <button
          type='button'
          className='nocto-float'
          aria-label={copy.controls.prev}
          onClick={() => go(-1)}
          style={{
            position: 'absolute',
            left: arrowInset,
            top: stackedHero ? '30%' : '53%',
            transform: 'translateY(-50%)',
            zIndex: 12,
            width: 40,
            height: 40,
            borderRadius: '50%',
            border: '1px solid rgba(255,255,255,0.14)',
            background: 'rgba(14,17,22,0.55)',
            backdropFilter: 'blur(10px)',
            color: '#F2F5F8',
            cursor: 'pointer',
            display: 'grid',
            placeItems: 'center',
            padding: 0,
          }}
        >
          <svg
            width='16'
            height='16'
            viewBox='0 0 16 16'
            fill='none'
            aria-hidden='true'
          >
            <path
              d='M10 3.5 5.5 8l4.5 4.5'
              stroke='currentColor'
              strokeWidth='1.6'
              strokeLinecap='round'
              strokeLinejoin='round'
            />
          </svg>
        </button>
        <button
          type='button'
          className='nocto-float'
          aria-label={copy.controls.next}
          onClick={() => go(1)}
          style={{
            position: 'absolute',
            right: arrowInset,
            top: stackedHero ? '30%' : '53%',
            transform: 'translateY(-50%)',
            zIndex: 12,
            width: 40,
            height: 40,
            borderRadius: '50%',
            border: '1px solid rgba(255,255,255,0.14)',
            background: 'rgba(14,17,22,0.55)',
            backdropFilter: 'blur(10px)',
            color: '#F2F5F8',
            cursor: 'pointer',
            display: 'grid',
            placeItems: 'center',
            padding: 0,
          }}
        >
          <svg
            width='16'
            height='16'
            viewBox='0 0 16 16'
            fill='none'
            aria-hidden='true'
          >
            <path
              d='M6 3.5 10.5 8 6 12.5'
              stroke='currentColor'
              strokeWidth='1.6'
              strokeLinecap='round'
              strokeLinejoin='round'
            />
          </svg>
        </button>
        <div
          className='nocto-hero-dots'
          style={{
            position: 'absolute',
            left: '50%',
            bottom: 24,
            transform: 'translateX(-50%)',
            zIndex: 12,
            display: 'flex',
            gap: 7,
            alignItems: 'center',
            padding: '7px 10px',
            borderRadius: 999,
            background: 'rgba(14,17,22,0.42)',
            border: '1px solid rgba(255,255,255,0.07)',
            backdropFilter: 'blur(8px)',
          }}
        >
          {slides.map((item, i) => (
            <button
              key={item.eyebrow}
              type='button'
              aria-label={item.eyebrow}
              aria-current={i === slide ? 'true' : undefined}
              onClick={() => setSlide(i)}
              style={{
                width: i === slide ? 28 : 7,
                height: 7,
                borderRadius: 99,
                border: 'none',
                cursor: 'pointer',
                padding: 0,
                background: i === slide ? '#FF6B1A' : 'rgba(255,255,255,0.24)',
                boxShadow:
                  i === slide ? '0 0 10px rgba(255,107,26,0.65)' : 'none',
                transition: 'width 0.3s ease, background 0.3s ease',
              }}
            />
          ))}
        </div>
        <NoctoContainer
          className='nocto-hero-readout'
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 20,
            zIndex: 12,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 12,
            overflow: 'visible',
            pointerEvents: 'none',
          }}
        >
          {stackedHero ? null : (
            <span
              style={{
                fontSize: 11,
                letterSpacing: '0.2em',
                color: 'rgba(255,204,166,0.48)',
                pointerEvents: 'none',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                whiteSpace: 'nowrap',
              }}
            >
              0{slide + 1} / 04 ·{' '}
              {['OWL-GAZE', 'OWL-WINGS', 'SOUND-WAVE', 'ORBIT-GATEWAY'][slide]}
            </span>
          )}
          <button
            type='button'
            className='nocto-float'
            aria-label={autoPlay ? copy.controls.pause : copy.controls.play}
            aria-pressed={!autoPlay}
            onClick={() => setAutoPlay((v) => !v)}
            style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              border: '1px solid rgba(255,255,255,0.14)',
              background: 'rgba(14,17,22,0.55)',
              backdropFilter: 'blur(10px)',
              color: '#E6EBF1',
              cursor: 'pointer',
              display: 'grid',
              placeItems: 'center',
              padding: 0,
              pointerEvents: 'auto',
            }}
          >
            {autoPlay ? (
              <svg
                width='12'
                height='12'
                viewBox='0 0 12 12'
                aria-hidden='true'
              >
                <rect
                  x='2'
                  y='1.5'
                  width='2.6'
                  height='9'
                  rx='0.8'
                  fill='currentColor'
                />
                <rect
                  x='7.4'
                  y='1.5'
                  width='2.6'
                  height='9'
                  rx='0.8'
                  fill='currentColor'
                />
              </svg>
            ) : (
              <svg
                width='12'
                height='12'
                viewBox='0 0 12 12'
                aria-hidden='true'
              >
                <path
                  d='M3 1.8v8.4a.6.6 0 0 0 .92.5l6.5-4.2a.6.6 0 0 0 0-1L3.92 1.3A.6.6 0 0 0 3 1.8z'
                  fill='currentColor'
                />
              </svg>
            )}
          </button>
        </NoctoContainer>
      </section>

      <section
        style={{
          position: 'relative',
          padding: narrow ? '44px 0 56px' : '48px 0 80px',
          overflow: 'visible',
          zIndex: 1,
        }}
      >
        <NoctoContainer
          style={{
            position: 'relative',
            zIndex: 1,
          }}
        >
          <div style={{ maxWidth: 720, margin: '0 auto', textAlign: 'center' }}>
            <div
              style={{
                color: '#FF9A55',
                letterSpacing: '0.22em',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              {page.b2Eyebrow}
            </div>
            <h2
              style={{
                margin: '16px 0 16px',
                fontSize: narrow ? 30 : 44,
                lineHeight: 1.18,
                letterSpacing: '-0.035em',
                fontWeight: 700,
                whiteSpace: 'pre-line',
              }}
            >
              {page.b2Title}
            </h2>
            <p
              style={{
                margin: 0,
                color: '#9AA6B5',
                fontSize: 16,
                lineHeight: 1.75,
                whiteSpace: 'pre-line',
              }}
            >
              {page.b2Intro}
            </p>
          </div>
          <div className='nocto-home-foundation' style={{ marginTop: 48 }}>
            {page.rows.map((row, i) => (
              <div
                key={row.title}
                className='nocto-row nocto-b2-card'
                style={{
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  padding: 0,
                  overflow: 'hidden',
                  borderRadius: 20,
                  border: '1px solid rgba(255,255,255,0.08)',
                  background:
                    'linear-gradient(180deg, rgba(22,27,35,0.66), rgba(12,14,18,0.46))',
                  backdropFilter: 'blur(12px)',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)',
                }}
              >
                <div
                  className='nocto-b2-media'
                  style={{
                    position: 'relative',
                    width: '100%',
                    height: 112,
                    flex: '0 0 auto',
                    overflow: 'hidden',
                    background: '#0B0D0F',
                  }}
                >
                  <img
                    src={B2_IMAGES[i]}
                    alt=''
                    aria-hidden='true'
                    style={{
                      display: 'block',
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      objectPosition: 'center',
                      transition: 'transform 0.55s cubic-bezier(0.22,1,0.36,1)',
                    }}
                  />
                  <span
                    aria-hidden='true'
                    style={{
                      position: 'absolute',
                      inset: 0,
                      pointerEvents: 'none',
                      background:
                        'linear-gradient(180deg, rgba(11,13,15,0.08) 0%, transparent 45%, rgba(16,20,26,0.92) 100%)',
                    }}
                  />
                  <span
                    style={{
                      position: 'absolute',
                      top: 10,
                      right: 12,
                      zIndex: 2,
                      fontFamily:
                        'ui-monospace, SFMono-Regular, Menlo, monospace',
                      fontSize: 12,
                      fontWeight: 600,
                      letterSpacing: '0.08em',
                      color: '#FF9C66',
                      padding: '4px 10px',
                      borderRadius: 999,
                      background: 'rgba(11, 13, 15, 0.68)',
                      backdropFilter: 'blur(8px)',
                      border: '1px solid rgba(255, 107, 26, 0.30)',
                      lineHeight: 1.3,
                    }}
                  >
                    0{i + 1}
                  </span>
                </div>
                <span
                  aria-hidden='true'
                  style={{
                    position: 'absolute',
                    left: 24,
                    right: 24,
                    top: 0,
                    height: 1,
                    zIndex: 3,
                    background:
                      'linear-gradient(90deg, transparent, rgba(255,164,91,0.55), transparent)',
                    pointerEvents: 'none',
                  }}
                />
                <div
                  style={{
                    padding: narrow ? '18px 20px 22px' : '20px 24px 26px',
                    display: 'flex',
                    flexDirection: 'column',
                    flex: '1 1 auto',
                  }}
                >
                  <h3
                    style={{
                      margin: 0,
                      fontSize: 18.5,
                      letterSpacing: '-0.015em',
                      lineHeight: 1.4,
                    }}
                  >
                    {row.title}
                  </h3>
                  <p
                    style={{
                      margin: '10px 0 0',
                      color: '#9AA6B5',
                      fontSize: 14,
                      lineHeight: 1.75,
                    }}
                  >
                    {row.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <div
            style={{ display: 'flex', justifyContent: 'center', marginTop: 36 }}
          >
            <div
              className='nocto-metrics nocto-home-metrics'
              style={{
                position: 'relative',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                padding: '0 8px',
              }}
            >
              {page.metrics.map((metric, i) => (
                <div
                  key={metric[1]}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    textAlign: 'center',
                    position: 'relative',
                    minWidth: 170,
                    padding: '18px 34px',
                  }}
                >
                  {i > 0 ? (
                    <span
                      aria-hidden='true'
                      style={{
                        position: 'absolute',
                        left: 0,
                        top: 6,
                        bottom: 6,
                        width: 1,
                        background:
                          'linear-gradient(180deg, transparent 0%, rgba(255,255,255,0.10) 20%, rgba(255,255,255,0.10) 80%, transparent 100%)',
                      }}
                    />
                  ) : null}
                  <span
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      height: 30,
                      lineHeight: 1,
                      fontSize: metric[0].length > 6 ? 19 : 24,
                      fontWeight: 700,
                      color: '#FFD7B8',
                      letterSpacing:
                        metric[0].length > 6 ? '0.02em' : '-0.01em',
                      fontFamily:
                        metric[0].length > 6
                          ? 'ui-monospace, SFMono-Regular, Menlo, monospace'
                          : 'inherit',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {metric[0]}
                  </span>
                  <span
                    style={{
                      fontSize: 12.5,
                      lineHeight: 1.2,
                      color: '#8E9AAB',
                      letterSpacing: '0.06em',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {metric[1]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </NoctoContainer>
      </section>

      <section
        id='capabilities'
        style={{
          position: 'relative',
          zIndex: 1,
          padding: narrow ? '72px 0' : '104px 0 96px',
          borderTop: '1px solid rgba(255, 255, 255, 0.065)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.065)',
          overflow: 'hidden',
        }}
      >
        <div
          aria-hidden='true'
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 0,
            pointerEvents: 'none',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage:
                'radial-gradient(ellipse 46% 60% at 82% 30%, rgba(255,107,26,0.22), transparent 72%), radial-gradient(ellipse 44% 60% at 12% 78%, rgba(72,110,170,0.20), transparent 74%)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: '-8%',
              top: '-10%',
              width: 500,
              height: 770,
              transform: 'rotate(10deg)',
            }}
          >
            <WingSolid fill='rgba(255,255,255,0.14)' />
          </div>
        </div>
        <div
          aria-hidden='true'
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 0,
            pointerEvents: 'none',
            background: 'rgba(19, 24, 31, 0.90)',
          }}
        />
        <NoctoContainer
          style={{
            position: 'relative',
            zIndex: 1,
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: 40 }}>
            <h2
              style={{
                margin: 0,
                fontSize: narrow ? 30 : 44,
                letterSpacing: '-0.035em',
                fontWeight: 700,
              }}
            >
              {page.b3Title}
              {copy.locale === 'zh-Hant' ||
              copy.locale === 'zh-Hans' ||
              copy.locale === 'ja'
                ? null
                : ' '}
              <span
                style={{
                  background:
                    'linear-gradient(125deg, #FFB87A 0%, #FF7422 48%, #DE4400 100%)',
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  color: 'transparent',
                }}
              >
                {page.b3Accent}
              </span>
            </h2>
            <div
              aria-hidden='true'
              style={{
                width: 88,
                height: 2,
                margin: '16px auto 14px',
                borderRadius: 99,
                background:
                  'linear-gradient(90deg, transparent, #FF6B1A, transparent)',
                boxShadow: '0 0 16px rgba(255,107,26,0.55)',
              }}
            />
            <p style={{ margin: 0, color: '#8E9AAB', fontSize: 15 }}>
              {page.b3Intro}
            </p>
          </div>
          <div className='nocto-home-caps'>
            {V19_FAMILIES.map((card) => {
              const revealed = hoveredCard === card.id
              const nm = families.cards[card.id].name
              const summary = families.cards[card.id].sum
              const isSplit = card.id === 'watermark' || card.id === 'upscale'
              return (
                <div
                  className='nocto-cap'
                  key={card.id}
                  onMouseEnter={() => setHoveredCard(card.id)}
                  onMouseLeave={() => setHoveredCard(null)}
                  style={{ borderRadius: 18 }}
                >
                  <Hairline
                    radius={18}
                    tone={revealed || narrow ? 'warm' : 'subtle'}
                  >
                    <div
                      style={{
                        position: 'relative',
                        aspectRatio: '16 / 9',
                        background: '#101318',
                      }}
                    >
                      <V19CardArt id={card.id} locale={copy.locale} />
                      {!isSplit ? (
                        <span
                          style={{
                            position: 'absolute',
                            top: 10,
                            right: 10,
                            zIndex: 2,
                            fontSize: 10,
                            letterSpacing: '0.12em',
                            color: '#FFD7B8',
                            border: '1px solid rgba(255,176,120,0.35)',
                            background: 'rgba(11,13,15,0.55)',
                            borderRadius: 999,
                            padding: '3px 7px',
                            fontFamily:
                              'ui-monospace, SFMono-Regular, Menlo, monospace',
                          }}
                        >
                          {card.id.toUpperCase()}
                        </span>
                      ) : null}
                      <span
                        aria-hidden='true'
                        style={{
                          position: 'absolute',
                          inset: 0,
                          pointerEvents: 'none',
                          boxShadow:
                            'inset 0 0 0 1px rgba(255,255,255,0.06), inset 0 1px 0 rgba(255,255,255,0.10)',
                          borderRadius: 17,
                          zIndex: 6,
                        }}
                      />
                      {narrow ? null : (
                        <div
                          style={{
                            position: 'absolute',
                            left: 0,
                            right: 0,
                            bottom: 0,
                            zIndex: 7,
                            padding: '28px 14px 12px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            background:
                              'linear-gradient(180deg, transparent, rgba(8,10,13,0.88))',
                            opacity: revealed ? 0 : 1,
                            transition: 'opacity 0.28s ease',
                            pointerEvents: 'none',
                          }}
                        >
                          <CapIcon kind={card.cover} />
                          <span
                            style={{
                              fontSize: 14.5,
                              fontWeight: 600,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {nm}
                          </span>
                        </div>
                      )}
                      {narrow ? null : (
                        <div
                          style={{
                            position: 'absolute',
                            left: 0,
                            right: 0,
                            bottom: 0,
                            zIndex: 8,
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'flex-end',
                            padding: '12px 14px',
                            background:
                              'linear-gradient(180deg, transparent, rgba(8,10,13,0.92) 60%)',
                            opacity: revealed ? 1 : 0,
                            transition: 'opacity 0.28s ease',
                            pointerEvents: 'none',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              marginBottom: 8,
                            }}
                          >
                            <CapIcon kind={card.cover} />
                            <span
                              style={{
                                fontWeight: 600,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {nm}
                            </span>
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                            }}
                          >
                            <span
                              style={{
                                color: '#FFD2B0',
                                fontSize: 12,
                                fontWeight: 600,
                                letterSpacing: '0.02em',
                                border: '1px solid rgba(255,176,120,0.28)',
                                background: 'rgba(255,107,26,0.10)',
                                borderRadius: 999,
                                padding: '4px 9px',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {summary}
                            </span>
                            <Link
                              to='/capabilities'
                              search={{ category: card.id }}
                              style={{
                                textDecoration: 'none',
                                border: '1px solid rgba(255,176,120,0.45)',
                                background: 'rgba(255,107,26,0.16)',
                                color: '#FFE6D4',
                                borderRadius: 999,
                                padding: '6px 12px',
                                fontSize: 12.5,
                                whiteSpace: 'nowrap',
                                pointerEvents: revealed ? 'auto' : 'none',
                              }}
                            >
                              {families.cta}
                            </Link>
                          </div>
                        </div>
                      )}
                    </div>
                    {narrow ? (
                      <div style={{ padding: '12px 14px 14px' }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                          }}
                        >
                          <CapIcon kind={card.cover} />
                          <span style={{ fontWeight: 600 }}>{nm}</span>
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            gap: 8,
                            marginTop: 8,
                          }}
                        >
                          <span
                            style={{
                              color: '#FFD2B0',
                              fontSize: 12,
                              fontWeight: 600,
                              border: '1px solid rgba(255,176,120,0.28)',
                              background: 'rgba(255,107,26,0.10)',
                              borderRadius: 999,
                              padding: '4px 9px',
                            }}
                          >
                            {summary}
                          </span>
                          <Link
                            to='/capabilities'
                            search={{ category: card.id }}
                            style={{
                              textDecoration: 'none',
                              border: '1px solid rgba(255,176,120,0.45)',
                              background: 'rgba(255,107,26,0.16)',
                              color: '#FFE6D4',
                              borderRadius: 999,
                              padding: '6px 12px',
                              fontSize: 12.5,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {families.cta}
                          </Link>
                        </div>
                      </div>
                    ) : null}
                  </Hairline>
                </div>
              )
            })}
          </div>
          <div
            style={{ display: 'flex', justifyContent: 'center', marginTop: 36 }}
          >
            <span
              className='nocto-browse-all'
              style={{
                padding: 1,
                borderRadius: 999,
                background:
                  'linear-gradient(90deg, rgba(255,255,255,0.16), rgba(255,107,26,0.7), rgba(255,255,255,0.12))',
                display: 'inline-flex',
              }}
            >
              <Link
                to='/capabilities'
                style={{
                  display: 'inline-block',
                  textDecoration: 'none',
                  borderRadius: 999,
                  padding: '11px 22px',
                  background: '#101318',
                  color: '#F4E6DC',
                  fontSize: 14,
                }}
              >
                {page.browseAll}
              </Link>
            </span>
          </div>
        </NoctoContainer>
      </section>

      <section
        id='api-playground'
        style={{
          position: 'relative',
          zIndex: 1,
          padding: narrow ? '64px 0 40px' : '100px 0 60px',
          overflow: 'visible',
        }}
      >
        <NoctoContainer>
          <div style={{ maxWidth: 720, margin: '0 auto', textAlign: 'center' }}>
            <div
              style={{
                color: '#FF9A55',
                letterSpacing: '0.2em',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              {page.b4Eyebrow}
            </div>
            <h2
              style={{
                margin: '14px 0 14px',
                fontSize: narrow ? 30 : 44,
                letterSpacing: '-0.035em',
                lineHeight: 1.18,
                fontWeight: 700,
              }}
            >
              {page.b4Title}
            </h2>
            <p
              style={{
                margin: 0,
                color: '#9AA6B5',
                fontSize: 15.5,
                lineHeight: 1.75,
              }}
            >
              {page.b4Intro}
            </p>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: narrow ? '1fr' : 'repeat(3, minmax(0, 1fr))',
              gap: 14,
              maxWidth: 1040,
              margin: '40px auto 0',
            }}
          >
            {page.devStrip.map((label, i) => (
              <div
                key={label}
                className='nocto-pill'
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '14px 18px',
                  borderRadius: 14,
                  border: '1px solid rgba(255,255,255,0.08)',
                  background:
                    'linear-gradient(180deg, rgba(22,27,35,0.62), rgba(12,14,18,0.42))',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
                }}
              >
                <span
                  aria-hidden='true'
                  style={{
                    flex: '0 0 auto',
                    width: 28,
                    height: 28,
                    borderRadius: 8,
                    display: 'grid',
                    placeItems: 'center',
                    border: '1px solid rgba(255,164,91,0.35)',
                    background: 'rgba(255,107,26,0.10)',
                    color: '#FFB27A',
                    fontFamily:
                      'ui-monospace, SFMono-Regular, Menlo, monospace',
                    fontSize: 11,
                  }}
                >
                  0{i + 1}
                </span>
                <span
                  style={{
                    fontSize: 14.5,
                    fontWeight: 600,
                    color: '#F2F5F8',
                    lineHeight: 1.4,
                  }}
                >
                  {label}
                </span>
              </div>
            ))}
          </div>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              alignItems: 'center',
              gap: 10,
              marginTop: 18,
            }}
          >
            {['OpenAI SDK', 'Postman', 'nocto-cli', 'Agent Skill'].map(
              (tag, i) => (
                <span
                  key={tag}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  {i > 0 ? (
                    <span
                      aria-hidden='true'
                      style={{
                        width: 3,
                        height: 3,
                        borderRadius: 99,
                        background: 'rgba(255,176,120,0.55)',
                      }}
                    />
                  ) : null}
                  <span
                    style={{
                      fontFamily:
                        'ui-monospace, SFMono-Regular, Menlo, monospace',
                      fontSize: 11.5,
                      color: '#C9D2DD',
                      padding: '5px 11px',
                      borderRadius: 999,
                      border: '1px solid rgba(255,255,255,0.10)',
                      background: 'rgba(255,255,255,0.03)',
                    }}
                  >
                    {tag}
                  </span>
                </span>
              )
            )}
          </div>
          <div style={{ maxWidth: 980, margin: '36px auto 0' }}>
            <Hairline radius={20} tone='warm'>
              <div style={{ background: 'rgba(10,12,16,0.55)' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                    padding: '12px 16px',
                    borderBottom: '1px solid rgba(255,255,255,0.06)',
                    alignItems: 'center',
                  }}
                >
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: 8 }}
                  >
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 99,
                        background: '#FF6B1A',
                        boxShadow: '0 0 10px #FF6B1A',
                      }}
                    />
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 99,
                        background: 'rgba(255,255,255,0.18)',
                      }}
                    />
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 99,
                        background: 'rgba(255,255,255,0.12)',
                      }}
                    />
                    <span
                      style={{
                        marginLeft: 6,
                        fontFamily:
                          'ui-monospace, SFMono-Regular, Menlo, monospace',
                        fontSize: 11.5,
                        color: '#FFD2B0',
                        letterSpacing: '0.04em',
                      }}
                    >
                      POST https://run.noctoapi.com/v1/
                      {endpointPath(endpoint)}
                    </span>
                  </div>
                  <button
                    type='button'
                    onClick={() => {
                      void navigator.clipboard?.writeText(code)
                      setCopied(true)
                      window.setTimeout(() => setCopied(false), 1600)
                    }}
                    style={{
                      cursor: 'pointer',
                      borderRadius: 999,
                      border: '1px solid rgba(255,255,255,0.14)',
                      background: copied
                        ? 'rgba(255,107,26,0.18)'
                        : 'rgba(255,255,255,0.04)',
                      color: '#F2F5F8',
                      padding: '7px 12px',
                      fontSize: 12.5,
                    }}
                  >
                    {copied ? copy.ui.copied : copy.ui.copy}
                  </button>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                    padding: '10px 16px 0',
                    alignItems: 'center',
                  }}
                >
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {CODE_LANGS.map((item) => (
                      <button
                        key={item.id}
                        type='button'
                        onClick={() => setCodeLang(item.id)}
                        style={{
                          border: 'none',
                          cursor: 'pointer',
                          borderRadius: 999,
                          padding: '8px 14px',
                          fontSize: 13,
                          color: codeLang === item.id ? '#1A0C04' : '#C5CED8',
                          background:
                            codeLang === item.id
                              ? 'linear-gradient(135deg, #FF9A55 0%, #FF6B1A 100%)'
                              : 'rgba(255,255,255,0.04)',
                          boxShadow:
                            codeLang === item.id
                              ? '0 0 18px rgba(255,107,26,0.35)'
                              : 'inset 0 0 0 1px rgba(255,255,255,0.08)',
                          fontWeight: codeLang === item.id ? 650 : 500,
                        }}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {(['video', 'moderation', 'llm'] as EndpointId[]).map(
                      (id) => (
                        <button
                          key={id}
                          type='button'
                          onClick={() => setEndpoint(id)}
                          style={{
                            border: 'none',
                            cursor: 'pointer',
                            borderRadius: 999,
                            padding: '8px 14px',
                            fontSize: 13,
                            color: endpoint === id ? '#1A0C04' : '#C5CED8',
                            background:
                              endpoint === id
                                ? 'linear-gradient(135deg, #FF9A55 0%, #FF6B1A 100%)'
                                : 'rgba(255,255,255,0.04)',
                            boxShadow:
                              endpoint === id
                                ? '0 0 18px rgba(255,107,26,0.35)'
                                : 'inset 0 0 0 1px rgba(255,255,255,0.08)',
                            fontWeight: endpoint === id ? 650 : 500,
                          }}
                        >
                          {copy.endpointLabel(id)}
                        </button>
                      )
                    )}
                  </div>
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '42px minmax(0, 1fr)',
                    padding: '14px 10px 10px',
                    fontFamily:
                      'ui-monospace, SFMono-Regular, Menlo, monospace',
                    fontSize: 13,
                    lineHeight: 1.7,
                    minHeight: 300,
                  }}
                >
                  <div
                    aria-hidden='true'
                    style={{
                      color: 'rgba(255,255,255,0.28)',
                      textAlign: 'right',
                      paddingRight: 10,
                      userSelect: 'none',
                    }}
                  >
                    {codeLines.map((entry) => (
                      <div key={entry.id}>{entry.lineNo}</div>
                    ))}
                  </div>
                  <pre
                    style={{
                      margin: 0,
                      overflowX: 'auto',
                      color: '#E7EDF5',
                      whiteSpace: 'pre',
                    }}
                  >
                    {codeLines.map((entry) => (
                      <div key={entry.id}>{highlightLine(entry.line)}</div>
                    ))}
                  </pre>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 10,
                    flexWrap: 'wrap',
                    padding: '10px 18px 14px',
                    color: '#9AA6B5',
                    fontSize: 12.5,
                    borderTop: '1px solid rgba(255,255,255,0.05)',
                  }}
                >
                  <span>Base URL: https://run.noctoapi.com/v1</span>
                  <span>AI Agent Ready: CLI / Skill / MCP (V1.1)</span>
                </div>
              </div>
            </Hairline>
          </div>
        </NoctoContainer>
      </section>

      <section
        style={{
          position: 'relative',
          zIndex: 1,
          padding: narrow ? '48px 0' : '76px 0',
        }}
      >
        <NoctoContainer>
          <div style={{ maxWidth: 720, margin: '0 auto', textAlign: 'center' }}>
            <div
              style={{
                color: '#FF9A55',
                letterSpacing: '0.2em',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              {page.b5Eyebrow}
            </div>
            <h2
              style={{
                margin: '14px 0 14px',
                fontSize: narrow ? 30 : 44,
                letterSpacing: '-0.035em',
                lineHeight: 1.18,
                fontWeight: 700,
              }}
            >
              {page.b5Title}
            </h2>
            <p
              style={{
                margin: 0,
                color: '#9AA6B5',
                fontSize: 15.5,
                lineHeight: 1.8,
              }}
            >
              {page.b5Intro}
            </p>
            <Link
              to='/docs'
              style={{
                display: 'inline-block',
                marginTop: 18,
                color: '#FFB27A',
                textDecoration: 'none',
                fontSize: 14.5,
                fontWeight: 600,
                borderBottom: '1px solid rgba(255,176,120,0.4)',
                paddingBottom: 2,
              }}
            >
              {page.b5Link}
            </Link>
          </div>
          <div
            style={{
              position: 'relative',
              display: 'grid',
              gridTemplateColumns: narrow ? '1fr' : 'repeat(3, minmax(0, 1fr))',
              gap: 24,
              marginTop: 48,
            }}
          >
            {page.steps.map((step, i) => (
              <div
                key={step.title}
                style={{ position: 'relative', minWidth: 0 }}
              >
                {i > 0 && !narrow ? (
                  <span
                    aria-hidden='true'
                    style={{
                      position: 'absolute',
                      left: -24,
                      top: 46,
                      width: 24,
                      height: 24,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      zIndex: 2,
                    }}
                  >
                    <span
                      style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        top: '50%',
                        height: 1,
                        background:
                          'linear-gradient(90deg, rgba(255,164,91,0.15), rgba(255,164,91,0.55))',
                      }}
                    />
                    <svg
                      width='8'
                      height='10'
                      viewBox='0 0 8 10'
                      fill='none'
                      style={{ position: 'relative', marginLeft: 6 }}
                    >
                      <path
                        d='M1.5 1 6 5 1.5 9'
                        stroke='#FFB27A'
                        strokeWidth='1.4'
                        strokeLinecap='round'
                        strokeLinejoin='round'
                      />
                    </svg>
                  </span>
                ) : null}
                <div
                  className='nocto-row'
                  style={{
                    position: 'relative',
                    height: '100%',
                    boxSizing: 'border-box',
                    display: 'flex',
                    flexDirection: 'column',
                    padding: '26px 24px 24px',
                    borderRadius: 20,
                    border: '1px solid rgba(255,255,255,0.08)',
                    background:
                      'linear-gradient(180deg, rgba(22,27,35,0.66), rgba(12,14,18,0.46))',
                    backdropFilter: 'blur(12px)',
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)',
                  }}
                >
                  <span
                    aria-hidden='true'
                    style={{
                      position: 'absolute',
                      left: 24,
                      right: 24,
                      top: 0,
                      height: 1,
                      background:
                        'linear-gradient(90deg, transparent, rgba(255,164,91,0.55), transparent)',
                      pointerEvents: 'none',
                    }}
                  />
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      gap: 12,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 26,
                        fontWeight: 700,
                        color: '#FF8A45',
                        letterSpacing: '0.06em',
                        fontFamily:
                          'ui-monospace, SFMono-Regular, Menlo, monospace',
                      }}
                    >
                      0{i + 1}
                    </span>
                    <h3
                      style={{
                        margin: 0,
                        fontSize: 19,
                        letterSpacing: '-0.015em',
                      }}
                    >
                      {step.title}
                    </h3>
                  </div>
                  <p
                    style={{
                      margin: '10px 0 22px',
                      color: '#9AA6B5',
                      fontSize: 13.5,
                      lineHeight: 1.7,
                    }}
                  >
                    {step.detail}
                  </p>
                  <div style={{ marginTop: 'auto' }}>
                    <div
                      aria-hidden='true'
                      style={{
                        borderRadius: 12,
                        border: '1px solid rgba(255,255,255,0.08)',
                        background: 'rgba(8,10,13,0.7)',
                        padding: '12px 12px',
                        fontFamily:
                          'ui-monospace, SFMono-Regular, Menlo, monospace',
                        fontSize: 11.5,
                        minHeight: 64,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        gap: 8,
                      }}
                    >
                      {i === 0 ? (
                        <>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              color: '#6E7A8A',
                              fontSize: 10,
                              letterSpacing: '0.12em',
                            }}
                          >
                            <span>API KEY</span>
                            <span style={{ color: '#7BE0A3' }}>
                              ● {page.keyStatus}
                            </span>
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              padding: '7px 9px',
                              borderRadius: 8,
                              background: 'rgba(255,107,26,0.08)',
                              border: '1px solid rgba(255,164,91,0.25)',
                              color: '#FFD7B8',
                            }}
                          >
                            <svg
                              width='12'
                              height='12'
                              viewBox='0 0 16 16'
                              fill='none'
                            >
                              <circle
                                cx='5.5'
                                cy='8'
                                r='3'
                                stroke='#FFB27A'
                                strokeWidth='1.4'
                              />
                              <path
                                d='M8.5 8H14M12 8v2.4'
                                stroke='#FFB27A'
                                strokeWidth='1.4'
                                strokeLinecap='round'
                              />
                            </svg>
                            <span>sk-nocto-live-••••9f2a</span>
                          </div>
                        </>
                      ) : null}
                      {i === 1 ? (
                        <>
                          <div
                            style={{
                              color: '#6E7A8A',
                              fontSize: 10,
                              letterSpacing: '0.12em',
                            }}
                          >
                            CONFIG
                          </div>
                          <div
                            style={{
                              padding: '8px 9px',
                              borderRadius: 8,
                              background: 'rgba(255,255,255,0.03)',
                              border: '1px solid rgba(255,255,255,0.07)',
                              whiteSpace: 'nowrap',
                              fontSize: 10,
                            }}
                          >
                            <span style={{ color: '#C9D2DD' }}>base_url</span>
                            <span style={{ color: '#8E9AAB' }}> = </span>
                            <span
                              style={{
                                color: '#FFB27A',
                                background: 'rgba(255,107,26,0.14)',
                                borderRadius: 4,
                                padding: '1px 3px',
                              }}
                            >
                              "https://run.noctoapi.com/v1"
                            </span>
                          </div>
                        </>
                      ) : null}
                      {i === 2 ? (
                        <>
                          <div
                            style={{
                              color: '#6E7A8A',
                              fontSize: 10,
                              letterSpacing: '0.12em',
                            }}
                          >
                            TELEMETRY
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              flexWrap: 'wrap',
                            }}
                          >
                            <span
                              style={{
                                color: '#7BE0A3',
                                padding: '3px 7px',
                                borderRadius: 6,
                                background: 'rgba(80,200,130,0.10)',
                                border: '1px solid rgba(80,200,130,0.28)',
                              }}
                            >
                              200 OK
                            </span>
                            <span style={{ color: '#E6EBF1' }}>142ms</span>
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'flex-end',
                              gap: 3,
                              height: 16,
                            }}
                          >
                            {(
                              [
                                ['b1', 6],
                                ['b2', 10],
                                ['b3', 8],
                                ['b4', 14],
                                ['b5', 9],
                                ['b6', 12],
                                ['b7', 16],
                                ['b8', 7],
                                ['b9', 11],
                                ['b10', 13],
                                ['b11', 8],
                                ['b12', 15],
                                ['b13', 10],
                                ['b14', 6],
                              ] as const
                            ).map(([id, h], k) => (
                              <span
                                key={id}
                                style={{
                                  width: 4,
                                  height: h,
                                  borderRadius: 2,
                                  background:
                                    k % 3 === 0
                                      ? '#FF6B1A'
                                      : 'rgba(255,176,120,0.45)',
                                }}
                              />
                            ))}
                            <span
                              style={{
                                marginLeft: 6,
                                color: '#9AA6B5',
                                fontSize: 10.5,
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {page.telemetry}
                            </span>
                          </div>
                        </>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </NoctoContainer>
      </section>

      <section
        style={{
          position: 'relative',
          zIndex: 1,
          padding: narrow ? '48px 20px 56px' : '72px 28px 88px',
        }}
      >
        <div style={{ maxWidth: 1100, margin: '0 auto', position: 'relative' }}>
          <div
            aria-hidden='true'
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: 900,
              height: 460,
              transform: 'translate(-50%, -50%)',
              pointerEvents: 'none',
              background:
                'radial-gradient(ellipse at center, rgba(255,107,26,0.16), rgba(255,107,26,0.05) 42%, transparent 72%)',
              zIndex: 0,
            }}
          />
          <Hairline
            radius={24}
            tone='bright'
            style={{ position: 'relative', zIndex: 1 }}
          >
            <div
              style={{
                position: 'relative',
                padding: narrow ? '40px 22px' : '60px 48px',
                textAlign: 'center',
                background:
                  'linear-gradient(180deg, rgba(24,20,18,0.42), rgba(12,14,18,0.30))',
              }}
            >
              <h2
                style={{
                  margin: 0,
                  fontSize: narrow ? 30 : 42,
                  letterSpacing: '-0.035em',
                  fontWeight: 700,
                }}
              >
                {page.ctaTitle}
              </h2>
              <p
                style={{
                  margin: '16px auto 0',
                  maxWidth: 720,
                  color: '#A7B1BE',
                  fontSize: 15.5,
                  lineHeight: 1.8,
                }}
              >
                {page.ctaDesc}
              </p>
              <div
                style={{
                  marginTop: 30,
                  display: 'flex',
                  justifyContent: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <Link
                  to={startHref}
                  style={{
                    textDecoration: 'none',
                    borderRadius: 999,
                    padding: '13px 26px',
                    background: 'linear-gradient(135deg, #FF9A55, #FF5E12)',
                    color: '#1A0C04',
                    fontWeight: 700,
                    boxShadow: '0 10px 30px rgba(255,107,26,0.32)',
                  }}
                >
                  {page.ctaPrimary}
                </Link>
                <Link
                  to='/docs'
                  style={{
                    textDecoration: 'none',
                    borderRadius: 999,
                    padding: '12px 22px',
                    border: '1px solid rgba(255,255,255,0.16)',
                    background: 'rgba(255,255,255,0.04)',
                    color: '#F4E6DC',
                    fontWeight: 600,
                  }}
                >
                  {page.ctaSecondary}
                </Link>
              </div>
            </div>
          </Hairline>
        </div>
      </section>

      <footer
        style={{
          position: 'relative',
          zIndex: 1,
          background: 'rgba(255,255,255,0.025)',
          borderTop: '1px solid rgba(255,255,255,0.06)',
          padding: narrow ? '44px 0 24px' : '60px 0 28px',
        }}
      >
        <NoctoContainer className='nocto-home-footer-grid'>
          <div>
            <NoctoBrandLockup height={30} />
            <p
              style={{
                margin: '16px 0 0',
                color: '#8E9AAB',
                fontSize: 13.5,
                lineHeight: 1.75,
                maxWidth: 300,
              }}
            >
              {page.footDesc}
            </p>
            <div
              style={{
                marginTop: 14,
                paddingTop: 12,
                borderTop: '1px solid rgba(255,255,255,0.05)',
                color: '#6E7A8A',
                fontSize: 12,
                lineHeight: 1.6,
                letterSpacing: '0.01em',
              }}
            >
              {page.footMeta}
            </div>
          </div>
          {page.footCols.map((col) => (
            <div key={col.title}>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 650,
                  color: '#F2F5F8',
                  letterSpacing: '0.04em',
                  marginBottom: 14,
                }}
              >
                {col.title}
              </div>
              <ul
                style={{
                  listStyle: 'none',
                  margin: 0,
                  padding: 0,
                  display: 'grid',
                  gap: 10,
                }}
              >
                {col.links
                  .filter((link) => !link.href.startsWith('mailto:'))
                  .map((link) => (
                    <li key={link.label}>
                      <a
                        href={mapFooterHref(link.href)}
                        style={{
                          color: '#8E9AAB',
                          textDecoration: 'none',
                          fontSize: 13.5,
                        }}
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </NoctoContainer>
        <NoctoContainer
          style={{
            marginTop: 40,
            paddingTop: 20,
            borderTop: '1px solid rgba(255,255,255,0.06)',
            display: 'flex',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            color: '#6E7A8A',
            fontSize: 12.5,
          }}
        >
          <span>{page.rights}</span>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {(
              [
                [
                  'X',
                  'https://x.com/noctoapi',
                  'M13.6 2.5h2.3l-5 5.7 5.9 7.8h-4.6l-3.6-4.7-4.1 4.7H2.2l5.4-6.1L1.9 2.5h4.7l3.3 4.3 3.7-4.3zm-.8 12.1h1.3L5.9 3.8H4.5l8.3 10.8z',
                ],
                [
                  'GitHub',
                  'https://github.com/noctoapi',
                  'M9 1.6a7.4 7.4 0 0 0-2.3 14.4c.4.1.5-.2.5-.4v-1.4c-2.1.5-2.6-1-2.6-1-.3-.9-.8-1.1-.8-1.1-.7-.5 0-.5 0-.5.8.1 1.2.8 1.2.8.7 1.2 1.8.9 2.3.7 0-.5.3-.9.5-1.1-1.7-.2-3.5-.9-3.5-3.8 0-.8.3-1.5.8-2.1-.1-.2-.3-1 .1-2 0 0 .6-.2 2.1.8a7.3 7.3 0 0 1 3.8 0c1.5-1 2.1-.8 2.1-.8.4 1 .2 1.8.1 2 .5.6.8 1.3.8 2.1 0 2.9-1.8 3.6-3.5 3.8.3.2.5.7.5 1.4v2.1c0 .2.1.5.5.4A7.4 7.4 0 0 0 9 1.6z',
                ],
                [
                  'Discord',
                  'https://discord.gg/noctoapi',
                  'M14.6 3.9A12.3 12.3 0 0 0 11.5 3l-.4.8a11.4 11.4 0 0 0-4.2 0L6.5 3a12.3 12.3 0 0 0-3.1.9C1.4 6.8.9 9.7 1.1 12.5a12.4 12.4 0 0 0 3.8 1.9l.8-1.3a8 8 0 0 1-1.3-.6l.3-.2a8.8 8.8 0 0 0 7.6 0l.3.2a8 8 0 0 1-1.3.6l.8 1.3a12.4 12.4 0 0 0 3.8-1.9c.3-3.3-.5-6.1-2.3-8.6zM6.4 10.8c-.7 0-1.3-.7-1.3-1.5s.6-1.5 1.3-1.5 1.3.7 1.3 1.5-.6 1.5-1.3 1.5zm5.2 0c-.7 0-1.3-.7-1.3-1.5s.6-1.5 1.3-1.5 1.3.7 1.3 1.5-.6 1.5-1.3 1.5z',
                ],
                [
                  'Telegram',
                  'https://t.me/noctoapi',
                  'M16.3 2.6 1.9 8.1c-1 .4-1 1 .1 1.3l3.6 1.1 1.4 4.3c.2.5.1.7.6.7.4 0 .6-.2.8-.4l1.8-1.7 3.6 2.7c.7.4 1.1.2 1.3-.6l2.3-11c.3-1-.4-1.4-1.1-1.1zM6.3 10.2l7.7-4.8c.4-.2.7-.1.4.2l-6.3 5.7-.2 2.6-1.6-3.7z',
                ],
              ] as const
            ).map(([name, href, icon]) => (
              <a
                key={name}
                className='nocto-social'
                href={href}
                target='_blank'
                rel='noopener noreferrer'
                aria-label={name}
                title={name}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  display: 'grid',
                  placeItems: 'center',
                  color: 'rgba(255,255,255,0.52)',
                  border: '1px solid rgba(255,255,255,0.06)',
                  background: 'rgba(255,255,255,0.02)',
                }}
              >
                <svg
                  width='16'
                  height='16'
                  viewBox='0 0 18 18'
                  fill='currentColor'
                  aria-hidden='true'
                >
                  <path d={icon} />
                </svg>
              </a>
            ))}
          </div>
        </NoctoContainer>
      </footer>
    </div>
  )
}
