import { Link } from '@tanstack/react-router'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { useTranslation } from 'react-i18next'

import { Spinner } from '@/components/ui/spinner'
import type { PublicCapability, PublicShowcaseSample } from '@/features/capabilities/types'
import { NoctoContainer } from '@/features/home/nocto/nocto-container'
import { CategoryGlyph } from '@/features/public-catalog/components/category-glyph'
import { usePublicCapabilities } from '@/features/public-catalog/hooks/use-public-capabilities'
import { CATEGORY_LABEL_KEYS } from '@/features/public-catalog/lib/catalog'
import { isVideoMediaUrl } from '@/features/public-catalog/lib/sanitize'
import { capabilityDisplayPattern, featuredMetaRest, featuredPriceLine } from '@/features/public-catalog/lib/showcase'
import { api } from '@/lib/api'

import './featured-coverflow.css'

type FeaturedItem = {
  public_id: string
  name: string
  description: string
  category: string
  cover_url?: string
  cover_type?: string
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
  const [offscreen, setOffscreen] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [stageSize, setStageSize] = useState({ width: 1200, card: 436 })
  const [progressKey, setProgressKey] = useState(0)
  const sectionRef = useRef<HTMLElement | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const mobile =
    typeof window !== 'undefined' && window.matchMedia('(max-width:699px)').matches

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
    const node = sectionRef.current
    if (!node || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => setOffscreen(!entries[0]?.isIntersecting),
      { threshold: 0.15 }
    )
    io.observe(node)
    const onVis = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [items.length])

  useEffect(() => {
    const measure = () => {
      const stage = stageRef.current
      const card = stage?.querySelector('.b6-card') as HTMLElement | null
      setStageSize({
        width: stage?.clientWidth || 1200,
        card: card?.offsetWidth || 436,
      })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [items.length])

  const autoplayPaused = reduced || paused || offscreen || hidden || items.length < 2

  useEffect(() => {
    if (autoplayPaused) return
    const id = window.setInterval(() => {
      setActive((current) => (current + 1) % items.length)
      setProgressKey((value) => value + 1)
    }, 6000)
    return () => window.clearInterval(id)
  }, [autoplayPaused, items.length])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (items.length === 0 || offscreen) return
      const target = event.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (!sectionRef.current?.contains(document.activeElement) && document.activeElement !== document.body) {
        return
      }
      if (event.key === 'ArrowRight') {
        setActive((current) => (current + 1) % items.length)
        setProgressKey((value) => value + 1)
      }
      if (event.key === 'ArrowLeft') {
        setActive((current) => (current - 1 + items.length) % items.length)
        setProgressKey((value) => value + 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [items.length, offscreen])

  const capabilities = capabilitiesQuery.data
  const byId = useMemo(() => {
    const map = new Map<string, PublicCapability>()
    for (const item of capabilities || []) map.set(item.public_id, item)
    return map
  }, [capabilities])

  if (items.length < 3) return null

  const go = (index: number) => {
    setActive(index)
    setProgressKey((value) => value + 1)
  }

  return (
    <section
      id='capabilities'
      className='b6-section'
      ref={sectionRef}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <NoctoContainer>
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
            ref={stageRef}
            onPointerDown={(event) => {
              const startX = event.clientX
              const up = (ev: PointerEvent) => {
                const dx = ev.clientX - startX
                if (items.length > 0 && dx > 40) go((active - 1 + items.length) % items.length)
                if (items.length > 0 && dx < -40) go((active + 1) % items.length)
                window.removeEventListener('pointerup', up)
              }
              window.addEventListener('pointerup', up)
            }}
          >
            {items.map((item, index) => {
              const offset = coverflowOffset(index, active, items.length)
              const capability = byId.get(item.public_id)
              const price = capability ? featuredPriceLine(capability, t) : ''
              const rest = capability ? featuredMetaRest(capability, t) : ''
              return (
                <article
                  key={item.public_id}
                  className={`b6-card${index === active ? ' is-active' : ''}${offset > 0 ? ' b6-right' : ''}`}
                  style={cardStyle(offset, reduced, mobile, stageSize.width, stageSize.card)}
                >
                  <div className='b6-inner'>
                    <BleedCanvas item={item} />
                    <div className='b6-media'>
                      <FeaturedMedia item={item} active={index === active} capability={capability} visible={!offscreen && !hidden} />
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
                        ⤢ {t('View API docs pill')}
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
                          <span>
                            <svg viewBox='0 0 24 24' aria-hidden='true'>
                              <path d='M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z' />
                              <circle cx='12' cy='11' r='2.2' />
                            </svg>
                            {price}
                          </span>
                          {rest ? <span className='b6-meta-2'>{rest}</span> : null}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <button
                    type='button'
                    className='b6-side'
                    aria-label={item.name}
                    onClick={() => go(index)}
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
                onClick={() => go(index)}
              >
                <span>
                  <i
                    key={index === active ? progressKey : 'idle'}
                    className={index === active && !autoplayPaused ? 'is-running' : ''}
                    style={{
                      transform:
                        index === active && (autoplayPaused || reduced) ? 'scaleX(1)' : undefined,
                    }}
                  />
                </span>
              </button>
            ))}
          </div>
        </div>
      </NoctoContainer>
    </section>
  )
}

function useFeaturedMediaQuery(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    [query]
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false
  )
}

function seekFeaturedFirstFrame(video: HTMLVideoElement) {
  try {
    const target =
      Number.isFinite(video.duration) && video.duration > 0
        ? Math.min(0.1, video.duration / 2)
        : 0.1
    if (video.currentTime !== target) video.currentTime = target
  } catch {
    // Some browsers reject seeking before metadata is available.
  }
}

function BleedCanvas(props: { item: FeaturedItem }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sample = props.item.sample
  let sampleMedia = sample?.inputs[0]?.url ? sample.inputs[0] : undefined
  if (sample?.outputs[0]?.url) sampleMedia = sample.outputs[0]
  const src =
    sampleMedia?.url ||
    props.item.cover_url ||
    props.item.icon_url
  let video = false
  if (src) {
    if (sampleMedia) video = isVideoMediaUrl(src, sampleMedia.type)
    else if (props.item.cover_url) video = isVideoMediaUrl(src, props.item.cover_type)
  }
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !src) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (video) {
      const element = document.createElement('video')
      element.muted = true
      element.playsInline = true
      element.preload = 'metadata'
      const draw = () => {
        if (element.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return
        try {
          ctx.drawImage(element, 0, 0, canvas.width, canvas.height)
        } catch {
          // The background is decorative.
        }
      }
      element.addEventListener('loadedmetadata', () => seekFeaturedFirstFrame(element))
      element.addEventListener('seeked', draw)
      element.addEventListener('loadeddata', draw)
      element.src = src
      return () => {
        element.removeAttribute('src')
        element.load()
      }
    }
    const image = new Image()
    image.crossOrigin = 'anonymous'
    const drawImage = () => ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    image.addEventListener('load', drawImage)
    image.src = src
    return () => image.removeEventListener('load', drawImage)
  }, [src, video])
  return (
    <div className='b6-bleed' aria-hidden='true'>
      <canvas ref={canvasRef} width={320} height={200} />
    </div>
  )
}

