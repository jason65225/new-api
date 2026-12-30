import { Link } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { PublicCapability, PublicShowcaseSample } from '@/features/capabilities/types'
import { usePublicCapabilities } from '@/features/public-catalog/hooks/use-public-capabilities'
import { capabilityDisplayPattern, featuredPriceLine } from '@/features/public-catalog/lib/showcase'
import { api } from '@/lib/api'

import './featured-coverflow.css'

type FeaturedItem = {
  public_id: string
  name: string
  description: string
  category: string
  cover_url?: string
  icon_url?: string
  display_pattern: string
  endpoint_path: string
  http_method: string
  sample?: PublicShowcaseSample
}

export function FeaturedCoverflow() {
  const { t, i18n } = useTranslation()
  const capabilitiesQuery = usePublicCapabilities()
  const [items, setItems] = useState<FeaturedItem[]>([])
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const sectionRef = useRef<HTMLElement | null>(null)
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    let mounted = true
    void api
      .get('/api/home/featured', {
        params: { locale: i18n.resolvedLanguage || i18n.language },
      })
      .then((res) => {
        if (!mounted) return
        setItems((res.data?.data || []) as FeaturedItem[])
      })
      .catch(() => {
        if (mounted) setItems([])
      })
    return () => {
      mounted = false
    }
  }, [i18n.language, i18n.resolvedLanguage])

  useEffect(() => {
    if (reduced || paused || items.length < 2) return
    const id = window.setInterval(() => {
      setActive((current) => (current + 1) % items.length)
    }, 6000)
    return () => window.clearInterval(id)
  }, [items.length, paused, reduced])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') setActive((current) => (current + 1) % items.length)
      if (event.key === 'ArrowLeft') setActive((current) => (current - 1 + items.length) % items.length)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [items.length])

  const capabilities = capabilitiesQuery.data
  const byId = useMemo(() => {
    const map = new Map<string, PublicCapability>()
    for (const item of capabilities || []) map.set(item.public_id, item)
    return map
  }, [capabilities])

  if (items.length < 3) return null

  return (
    <section
      id='capabilities'
      className='b6-section'
      ref={sectionRef}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
    >
      <div style={{ textAlign: 'center', marginBottom: 28 }}>
        <h2 style={{ margin: 0, fontSize: 44, letterSpacing: '-0.035em', fontWeight: 700 }}>
          {t('Featured capabilities title')}
          <span style={{ color: '#FF6B1A' }}>{t('Featured capabilities accent')}</span>
        </h2>
        <div
          aria-hidden='true'
          style={{
            width: 88,
            height: 2,
            margin: '16px auto 14px',
            borderRadius: 99,
            background: 'linear-gradient(90deg, transparent, #FF6B1A, transparent)',
          }}
        />
        <p style={{ margin: 0, color: '#8E9AAB', fontSize: 15 }}>
          {t('Six flagship capabilities. See the result, then decide what to integrate.')}
        </p>
      </div>
      <div className='b6-layout'>
        <div
          className='b6-stage'
          onPointerDown={(event) => {
            const startX = event.clientX
            const up = (ev: PointerEvent) => {
              const dx = ev.clientX - startX
              if (dx > 40) setActive((current) => (current - 1 + items.length) % items.length)
              if (dx < -40) setActive((current) => (current + 1) % items.length)
              window.removeEventListener('pointerup', up)
            }
            window.addEventListener('pointerup', up)
          }}
        >
          {items.map((item, index) => {
            const offset = coverflowOffset(index, active, items.length)
            const capability = byId.get(item.public_id)
            return (
              <article
                key={item.public_id}
                className={`b6-card${index === active ? ' is-active' : ''}${offset > 0 ? ' b6-right' : ''}`}
                style={cardStyle(offset, reduced)}
              >
                <div className='b6-inner'>
                  <div className='b6-media'>
                    <FeaturedMedia item={item} active={index === active} capability={capability} />
                    <Link
                      to='/docs'
                      search={{ capability: item.public_id }}
                      className='b6-pill'
                      tabIndex={index === active ? 0 : -1}
                      aria-disabled={index !== active}
                      onClick={(event) => {
                        if (index !== active) event.preventDefault()
                      }}
                    >
                      {t('View API docs pill')}
                    </Link>
                  </div>
                  <div className='b6-panel'>
                    <div className='b6-titlerow'>
                      <h3>{item.name}</h3>
                      {index === active ? (
                        <span className='b6-counter'>
                          {index + 1} / {items.length}
                        </span>
                      ) : null}
                    </div>
                    <div className='b6-sub'>{item.description}</div>
                    <p className='b6-benefit'>{item.description}</p>
                    {capability ? (
                      <div className='b6-meta'>
                        <span>{featuredPriceLine(capability, t)}</span>
                      </div>
                    ) : null}
                  </div>
                </div>
                <button
                  type='button'
                  className='b6-side'
                  aria-label={item.name}
                  onClick={() => setActive(index)}
                />
              </article>
            )
          })}
        </div>
        <div className='b6-dots' role='tablist'>
          {items.map((item, index) => (
            <button
              key={item.public_id}
              type='button'
              className='b6-dot'
              aria-label={item.name}
              aria-current={index === active}
              onClick={() => setActive(index)}
            >
              <span>
                <i style={{ transform: index === active ? 'scaleX(1)' : 'scaleX(0)' }} />
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}

function FeaturedMedia(props: {
  item: FeaturedItem
  active: boolean
  capability?: PublicCapability
}) {
  const { t } = useTranslation()
  const sample = props.item.sample
  const pattern = capabilityDisplayPattern({
    public_id: props.item.public_id,
    display_pattern: props.item.display_pattern,
  } as PublicCapability)
  if (!props.active || !sample) {
    const src = props.item.cover_url || props.item.icon_url
    return src ? <img src={src} alt='' /> : null
  }
  if (pattern === 'P5') {
    const image = sample.inputs.find((entry) => entry.url)
    return (
      <>
        {image?.url ? <img src={image.url} alt='' /> : null}
        <div className='b6-demo-code' style={{ opacity: 1 }}>
          {JSON.stringify(sample.response_snapshot ?? {}, null, 0).slice(0, 80)}
        </div>
      </>
    )
  }
  if (pattern === 'P4') {
    return <HomeAudio sample={sample} />
  }
  return <HomeCompare sample={sample} capability={props.capability} t={t} />
}

function HomeCompare(props: {
  sample: PublicShowcaseSample
  capability?: PublicCapability
  t: (key: string) => string
}) {
  const before = props.sample.inputs[0]
  const after = props.sample.outputs[0]
  const [phase, setPhase] = useState<'queued' | 'processing' | 'done'>('queued')
  const [split, setSplit] = useState(0)
  useEffect(() => {
    const a = window.setTimeout(() => setPhase('processing'), 700)
    const b = window.setTimeout(() => {
      setPhase('done')
      setSplit(50)
    }, 1800)
    return () => {
      window.clearTimeout(a)
      window.clearTimeout(b)
    }
  }, [props.sample.id])
  const elapsed =
    props.sample.elapsed_ms && props.sample.elapsed_ms > 0
      ? ` · ${(props.sample.elapsed_ms / 1000).toFixed(1)}s`
      : ''
  const params = props.sample.request_params || {}
  return (
    <>
      <CoverMedia item={before} />
      <div className='b6-after' style={{ position: 'absolute', inset: 0, clipPath: `inset(0 0 0 ${split}%)` }}>
        <CoverMedia item={after} />
      </div>
      {split > 0 ? (
        <div
          role='slider'
          aria-label={props.t('Drag to compare before and after')}
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: `${split}%`,
            width: 2,
            background: '#fff',
            zIndex: 5,
          }}
        >
          <span
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              width: 27,
              height: 27,
              margin: '-13px 0 0 -13px',
              borderRadius: '50%',
              background: '#FF6B1A',
            }}
          />
        </div>
      ) : (
        <div className='b6-beam' style={{ left: `${phase === 'processing' ? 55 : 8}%` }} />
      )}
      <div className='b6-demo-code'>
        POST {props.capability?.endpoint_path || ''}
        <div>model: {String(params.model || props.capability?.public_id || '')}</div>
      </div>
      <div className='b6-demo-status'>
        {phase === 'done' ? `succeeded${elapsed}` : phase}
      </div>
    </>
  )
}

