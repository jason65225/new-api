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
  const tablet = viewport <= 1024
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
  const code = codeSample(codeLang, endpoint)

  return (
    <div
      className='nocto-public'
      style={{
        minHeight: '100vh',
        background: '#0B0D0F',
        color: '#F5F7FA',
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
          animation: 'noctoDrift 18s ease-in-out infinite',
          backgroundImage: [
            'radial-gradient(ellipse 60% 16% at 80% 14%, rgba(255,107,26,0.08), transparent 72%)',
            'radial-gradient(ellipse 52% 14% at 14% 34%, rgba(72,110,170,0.06), transparent 74%)',
          ].join(', '),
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
        style={{
          position: 'relative',
          marginTop: -68,
          paddingTop: 68,
          minHeight: narrow ? 860 : 'clamp(624px, 70vh, 646px)',
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          overflow: 'hidden',
        }}
      >
        <ParticleStage
          slide={slide}
          iconWhite={ICON_WHITE}
          iconOrange={ICON_ORANGE}
          heroRef={heroSectionRef}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 1,
            pointerEvents: 'none',
            backgroundImage: narrow
              ? [
                  'linear-gradient(180deg, rgba(11,13,15,0.82) 0%, rgba(11,13,15,0.55) 42%, rgba(11,13,15,0.18) 68%, transparent 86%)',
                ].join(', ')
              : [
                  'radial-gradient(ellipse 44% 50% at 70% 52%, rgba(255,107,26,0.10) 0%, rgba(255,107,26,0.025) 48%, transparent 72%)',
                  'linear-gradient(90deg, rgba(11,13,15,0.78) 0%, rgba(11,13,15,0.52) 34%, rgba(11,13,15,0.14) 55%, transparent 74%)',
                ].join(', '),
          }}
        />
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            width: '100%',
            maxWidth: 1240,
            margin: '0 auto',
            padding: narrow ? '84px 48px 220px' : '96px 84px 64px',
          }}
        >
          <div
            style={{
              width: tablet ? '100%' : '50%',
              maxWidth: tablet ? '100%' : 620,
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
                  color: '#FFB27A',
                  fontSize: 12.5,
                  marginBottom: 24,
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 99,
                    background: '#FF6B1A',
                  }}
                />
                {active.eyebrow}
              </div>
              <h1
                style={{
                  margin: 0,
                  fontSize: narrow ? 34 : 'clamp(42px, 4.1vw, 60px)',
                  lineHeight: 1.12,
                  letterSpacing: '-0.03em',
                  fontWeight: 620,
                  color: '#FFFFFF',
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
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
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
                    color: '#F2F5F8',
                    border: '1px solid rgba(255,255,255,0.16)',
                    fontSize: 14.5,
                  }}
                >
                  {copy.ui.heroSecondary}
                </Link>
              </div>
            </div>
          </div>
        </div>
        <button
          type='button'
          className='nocto-float'
          aria-label={copy.controls.prev}
          onClick={() => go(-1)}
          style={{
            position: 'absolute',
            left: narrow ? 8 : 24,
            top: '53%',
            transform: 'translateY(-50%)',
            zIndex: 4,
            width: 40,
            height: 40,
            borderRadius: '50%',
            border: '1px solid rgba(255,255,255,0.14)',
            background: 'rgba(14,17,22,0.55)',
            color: '#F2F5F8',
            cursor: 'pointer',
          }}
        >
          ‹
        </button>
        <button
          type='button'
          className='nocto-float'
          aria-label={copy.controls.next}
          onClick={() => go(1)}
          style={{
            position: 'absolute',
            right: narrow ? 8 : 24,
            top: '53%',
            transform: 'translateY(-50%)',
            zIndex: 4,
            width: 40,
            height: 40,
            borderRadius: '50%',
            border: '1px solid rgba(255,255,255,0.14)',
            background: 'rgba(14,17,22,0.55)',
            color: '#F2F5F8',
            cursor: 'pointer',
          }}
        >
          ›
        </button>
        <div
          className='nocto-hero-dots'
          style={{
            position: 'absolute',
            left: '50%',
            bottom: 24,
            transform: 'translateX(-50%)',
            zIndex: 4,
            display: 'flex',
            gap: 7,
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
                background: i === slide ? '#FF6B1A' : 'rgba(255,255,255,0.24)',
              }}
            />
          ))}
        </div>
        <div
          className='nocto-hero-readout'
          style={{
            position: 'absolute',
            right: narrow ? 14 : 28,
            bottom: 20,
            zIndex: 4,
          }}
        >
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
              color: '#E6EBF1',
              cursor: 'pointer',
            }}
          >
            {autoPlay ? '❚❚' : '▶'}
          </button>
        </div>
      </section>

      <section
        style={{
          position: 'relative',
          padding: narrow ? '44px 20px 56px' : '48px 28px 80px',
          zIndex: 1,
        }}
      >
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>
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
                margin: '16px 0',
                fontSize: narrow ? 30 : 44,
                lineHeight: 1.18,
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
                  overflow: 'hidden',
                  borderRadius: 20,
                  border: '1px solid rgba(255,255,255,0.08)',
                  background:
                    'linear-gradient(180deg, rgba(22,27,35,0.66), rgba(12,14,18,0.46))',
                }}
              >
                <div
                  className='nocto-b2-media'
                  style={{ position: 'relative', width: '100%', height: 112 }}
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
                    }}
                  />
                  <span
                    style={{
                      position: 'absolute',
                      top: 10,
                      right: 12,
                      color: '#FF9C66',
                      padding: '4px 10px',
                      borderRadius: 999,
                      background: 'rgba(11, 13, 15, 0.68)',
                      border: '1px solid rgba(255, 107, 26, 0.30)',
                    }}
                  >
                    0{i + 1}
                  </span>
                </div>
                <div style={{ padding: '20px 24px 26px' }}>
                  <h3 style={{ margin: 0, fontSize: 18.5 }}>{row.title}</h3>
                  <p
                    style={{
                      margin: '10px 0 0',
                      color: '#9AA6B5',
                      fontSize: 14,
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
              style={{ display: 'flex' }}
            >
              {page.metrics.map((metric) => (
                <div
                  key={metric[1]}
                  style={{
                    minWidth: 170,
                    padding: '18px 34px',
                    textAlign: 'center',
                  }}
                >
                  <div
                    style={{ fontSize: 24, fontWeight: 700, color: '#FFD7B8' }}
                  >
                    {metric[0]}
                  </div>
                  <div style={{ fontSize: 12.5, color: '#8E9AAB' }}>
                    {metric[1]}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section
        id='capabilities'
        style={{
          position: 'relative',
          zIndex: 1,
          padding: narrow ? '72px 20px' : '104px 28px 96px',
          borderTop: '1px solid rgba(255, 255, 255, 0.065)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.065)',
        }}
      >
        <div
          aria-hidden='true'
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(19, 24, 31, 0.90)',
          }}
        />
        <div
          aria-hidden='true'
          style={{
            position: 'absolute',
            left: '-8%',
            top: '-10%',
            width: 500,
            height: 770,
          }}
        >
          <WingSolid fill='rgba(255,255,255,0.14)' />
        </div>
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            maxWidth: 1200,
            margin: '0 auto',
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: 40 }}>
            <h2
              style={{ margin: 0, fontSize: narrow ? 30 : 44, fontWeight: 700 }}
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
                }}
              >
                {page.b3Accent}
              </span>
            </h2>
            <p style={{ margin: '14px 0 0', color: '#8E9AAB' }}>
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
                  <Hairline radius={18} tone={revealed ? 'warm' : 'subtle'}>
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
                            color: '#FFD7B8',
                          }}
                        >
                          {card.id.toUpperCase()}
                        </span>
                      ) : null}
                      {narrow ? null : (
                        <div
                          style={{
                            position: 'absolute',
                            left: 0,
                            right: 0,
                            bottom: 0,
                            zIndex: 8,
                            padding: '12px 14px',
                            opacity: revealed ? 1 : 0,
                            pointerEvents: revealed ? 'auto' : 'none',
                          }}
                        >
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
                          {revealed ? (
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                gap: 8,
                                marginTop: 8,
                              }}
                            >
                              <span style={{ color: '#FFD2B0', fontSize: 12 }}>
                                {summary}
                              </span>
                              <Link
                                to='/capabilities'
                                search={{ category: card.id }}
                                style={{ color: '#FFE6D4', fontSize: 12.5 }}
                              >
                                {families.cta}
                              </Link>
                            </div>
                          ) : null}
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
                          <span style={{ color: '#FFD2B0', fontSize: 12 }}>
                            {summary}
                          </span>
                          <Link
                            to='/capabilities'
                            search={{ category: card.id }}
                            style={{ color: '#FFE6D4', fontSize: 12.5 }}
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
            <Link
              to='/capabilities'
              style={{
                textDecoration: 'none',
                borderRadius: 999,
                padding: '11px 22px',
                background: '#101318',
                color: '#F4E6DC',
              }}
            >
              {page.browseAll}
            </Link>
          </div>
        </div>
      </section>

      <section
        id='api-playground'
        style={{
          position: 'relative',
          zIndex: 1,
          padding: narrow ? '64px 20px' : '100px 28px 60px',
        }}
      >
        <div style={{ maxWidth: 980, margin: '0 auto' }}>
          <div style={{ textAlign: 'center' }}>
            <div
              style={{ color: '#FF9A55', letterSpacing: '0.2em', fontSize: 12 }}
            >
              {page.b4Eyebrow}
            </div>
            <h2 style={{ margin: '14px 0', fontSize: narrow ? 30 : 44 }}>
              {page.b4Title}
            </h2>
            <p style={{ color: '#9AA6B5' }}>{page.b4Intro}</p>
          </div>
          <Hairline radius={20} tone='warm'>
            <div style={{ background: 'rgba(10,12,16,0.55)' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '12px 16px',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <span
                  style={{
                    fontFamily: 'ui-monospace, monospace',
                    color: '#FFD2B0',
                  }}
                >
                  POST https://run.noctoapi.com/v1/
                  {endpointPath(endpoint)}
                </span>
                <button
                  type='button'
                  onClick={() => {
                    void navigator.clipboard?.writeText(code)
                    setCopied(true)
                    window.setTimeout(() => setCopied(false), 1600)
                  }}
                >
                  {copied ? copy.ui.copied : copy.ui.copy}
                </button>
              </div>
              <div
                style={{
                  display: 'flex',
                  gap: 6,
                  flexWrap: 'wrap',
                  padding: '10px 16px 0',
                }}
              >
                {CODE_LANGS.map((item) => (
                  <button
                    key={item.id}
                    type='button'
                    onClick={() => setCodeLang(item.id)}
                    style={{
                      border: 'none',
                      borderRadius: 999,
                      padding: '8px 14px',
                      background:
                        codeLang === item.id
                          ? '#FF6B1A'
                          : 'rgba(255,255,255,0.04)',
                      color: codeLang === item.id ? '#1A0C04' : '#C5CED8',
                    }}
                  >
                    {item.label}
                  </button>
                ))}
                {(['video', 'moderation', 'llm'] as EndpointId[]).map((id) => (
                  <button
                    key={id}
                    type='button'
                    onClick={() => setEndpoint(id)}
                    style={{
                      border: 'none',
                      borderRadius: 999,
                      padding: '8px 14px',
                      background:
                        endpoint === id ? '#FF6B1A' : 'rgba(255,255,255,0.04)',
                      color: endpoint === id ? '#1A0C04' : '#C5CED8',
                    }}
                  >
                    {copy.endpointLabel(id)}
                  </button>
                ))}
              </div>
              <pre
                style={{
                  margin: 0,
                  overflowX: 'auto',
                  padding: 16,
                  color: '#E7EDF5',
                  fontSize: 13,
                }}
              >
                {code.split('\n').map((line) => (
                  <div key={line}>{highlightLine(line)}</div>
                ))}
              </pre>
            </div>
          </Hairline>
        </div>
      </section>

      <section
        style={{
          position: 'relative',
          zIndex: 1,
          padding: narrow ? '48px 20px' : '76px 28px',
        }}
      >
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>
          <div style={{ textAlign: 'center' }}>
            <div
              style={{ color: '#FF9A55', letterSpacing: '0.2em', fontSize: 12 }}
            >
              {page.b5Eyebrow}
            </div>
            <h2 style={{ fontSize: narrow ? 30 : 44 }}>{page.b5Title}</h2>
            <p style={{ color: '#9AA6B5' }}>{page.b5Intro}</p>
            <Link to='/docs' style={{ color: '#FFB27A' }}>
              {page.b5Link}
            </Link>
          </div>
          <div className='nocto-home-foundation' style={{ marginTop: 48 }}>
            {page.steps.map((step, i) => (
              <div
                key={step.title}
                className='nocto-row'
                style={{
                  padding: 24,
                  borderRadius: 20,
                  border: '1px solid rgba(255,255,255,0.08)',
                }}
              >
                <div style={{ color: '#FF8A45', fontWeight: 700 }}>
                  0{i + 1}
                </div>
                <h3>{step.title}</h3>
                <p style={{ color: '#9AA6B5' }}>{step.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        style={{
          position: 'relative',
          zIndex: 1,
          padding: narrow ? '48px 20px 56px' : '72px 28px 88px',
        }}
      >
        <Hairline radius={24} tone='bright'>
          <div
            style={{
              padding: narrow ? '40px 22px' : '60px 48px',
              textAlign: 'center',
            }}
          >
            <h2 style={{ margin: 0, fontSize: narrow ? 30 : 42 }}>
              {page.ctaTitle}
            </h2>
            <p style={{ color: '#A7B1BE' }}>{page.ctaDesc}</p>
            <div
              style={{
                marginTop: 30,
                display: 'flex',
                justifyContent: 'center',
                gap: 12,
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
                }}
              >
                {page.ctaPrimary}
              </Link>
              <Link to='/docs' style={{ color: '#F4E6DC' }}>
                {page.ctaSecondary}
              </Link>
            </div>
          </div>
        </Hairline>
      </section>

      <footer
        style={{
          position: 'relative',
          zIndex: 1,
          background: 'rgba(255,255,255,0.025)',
          borderTop: '1px solid rgba(255,255,255,0.06)',
          padding: narrow ? '44px 20px 24px' : '60px 28px 28px',
        }}
      >
        <div
          className='nocto-home-footer-grid'
          style={{ maxWidth: 1200, margin: '0 auto' }}
        >
          <div>
            <NoctoBrandLockup height={30} />
            <p style={{ color: '#8E9AAB', fontSize: 13.5, maxWidth: 300 }}>
              {page.footDesc}
            </p>
            <div style={{ color: '#6E7A8A', fontSize: 12 }}>
              {page.footMeta}
            </div>
          </div>
          {page.footCols.map((col) => (
            <div key={col.title}>
              <div style={{ fontWeight: 650, marginBottom: 14 }}>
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
                        style={{ color: '#8E9AAB', textDecoration: 'none' }}
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
        <div
          style={{
            maxWidth: 1200,
            margin: '40px auto 0',
            display: 'flex',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            color: '#6E7A8A',
          }}
        >
          <span>{page.rights}</span>
          <div style={{ display: 'flex', gap: 8 }}>
            {(
              [
                ['X', 'https://x.com/noctoapi'],
                ['GitHub', 'https://github.com/noctoapi'],
                ['Discord', 'https://discord.gg/noctoapi'],
                ['Telegram', 'https://t.me/noctoapi'],
              ] as const
            ).map(([name, href]) => (
              <a
                key={name}
                className='nocto-social'
                href={href}
                target='_blank'
                rel='noopener noreferrer'
                aria-label={name}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  display: 'grid',
                  placeItems: 'center',
                  color: 'rgba(255,255,255,0.52)',
                  border: '1px solid rgba(255,255,255,0.06)',
                }}
              >
                {name[0]}
              </a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  )
}