function FeaturedPlaceholder(props: { item: FeaturedItem }) {
  const { t } = useTranslation()
  const icon = props.item.icon_url?.trim() || ''
  const [brokenIcon, setBrokenIcon] = useState('')
  const category = props.item.category || 'other'
  const label = Object.hasOwn(CATEGORY_LABEL_KEYS, category)
    ? CATEGORY_LABEL_KEYS[category]
    : CATEGORY_LABEL_KEYS.other
  return (
    <div className='b6-cover-placeholder' aria-hidden='true'>
      {icon && brokenIcon !== icon ? (
        <img
          className='b6-cover-placeholder-icon'
          src={icon}
          alt=''
          draggable={false}
          onError={() => setBrokenIcon(icon)}
        />
      ) : (
        <CategoryGlyph category={category} />
      )}
      <span>{t(label)}</span>
    </div>
  )
}

function FeaturedVideoCover(props: {
  item: FeaturedItem
  src: string
  active: boolean
  visible: boolean
}) {
  const { t } = useTranslation()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [ready, setReady] = useState(false)
  const [broken, setBroken] = useState(false)
  const mobile = useFeaturedMediaQuery('(max-width: 699px)')
  const reduced = useFeaturedMediaQuery('(prefers-reduced-motion: reduce)')
  const shouldPlay = props.active && props.visible && !mobile && !reduced && !broken

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.muted = true
    if (!shouldPlay) {
      video.pause()
      if (video.readyState >= HTMLMediaElement.HAVE_METADATA) {
        seekFeaturedFirstFrame(video)
      }
      return
    }
    const playing = video.play()
    if (playing) {
      playing.catch(() => {
        // Autoplay may be blocked or interrupted; the first frame remains visible.
      })
    }
    return () => {
      video.pause()
    }
  }, [shouldPlay])

  if (broken) return <FeaturedPlaceholder item={props.item} />

  return (
    <>
      <video
        className='b6-cover-video-marker'
        ref={videoRef}
        src={props.src}
        muted
        loop
        playsInline
        autoPlay={shouldPlay}
        preload='metadata'
        aria-hidden='true'
        onLoadedMetadata={(event) => {
          const video = event.currentTarget
          if (!shouldPlay) seekFeaturedFirstFrame(video)
        }}
        onLoadedData={() => setReady(true)}
        onSeeked={() => setReady(true)}
        onPlaying={() => setReady(true)}
        onError={() => setBroken(true)}
      />
      {!ready && (
        <span className='nocto-cap-cover-loading'>
          <Spinner className='size-6' aria-label={t('Loading')} />
        </span>
      )}
    </>
  )
}