function HomeAudio(props: { sample: PublicShowcaseSample }) {
  const media = props.sample.inputs[0]
  const [playing, setPlaying] = useState(false)
  const audioRef = useRef<HTMLAudioElement>(null)
  return (
    <>
      {media?.url ? <audio ref={audioRef} src={media.url} /> : null}
      <button
        type='button'
        onClick={() => {
          const next = !playing
          setPlaying(next)
          if (next) void audioRef.current?.play()
          else audioRef.current?.pause()
        }}
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          transform: 'translate(-50%,-50%)',
          zIndex: 4,
        }}
      >
        {playing ? '❚❚' : '▶'}
      </button>
    </>
  )
}

function CoverMedia(props: { item?: { url?: string; type?: string } }) {
  if (!props.item?.url) return null
  if (props.item.type === 'video') {
    return <video src={props.item.url} muted loop autoPlay playsInline />
  }
  return <img src={props.item.url} alt='' />
}

function coverflowOffset(index: number, active: number, total: number): number {
  let delta = (index - active + total) % total
  if (delta > total / 2) delta -= total
  return delta
}

function cardStyle(offset: number, reduced: boolean): React.CSSProperties {
  const abs = Math.abs(offset)
  const shown = abs <= 2
  if (offset === 0) {
    return { transform: 'translate3d(0,0,0) rotateY(0deg) scale(1)', opacity: 1, zIndex: 10 }
  }
  const sign = Math.sign(offset)
  if (reduced) {
    return {
      transform: `translate3d(${sign * (abs === 1 ? 64 : 103)}%,0,0) scale(${abs === 1 ? 0.84 : 0.7})`,
      opacity: shown ? 0.7 : 0,
      filter: 'brightness(.6)',
      zIndex: 10 - abs,
      pointerEvents: shown ? 'auto' : 'none',
    }
  }
  let x = 120
  let z = -300
  let rotate = 24
  let scale = 0.62
  if (abs === 1) {
    x = 58
    z = -100
    rotate = 18
    scale = 0.86
  } else if (abs === 2) {
    x = 96
    z = -210
    rotate = 24
    scale = 0.72
  }
  let opacity = 0
  if (shown) opacity = abs === 1 ? 0.92 : 0.74
  return {
    transform: `translate3d(${sign * x}%,0,${z}px) rotateY(${sign * -rotate}deg) scale(${scale})`,
    opacity,
    filter: abs === 1 ? 'brightness(.80) saturate(.92)' : 'brightness(.62) saturate(.85)',
    zIndex: 10 - abs,
    pointerEvents: shown ? 'auto' : 'none',
  }
}