function FeaturedCover(props: {
  item: FeaturedItem
  active: boolean
  visible: boolean
  capability?: PublicCapability
}) {
  const src = props.item.cover_url?.trim() || ''
  const [broken, setBroken] = useState(false)
  const coverType = props.item.cover_type || props.capability?.cover_type

  if (!src || broken) return <FeaturedPlaceholder item={props.item} />
  if (isVideoMediaUrl(src, coverType)) {
    return (
      <FeaturedVideoCover
        item={props.item}
        src={src}
        active={props.active}
        visible={props.visible}
      />
    )
  }
  return (
    <img
      src={src}
      alt=''
      draggable={false}
      onError={() => setBroken(true)}
    />
  )
}

function FeaturedMedia(props: {
  item: FeaturedItem
  active: boolean
  visible: boolean
  capability?: PublicCapability
}) {
  const { t } = useTranslation()
  const sample = props.item.sample
  const pattern = capabilityDisplayPattern({
    public_id: props.item.public_id,
    display_pattern: props.item.display_pattern,
  } as PublicCapability)
  if (!props.active || !sample) {
    return (
      <FeaturedCover
        key={JSON.stringify([props.item.cover_url, props.item.cover_type, props.item.icon_url])}
        item={props.item}
        active={props.active}
        visible={props.visible}
        capability={props.capability}
      />
    )
  }
  if (pattern === 'P5') {
    return <HomeAnalysis sample={sample} />
  }
  if (pattern === 'P4') {
    return <HomeAudio sample={sample} />
  }
  return <HomeCompare key={sample.id} sample={sample} capability={props.capability} t={t} />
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
  const [settled, setSettled] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const settle = window.setTimeout(() => setSettled(true), 750)
    const a = window.setTimeout(() => setPhase('processing'), 900)
    const b = window.setTimeout(() => {
      setPhase('done')
      setSplit(50)
    }, 2000)
    return () => {
      window.clearTimeout(settle)
      window.clearTimeout(a)
      window.clearTimeout(b)
    }
  }, [props.sample.id])
  const elapsed =
    props.sample.elapsed_ms && props.sample.elapsed_ms > 0
      ? ` · ${(props.sample.elapsed_ms / 1000).toFixed(1)}s`
      : ''
  const params = props.sample.request_params || {}
  const extra = Object.entries(params)
    .filter(([key]) => key !== 'model')
    .slice(0, 3)
  return (
    <div ref={stageRef} style={{ position: 'absolute', inset: 0 }}>
      <CoverMedia item={before} />
      <div className='b6-after' style={{ position: 'absolute', inset: 0, clipPath: `inset(0 0 0 ${split}%)` }}>
        <CoverMedia item={after} />
      </div>
      {split > 0 ? (
        <div
          role='slider'
          aria-label={props.t('Drag to compare before and after')}
          onPointerDown={(event) => {
            const stage = stageRef.current
            if (!stage) return
            const move = (ev: PointerEvent) => {
              const rect = stage.getBoundingClientRect()
              const next = ((ev.clientX - rect.left) / rect.width) * 100
              setSplit(Math.min(100, Math.max(0, next)))
            }
            const up = () => {
              window.removeEventListener('pointermove', move)
              window.removeEventListener('pointerup', up)
            }
            window.addEventListener('pointermove', move)
            window.addEventListener('pointerup', up)
            event.preventDefault()
          }}
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: `${split}%`,
            width: 18,
            marginLeft: -9,
            zIndex: 5,
            cursor: 'ew-resize',
          }}
        >
          <span
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: 8,
              width: 2,
              background: '#fff',
            }}
          />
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
      <div className={`b6-demo-code${settled ? ' is-in' : ''}`}>
        POST {props.capability?.endpoint_path || ''}
        <div>model: {String(params.model || props.capability?.public_id || '')}</div>
        {extra.map(([key, value]) => (
          <div key={key}>
            {key}: {typeof value === 'string' ? value : JSON.stringify(value)}
          </div>
        ))}
      </div>
      <div className={`b6-demo-status${settled ? ' is-in' : ''}`}>
        {phase === 'done' ? `succeeded${elapsed}` : phase}
      </div>
    </div>
  )
}

function HomeAnalysis(props: { sample: PublicShowcaseSample }) {
  const image = props.sample.inputs.find((entry) => entry.url)
  const snapshot = props.sample.response_snapshot
  const boxes = detectionBoxes(snapshot)
  const excerptLines = JSON.stringify(snapshot ?? {}, null, 2).split('\n').slice(0, 10)
  return (
    <>
      {image?.url ? <img src={image.url} alt='' /> : null}
      {boxes.map((box) => (
        <span
          key={`${box.x}-${box.y}-${box.w}-${box.h}`}
          className='b6-box'
          style={{ left: `${box.x}%`, top: `${box.y}%`, width: `${box.w}%`, height: `${box.h}%` }}
        />
      ))}
      <pre className='b6-demo-code is-in'>
        {excerptLines.map((line) => (
          <span key={line || 'blank-json-line'} className={lineHighlightsModeration(line, snapshot) ? 'b6-hl' : undefined}>
            {line}
            {'\n'}
          </span>
        ))}
      </pre>
    </>
  )
}

function HomeAudio(props: { sample: PublicShowcaseSample }) {
  const media = props.sample.inputs[0]
  const tracks = props.sample.subtitle_tracks || []
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const audioRef = useRef<HTMLAudioElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = 'rgba(255,107,26,.85)'
    for (let i = 0; i < 48; i++) {
      const h = 12 + ((i * 17) % 46)
      ctx.fillRect(8 + i * 8, (canvas.height - h) / 2, 4, h)
    }
  }, [])
  const original = tracks[0]
  const translated = tracks.find((track) => track.language !== original?.language) || tracks[1]
  const cue = currentCue(original?.text || '', time)
  const translatedCue = translated ? currentCue(translated.text || '', time) : ''
  return (
    <>
      {media?.url ? (
        <audio
          ref={audioRef}
          src={media.url}
          onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        />
      ) : null}
      <canvas ref={canvasRef} width={400} height={120} />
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
      {cue || translatedCue ? (
        <div className='b6-caption'>
          {cue ? <div>{cue}</div> : null}
          {translatedCue ? <div>{translatedCue}</div> : null}
        </div>
      ) : null}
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

function cardStyle(
  offset: number,
  reduced: boolean,
  mobile: boolean,
  stageWidth: number,
  cardWidth: number
): React.CSSProperties {
  const abs = Math.abs(offset)
  const shown = abs <= (mobile ? 1 : 2)
  if (offset === 0) {
    return { transform: 'translate3d(0,0,0) rotateY(0deg) scale(1)', opacity: 1, zIndex: 10 }
  }
  const sign = Math.sign(offset)
  if (mobile) {
    return {
      transform: `translate3d(${sign * (abs === 1 ? 60 : 96)}%,0,${-120 * abs}px) rotateY(${sign * -16}deg) scale(${abs === 1 ? 0.84 : 0.7})`,
      opacity: shown ? 0.7 : 0,
      filter: 'brightness(.6)',
      zIndex: 10 - abs,
      pointerEvents: shown ? 'auto' : 'none',
    }
  }
  const transform = desktopTransform(offset, reduced, stageWidth, cardWidth)
  let opacity = 0
  if (shown) opacity = abs === 1 ? 0.92 : 0.74
  return {
    transform,
    opacity,
    filter: cardFilter(reduced, abs),
    zIndex: 10 - abs,
    pointerEvents: shown ? 'auto' : 'none',
  }
}

function desktopTransform(offset: number, flat: boolean, stageWidth: number, cardWidth: number): string {
  const abs = Math.abs(offset)
  const sign = Math.sign(offset)
  const width = cardWidth || 436
  const stage = stageWidth || width * 3
  const z = coverflowDepth(flat, abs)
  const rotate = coverflowRotate(flat, abs)
  const scale = coverflowScale(abs)
  const theta = (sign * -rotate * Math.PI) / 180
  const perspective = 1600
  const edges = [-width / 2, width / 2].map((local) => {
    const lx = local * scale
    return { x: lx * Math.cos(theta), z: z - lx * Math.sin(theta) }
  })
  const edge = sign > 0 ? edges[1] : edges[0]
  const factor = 1 / (1 - edge.z / perspective)
  const available = Math.max(width * 0.7, stage / 2 - width / 2)
  const target = width / 2 + available * coverflowSpread(abs)
  const tx = (sign * target) / factor - edge.x
  if (flat) return `translate3d(${tx}px,0,0) scale(${scale})`
  return `translate3d(${tx}px,0,${z}px) rotateY(${sign * -rotate}deg) scale(${scale})`
}

function cardFilter(reduced: boolean, abs: number): string {
  if (reduced && abs > 0) return 'brightness(.6)'
  if (abs === 1) return 'brightness(.80) saturate(.92)'
  return 'brightness(.62) saturate(.85)'
}

function coverflowDepth(flat: boolean, abs: number): number {
  if (flat) return 0
  if (abs === 1) return -100
  if (abs === 2) return -210
  return -300
}

function coverflowRotate(flat: boolean, abs: number): number {
  if (flat) return 0
  if (abs === 1) return 18
  if (abs === 2) return 24
  return 28
}

function coverflowScale(abs: number): number {
  if (abs === 1) return 0.86
  if (abs === 2) return 0.72
  return 0.62
}

function coverflowSpread(abs: number): number {
  if (abs === 1) return 0.49
  if (abs === 2) return 1
  return 1.12
}

function detectionBoxes(snapshot: unknown): Array<{ x: number; y: number; w: number; h: number }> {
  if (!snapshot || typeof snapshot !== 'object') return []
  const record = snapshot as { boxes?: unknown; detections?: unknown; image_results?: unknown }
  const raw = record.boxes || record.detections
  if (Array.isArray(raw)) {
    return raw
      .map((item) => {
        const row = item as Record<string, number>
        return {
          x: Number(row.x ?? row.left ?? 0),
          y: Number(row.y ?? row.top ?? 0),
          w: Number(row.w ?? row.width ?? 0),
          h: Number(row.h ?? row.height ?? 0),
        }
      })
      .filter((box) => box.w > 0 && box.h > 0)
  }
  if (!Array.isArray(record.image_results)) return []
  return record.image_results
    .map((item, index) => {
      const row = item as { flagged?: boolean }
      if (!row?.flagged) return null
      return { x: 8, y: 10 + index * 18, w: 84, h: 16 }
    })
    .filter((box): box is { x: number; y: number; w: number; h: number } => Boolean(box))
}

function lineHighlightsModeration(line: string, snapshot: unknown): boolean {
  if (!snapshot || typeof snapshot !== 'object') return false
  const record = snapshot as { flagged?: boolean; results?: Array<{ flagged?: boolean }> }
  if (line.includes('"flagged"') && (record.flagged || record.results?.some((item) => item.flagged))) {
    return true
  }
  return line.includes('"image_results"')
}

function currentCue(text: string, time: number): string {
  const blocks = text.split(/\n\s*\n/)
  for (const block of blocks) {
    const lines = block.split('\n')
    const stamp = lines.find((line) => line.includes('-->'))
    if (!stamp) continue
    const [startRaw, endRaw] = stamp.split('-->')
    const start = subtitleSeconds(startRaw)
    const end = subtitleSeconds((endRaw || '').trim().split(' ')[0] || '')
    if (time >= start && time <= end) {
      return lines.filter((line) => line !== stamp && !/^\d+$/.test(line.trim())).join(' ')
    }
  }
  return ''
}

function subtitleSeconds(raw: string): number {
  const parts = raw.trim().replace(',', '.').split(':')
  if (parts.length === 3) {
    return Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2])
  }
  if (parts.length === 2) return Number(parts[0]) * 60 + Number(parts[1])
  return 0
}
