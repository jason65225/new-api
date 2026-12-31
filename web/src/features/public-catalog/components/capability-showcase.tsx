import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { CopyButton } from '@/components/copy-button'
import { FeaturedCover } from '@/features/public-catalog/components/shared-capability-cover'
import { capabilityDisplayDescription } from '@/features/public-catalog/lib/catalog'
import {
  capabilityCodeSample,
  capabilityRequestExample,
} from '@/features/public-catalog/lib/code-samples'
import { resolveCapabilityDocSchema } from '@/features/public-catalog/lib/doc-fallback'
import { sanitizePublicText } from '@/features/public-catalog/lib/sanitize'
import { capabilityLocaleKey } from '@/features/public-catalog/lib/locale'
import type {
  PublicCapability,
  PublicShowcaseSample,
} from '@/features/capabilities/types'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'

import { capabilityPriceSummary } from '../lib/billing'
import {
  capabilityDisplayPattern,
  publishedShowcaseSamples,
  showcaseCurl,
} from '../lib/showcase'
import { showcaseParamRows } from '../lib/showcase-params'
import '../showcase.css'

function RequestToggleLabel(props: {
  open: boolean
  t: (key: string) => string
}) {
  return (
    <>
      <span>{props.t(props.open ? 'Hide request' : 'View request')}</span>
      <svg
        className='nocto-sc-request-chevron'
        width='14'
        height='14'
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
        strokeLinejoin='round'
        aria-hidden='true'
      >
        <path d='m6 9 6 6 6-6' />
      </svg>
    </>
  )
}

const COLLAPSE_KEY = 'nocto.showcase.collapsed'
const FPS = 16

type CapabilityShowcaseProps = {
  capability: PublicCapability
  apiBaseUrl: string
  previewLocale?: string
  samples?: PublicShowcaseSample[]
  pattern?: string
}

function previewLanguage(locale?: string): string | undefined {
  if (!locale) return undefined
  if (locale === 'zh-TW' || locale === 'zhTW') return 'zhTW'
  if (locale === 'zh' || locale === 'zh-CN') return 'zhCN'
  return locale
}

export function CapabilityShowcase(props: CapabilityShowcaseProps) {
  const { t: defaultT, i18n } = useTranslation()
  const t = props.previewLocale
    ? i18n.getFixedT(previewLanguage(props.previewLocale) || 'en')
    : defaultT
  const samples = props.samples || publishedShowcaseSamples(props.capability)
  const pattern = (props.pattern || capabilityDisplayPattern(props.capability)) as
    | 'P1'
    | 'P2'
    | 'P3'
    | 'P4'
    | 'P5'
  const [active, setActive] = useState(0)
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false
    return window.localStorage.getItem(COLLAPSE_KEY) === '1'
  })
  const [requestOpen, setRequestOpen] = useState(false)
  const sample = samples[Math.min(active, Math.max(samples.length - 1, 0))]

  const fallback = sample ? null : defaultShowcaseRequest(
    props.capability,
    props.apiBaseUrl,
    props.previewLocale || i18n.resolvedLanguage || i18n.language
  )
  const paramRows = showcaseParamRows(
    (sample?.request_params || fallback?.params) as
      | Record<string, unknown>
      | undefined
  )
  const curl = sample
    ? showcaseCurl(props.apiBaseUrl, props.capability, sample)
    : fallback?.curl || ''
  const sampleLocale = props.previewLocale || i18n.resolvedLanguage || i18n.language
  const localized = sample ? localizeSample(sample, sampleLocale) : null

  return (
    <section className='nocto-showcase' aria-labelledby='sc-title'>
      <div className='nocto-sc-head'>
        <h2 id='sc-title'>{t('Showcase')}</h2>
        {sample ? (
          <div className='nocto-sc-tabs' role='tablist'>
            {samples.map((item, index) => (
              <button
                key={item.id}
                type='button'
                className='nocto-sc-tab'
                role='tab'
                aria-selected={index === active}
                onClick={() => setActive(index)}
              >
                {localizeSample(item, sampleLocale).title}
              </button>
            ))}
          </div>
        ) : (
          <div className='nocto-sc-tabs' />
        )}
        <button
          type='button'
          className='nocto-sc-btn'
          aria-expanded={!collapsed}
          onClick={() => {
            const next = !collapsed
            setCollapsed(next)
            window.localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0')
          }}
        >
          {collapsed ? t('Expand') : t('Collapse')}
        </button>
      </div>
      {!collapsed && localized ? (
        <div className='nocto-sc-body'>
          <PatternBody
            pattern={pattern}
            sample={localized}
            curl={curl}
            t={t}
            onView={() => setRequestOpen((open) => !open)}
            requestOpen={requestOpen}
            paramRows={paramRows}
          />
          {pattern === 'P1' ? (
            <div className='nocto-sc-source'>
              <p>{t('Only process media you own or are authorized to use.')}</p>
              <p>
                {t(
                  'Placeholder: watermarks on the live sample footage will be overlaid by us.'
                )}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}
      {!collapsed && !localized && fallback ? (
        <div className='nocto-sc-body'>
          <div className='nocto-sc-grid'>
            <div className='min-w-0'>
              <div className='nocto-sc-stage nocto-sc-default-stage'>
                <FeaturedCover
                  key={JSON.stringify([props.capability.public_id, props.capability.cover_url, props.capability.cover_type, props.capability.icon_url])}
                  item={props.capability}
                  active
                  visible
                />
              </div>
              <div className='nocto-sc-source'>
                <p>{t('Only process media you own or are authorized to use.')}</p>
              </div>
            </div>
            <div className='nocto-sc-details'>
              <div className='nocto-sc-detail-title'>{t('Parameters used')}</div>
              <dl className='nocto-sc-params'>
                {paramRows.map((row) => (
                  <div className='nocto-sc-param' key={row.key}>
                    <dt>
                      <code>{row.key}</code>
                    </dt>
                    <dd title={row.title}>{row.value}</dd>
                  </div>
                ))}
              </dl>
              <div className='nocto-sc-actions nocto-sc-default-actions'>
                <CopyButton
                  value={curl}
                  className='nocto-sc-btn nocto-sc-primary'
                  copiedChildren={t('Copied')}
                >
                  {t('Copy cURL')}
                </CopyButton>
                <button
                  type='button'
                  className='nocto-sc-btn nocto-sc-request-toggle'
                  aria-expanded={requestOpen}
                  aria-controls='nocto-sc-req'
                  onClick={() => setRequestOpen((open) => !open)}
                >
                  <RequestToggleLabel open={requestOpen} t={t} />
                </button>
              </div>
              <p className='nocto-sc-note'>
                {t('Running this request is billed at the current price. Replace YOUR_API_KEY.')}
              </p>
            </div>
          </div>
        </div>
      ) : null}
      {requestOpen && !collapsed ? (
        <div className='nocto-sc-req' id='nocto-sc-req'>
          <div className='nocto-sc-req-head'>
            <span>{t('cURL request')}</span>
            <CopyButton
              value={curl}
              size='sm'
              className='nocto-sc-btn'
              copiedChildren={t('Copied')}
            >
              {t('Copy')}
            </CopyButton>
          </div>
          <pre>{curl}</pre>
        </div>
      ) : null}
    </section>
  )
}

const INTERNAL_PARAM = /^(sku|sku_.*|upstream.*|channel_id|channel|xj_.*)$/i

function publicDisplayParam(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(publicDisplayParam)
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([key]) => !INTERNAL_PARAM.test(key))
        .map(([key, item]) => [key, publicDisplayParam(item)])
    )
  }
  return value
}

function placeholderUrls(value: unknown, key = ''): unknown {
  if (Array.isArray(value)) return value.map((item) => placeholderUrls(item, key))
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([name, item]) => [
        name,
        placeholderUrls(item, name === 'url' || name === 'uri' ? key || name : name),
      ])
    )
  }
  if (typeof value !== 'string' || !/^https?:[/][/]/i.test(value)) return value
  const hasNonEnglish = [...value].some((char) => char.charCodeAt(0) > 127)
  if (!hasNonEnglish) return value
  let decoded = value
  try {
    decoded = decodeURI(value)
  } catch {
    // Keep the original value for detecting the media type.
  }
  const hint = [key, decoded].join(' ').toLowerCase()
  if (/image|img|[.](png|jpe?g|webp|gif)/.test(hint)) return 'https://example.com/your-image.png'
  if (/audio|[.](mp3|wav|m4a)/.test(hint)) return 'https://example.com/your-audio.mp3'
  if (/video|[.](mp4|webm|mov)/.test(hint)) return 'https://example.com/your-video.mp4'
  return 'https://example.com/your-file'
}

function defaultShowcaseRequest(
  capability: PublicCapability,
  apiBaseUrl: string,
  language?: string
) {
  const schema = resolveCapabilityDocSchema(capability)
  const original = capabilityRequestExample(schema, capability.public_id, capability, language)
  const normalized = placeholderUrls(original) as Record<string, unknown>
  const changed = JSON.stringify(original) !== JSON.stringify(normalized)
  const effectiveSchema = changed
    ? { ...schema, example_request: JSON.stringify(normalized) }
    : schema
  const params = publicDisplayParam(normalized) as Record<string, unknown>
  const filtered = JSON.stringify(params) !== JSON.stringify(normalized)
  const requestSchema = filtered
    ? { ...effectiveSchema, example_request: JSON.stringify(params) }
    : effectiveSchema
  const curl = capabilityCodeSample(
    'curl',
    requestSchema,
    capability.public_id,
    apiBaseUrl,
    capability,
    language
  )
  const description = sanitizePublicText(
    capabilityDisplayDescription(capability, language),
    language
  )
  return { params, curl, description }
}

function localizeSample(sample: PublicShowcaseSample, locale?: string): PublicShowcaseSample {
  if (!locale) return sample
  const key = capabilityLocaleKey(locale)
  const titles = sample.title_i18n || {}
  const captions = sample.caption_i18n || {}
  return {
    ...sample,
    title: titles[key] || titles[locale] || titles.en || sample.title,
    caption: captions[key] || captions[locale] || captions.en || sample.caption,
  }
}

function PatternBody(props: {
  pattern: 'P1' | 'P2' | 'P3' | 'P4' | 'P5'
  sample: PublicShowcaseSample
  curl: string
  t: (key: string) => string
  onView: () => void
  requestOpen?: boolean
  paramRows?: ReturnType<typeof showcaseParamRows>
}) {
  if (props.pattern === 'P5') {
    return <ModerationShowcase sample={props.sample} curl={props.curl} t={props.t} onView={props.onView} requestOpen={props.requestOpen} />
  }
  if (props.pattern === 'P4') {
    return <AudioShowcase sample={props.sample} curl={props.curl} t={props.t} onView={props.onView} requestOpen={props.requestOpen} />
  }
  if (props.pattern === 'P2' || props.pattern === 'P3') {
    return (
      <GenericShowcase
        sample={props.sample}
        curl={props.curl}
        pattern={props.pattern}
        t={props.t}
        onView={props.onView}
        requestOpen={props.requestOpen}
      />
    )
  }
  return <CompareShowcase sample={props.sample} curl={props.curl} t={props.t} onView={props.onView} requestOpen={props.requestOpen} />
}

function CompareShowcase(props: {
  sample: PublicShowcaseSample
  curl: string
  t: (key: string) => string
  onView: () => void
  requestOpen?: boolean
}) {
  const before = props.sample.inputs[0]
  const after = props.sample.outputs[0]
  const [split, setSplit] = useState(50)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [loupe, setLoupe] = useState<{ x: number; y: number; left: number; top: number } | null>(null)
  const loupePoint = useRef<{ x: number; y: number } | null>(null)
  const beforeRef = useRef<HTMLVideoElement>(null)
  const afterRef = useRef<HTMLVideoElement>(null)
  const beforeImg = useRef<HTMLImageElement>(null)
  const afterImg = useRef<HTMLImageElement>(null)
  const loupeBefore = useRef<HTMLCanvasElement>(null)
  const loupeAfter = useRef<HTMLCanvasElement>(null)
  const isVideo = before?.type === 'video' || after?.type === 'video'
  const totalFrames = Math.max(1, Math.round((duration || 0) * FPS))
  const frame = Math.min(totalFrames, Math.max(1, Math.round(time * FPS) + 1))

  const sync = (next: number) => {
    if (beforeRef.current) beforeRef.current.currentTime = next
    if (afterRef.current) afterRef.current.currentTime = next
    setTime(next)
  }

  useEffect(() => {
    if (!loupe) return
    const stage = loupeBefore.current?.closest('.nocto-sc-stage') as HTMLElement | null
    if (!stage) return
    const rect = stage.getBoundingClientRect()
    const nx = loupe.x / rect.width
    const ny = loupe.y / rect.height
    paintLoupe(loupeBefore.current, beforeRef.current || beforeImg.current, nx, ny)
    paintLoupe(loupeAfter.current, afterRef.current || afterImg.current, nx, ny)
  }, [loupe])

  return (
    <div className='nocto-sc-grid'>
      <div
        className='nocto-sc-stage'
        tabIndex={0}
        onKeyDown={(event) => {
          if (!isVideo) return
          if (event.key === 'ArrowLeft') {
            event.preventDefault()
            sync(Math.max(0, time - 1 / FPS))
          }
          if (event.key === 'ArrowRight') {
            event.preventDefault()
            sync(Math.min(duration || 0, time + 1 / FPS))
          }
        }}
        onPointerMove={(event) => {
          if (event.pointerType === 'touch') return
          if ((event.target as HTMLElement).closest('.nocto-sc-transport')) {
            setLoupe(null)
            return
          }
          const stage = event.currentTarget
          const rect = stage.getBoundingClientRect()
          const x = event.clientX - rect.left
          const y = event.clientY - rect.top
          loupePoint.current = { x, y }
          const pairW = 170
          const pairH = 92
          let left = x - pairW / 2
          left = Math.max(6, Math.min(rect.width - pairW - 6, left))
          let top = y - pairH - 24
          if (top < 6) {
            left = x + pairW + 24 <= rect.width - 6 ? x + 24 : x - pairW - 24
            left = Math.max(6, Math.min(rect.width - pairW - 6, left))
            top = y - pairH / 2
          }
          top = Math.max(6, Math.min(rect.height - pairH - 42, top))
          setLoupe({ x, y, left, top })
        }}
        onPointerLeave={() => setLoupe(null)}
      >
        {before?.url && before.type === 'video' ? (
          <video
            ref={beforeRef}
            src={before.url}
            muted
            playsInline
            loop
            onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
            onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)}
          />
        ) : null}
        {before?.url && before.type !== 'video' ? <img ref={beforeImg} src={before.url} alt='' /> : null}
        <div className='nocto-sc-after' style={{ clipPath: `inset(0 0 0 ${split}%)` }}>
          {after?.url && after.type === 'video' ? (
            <video
              ref={afterRef}
              src={after.url}
              muted
              playsInline
              loop
              onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)}
            />
          ) : null}
          {after?.url && after.type !== 'video' ? <img ref={afterImg} src={after.url} alt='' /> : null}
        </div>
        <span className='nocto-sc-label left'>{props.t('Original')}</span>
        <span className='nocto-sc-label right'>{props.t('Result')}</span>
        <span className='nocto-sc-placeholder'>{props.t('PLACEHOLDER')}</span>
        {loupe ? (
          <>
            <div className='nocto-loupe-pair' style={{ left: loupe.left, top: loupe.top }}>
              <div className='nocto-loupe'>
                <canvas ref={loupeBefore} width={180} height={180} />
                <span>{props.t('Original')}</span>
              </div>
              <div className='nocto-loupe'>
                <canvas ref={loupeAfter} width={180} height={180} />
                <span>{props.t('Result')}</span>
              </div>
            </div>
            <div className='nocto-loupe-target' style={{ left: loupe.x, top: loupe.y }} />
          </>
        ) : null}
        <div
          className='nocto-sc-divider'
          role='slider'
          tabIndex={0}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(split)}
          aria-label={props.t('Drag to compare before and after')}
          style={{ left: `${split}%` }}
          onPointerDown={(event) => {
            const stage = event.currentTarget.parentElement
            if (!stage) return
            stage.classList.add('is-dragging')
            const move = (ev: PointerEvent) => {
              const rect = stage.getBoundingClientRect()
              const next = ((ev.clientX - rect.left) / rect.width) * 100
              setSplit(Math.min(100, Math.max(0, next)))
            }
            const up = () => {
              stage.classList.remove('is-dragging')
              window.removeEventListener('pointermove', move)
              window.removeEventListener('pointerup', up)
            }
            window.addEventListener('pointermove', move)
            window.addEventListener('pointerup', up)
          }}
        >
          <span className='nocto-sc-handle'>↔</span>
        </div>
        {isVideo ? (
          <div className='nocto-sc-transport'>
            <button
              type='button'
              className='nocto-sc-mini'
              aria-label={playing ? props.t('Pause') : props.t('Play both')}
              onClick={() => {
                const next = !playing
                setPlaying(next)
                if (next) {
                  void beforeRef.current?.play()
                  void afterRef.current?.play()
                } else {
                  beforeRef.current?.pause()
                  afterRef.current?.pause()
                }
              }}
            >
              {playing ? '❚❚' : '▶'}
            </button>
            <button
              type='button'
              className='nocto-sc-mini'
              aria-label={props.t('Previous frame')}
              onClick={() => sync(Math.max(0, time - 1 / FPS))}
            >
              ‹
            </button>
            <input
              type='range'
              min={0}
              max={duration || 0}
              step={1 / FPS}
              value={time}
              aria-label={props.t('Playback position')}
              onChange={(event) => sync(Number(event.target.value))}
            />
            <button
              type='button'
              className='nocto-sc-mini'
              aria-label={props.t('Next frame')}
              onClick={() => sync(Math.min(duration || 0, time + 1 / FPS))}
            >
              ›
            </button>
            <span className='nocto-sc-time'>
              {frame} / {totalFrames}
            </span>
          </div>
        ) : null}
      </div>
      <ShowcaseDetails sample={props.sample} curl={props.curl} t={props.t} onView={props.onView} requestOpen={props.requestOpen} />
    </div>
  )
}

function paintLoupe(
  canvas: HTMLCanvasElement | null,
  source: HTMLVideoElement | HTMLImageElement | null,
  nx: number,
  ny: number
) {
  if (!canvas || !source) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const sw = 'videoWidth' in source ? source.videoWidth || source.clientWidth : source.naturalWidth
  const sh = 'videoHeight' in source ? source.videoHeight || source.clientHeight : source.naturalHeight
  if (!sw || !sh) return
  const size = Math.max(24, Math.min(sw, sh) * 0.18)
  const sx = Math.min(sw - size, Math.max(0, nx * sw - size / 2))
  const sy = Math.min(sh - size, Math.max(0, ny * sh - size / 2))
  ctx.drawImage(source, sx, sy, size, size, 0, 0, canvas.width, canvas.height)
}

function AudioMedia(props: {
  media?: { url?: string; type?: string }
  onTime: (time: number) => void
}) {
  if (!props.media?.url) return null
  if (props.media.type === 'video') {
    return (
      <video
        src={props.media.url}
        controls
        onTimeUpdate={(event) => props.onTime(event.currentTarget.currentTime)}
      />
    )
  }
  return (
    <audio
      src={props.media.url}
      controls
      onTimeUpdate={(event) => props.onTime(event.currentTarget.currentTime)}
      style={{ position: 'absolute', left: 16, right: 16, bottom: 16, width: 'calc(100% - 32px)' }}
    />
  )
}

function ShowcaseDetails(props: {
  sample: PublicShowcaseSample
  curl: string
  t: (key: string) => string
  onView: () => void
  requestOpen?: boolean
}) {
  const params = showcaseParamRows(props.sample.request_params)
  return (
    <div className='nocto-sc-details'>
      <p className='nocto-sc-caption'>{props.sample.caption}</p>
      <div className='nocto-sc-detail-title'>{props.t('Parameters used')}</div>
      <dl className='nocto-sc-params'>
        {params.map((row) => (
          <div className='nocto-sc-param' key={row.key}>
            <dt>
              <code>{row.key}</code>
            </dt>
            <dd title={row.title}>{row.value}</dd>
          </div>
        ))}
      </dl>
      <div className='nocto-sc-charge'>
        <span>{props.t('Example charge')}</span>
        <strong>{formatBillingCurrencyFromUSD(props.sample.charge_usd)}</strong>
        {props.sample.charge_formula ? (
          <span className='nocto-sc-formula'>{props.sample.charge_formula}</span>
        ) : null}
      </div>
      <div className='nocto-sc-actions'>
        <CopyButton
          value={props.curl}
          className='nocto-sc-btn nocto-sc-primary'
          copiedChildren={props.t('Copied')}
        >
          {props.t('Copy cURL')}
        </CopyButton>
        <button
          type='button'
          className='nocto-sc-btn nocto-sc-request-toggle'
          aria-expanded={Boolean(props.requestOpen)}
          aria-controls='nocto-sc-req'
          onClick={props.onView}
        >
          <RequestToggleLabel open={Boolean(props.requestOpen)} t={props.t} />
        </button>
      </div>
      <p className='nocto-sc-note'>
        {props.t('Running this request is billed at the current price. Replace YOUR_API_KEY.')}
      </p>
    </div>
  )
}

function ModerationShowcase(props: {
  sample: PublicShowcaseSample
  curl: string
  t: (key: string) => string
  onView: () => void
  requestOpen?: boolean
}) {
  const text = props.sample.inputs.find((item) => item.type === 'text')?.text
  const image = props.sample.inputs.find((item) => item.type === 'image')
  const json = useMemo(
    () => JSON.stringify(props.sample.response_snapshot ?? {}, null, 2).split('\n'),
    [props.sample.response_snapshot]
  )
  const highlights = props.sample.highlight_paths || []
  const flagged = Boolean(
    props.sample.response_snapshot &&
      typeof props.sample.response_snapshot === 'object' &&
      (props.sample.response_snapshot as { flagged?: boolean }).flagged
  )
  return (
    <div className='nocto-sc-mod'>
      <div className='nocto-sc-mod-content'>
        <div className='nocto-sc-mod-input'>
          <div>{props.t('Input')}</div>
          {text ? <p>{text}</p> : null}
          {image?.url ? <img src={image.url} alt='' style={{ width: '100%', borderRadius: 7 }} /> : null}
        </div>
        <div className='nocto-sc-mod-json'>
          <div className='nocto-sc-json-head'>
            <span>{props.t('Response · JSON')}</span>
            <span className={`nocto-sc-verdict${flagged ? '' : ' ok'}`}>
              {flagged ? props.t('Flagged') : props.t('Passed')}
            </span>
          </div>
          <pre className='nocto-sc-json'>
            {json.map((line, index) => {
              const hit = highlightLineIndexes(props.sample.response_snapshot, highlights).has(index)
              return (
                <span key={`${line}-${highlights.join('|')}-${hit ? '1' : '0'}`} className={hit ? 'hl' : 'line'}>
                  {line}
                </span>
              )
            })}
          </pre>
        </div>
      </div>
      <div className='nocto-sc-mod-foot'>
        <div>
          {showcaseParamRows(props.sample.request_params).map((row) => (
            <span className='nocto-sc-chip' key={row.key} title={row.title}>
              {row.key}: {row.value}
            </span>
          ))}
        </div>
        <div className='nocto-sc-charge'>
          <span>{props.t('Example charge')}</span>
          <strong>{formatBillingCurrencyFromUSD(props.sample.charge_usd)}</strong>
          {props.sample.charge_formula ? (
            <span className='nocto-sc-formula'>{props.sample.charge_formula}</span>
          ) : null}
          <CopyButton
            value={props.curl}
            className='nocto-sc-btn nocto-sc-primary'
            copiedChildren={props.t('Copied')}
          >
            {props.t('Copy cURL')}
          </CopyButton>
          <button
            type='button'
            className='nocto-sc-btn nocto-sc-request-toggle'
            aria-expanded={Boolean(props.requestOpen)}
            aria-controls='nocto-sc-req'
            onClick={props.onView}
          >
            <RequestToggleLabel open={Boolean(props.requestOpen)} t={props.t} />
          </button>
        </div>
      </div>
      <p className='nocto-sc-caption'>{props.sample.caption}</p>
      <p className='nocto-sc-note'>
        {props.t('Running this request is billed at the current price. Replace YOUR_API_KEY.')}
      </p>
    </div>
  )
}

function highlightLineIndexes(snapshot: unknown, paths: string[]): Set<number> {
  const lines = JSON.stringify(snapshot ?? {}, null, 2).split('\n')
  const hits = new Set<number>()
  for (const path of paths) {
    const parts = path.replace(/^\$\.?/, '').replaceAll('[', '.').replaceAll(']', '').split('.').filter(Boolean)
    let depth = 0
    const stack: string[] = []
    lines.forEach((line, index) => {
      const trimmed = line.trim()
      const keyMatch = trimmed.match(/^"([^"]+)":/)
      if (keyMatch) stack[depth] = keyMatch[1]
      const current = stack.slice(0, depth + (keyMatch ? 1 : 0))
      if (parts.length > 0 && parts.every((part, i) => current[i] === part || String(i) === part)) {
        if (current.length >= parts.length) hits.add(index)
      }
      const opens = (line.match(/[{[]/g) || []).length
      const closes = (line.match(/[}\]]/g) || []).length
      depth += opens - closes
      if (depth < 0) depth = 0
    })
  }
  return hits
}

function AudioShowcase(props: {
  sample: PublicShowcaseSample
  curl: string
  t: (key: string) => string
  onView: () => void
  requestOpen?: boolean
}) {
  const media = props.sample.inputs[0] || props.sample.outputs[0]
  const tracks = props.sample.subtitle_tracks || []
  const [lang, setLang] = useState(tracks[0]?.language || '')
  const [time, setTime] = useState(0)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const track = tracks.find((item) => item.language === lang) || tracks[0]
  const cueInfo = currentCueInfo(track?.text || '', time)
  const cue = cueInfo.text
  const speaker = track?.speaker || cueInfo.speaker
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = 'rgba(255,107,26,.8)'
    for (let i = 0; i < 64; i++) {
      const h = 10 + ((i * 13 + Math.floor(time * 8)) % 50)
      ctx.fillRect(6 + i * 7, (canvas.height - h) / 2, 3, h)
    }
  }, [time])
  return (
    <div className='nocto-sc-grid'>
      <div className='nocto-sc-stage'>
        <canvas ref={canvasRef} width={460} height={160} />
        <AudioMedia media={media} onTime={setTime} />
        {tracks.length > 1 ? (
          <div style={{ position: 'absolute', top: 10, right: 10, zIndex: 3 }}>
            {tracks.map((item) => (
              <button
                key={item.language}
                type='button'
                className='nocto-sc-tab'
                aria-selected={item.language === lang}
                onClick={() => setLang(item.language)}
              >
                {item.language}
              </button>
            ))}
          </div>
        ) : null}
        {cue ? (
          <div className='nocto-sc-cue'>
            {speaker ? <strong>{speaker}</strong> : null}
            <span>{speaker ? cue.slice(speaker.length + 1).trim() : cue}</span>
          </div>
        ) : null}
      </div>
      <ShowcaseDetails sample={props.sample} curl={props.curl} t={props.t} onView={props.onView} requestOpen={props.requestOpen} />
    </div>
  )
}

function GenericShowcase(props: {
  sample: PublicShowcaseSample
  curl: string
  pattern: 'P2' | 'P3'
  t: (key: string) => string
  onView: () => void
  requestOpen?: boolean
}) {
  return (
    <div className='nocto-sc-grid'>
      <div className='nocto-sc-stage'>
        {props.pattern === 'P2' ? (
          <>
            {props.sample.inputs.map((item) =>
              item.url ? <img key={item.role} src={item.url} alt='' /> : <p key={item.role}>{item.text}</p>
            )}
            {props.sample.outputs[0]?.url ? <img src={props.sample.outputs[0].url} alt='' /> : null}
          </>
        ) : (
          <div style={{ position: 'absolute', inset: 12, overflow: 'auto' }}>
            <p>{props.t('Clip timeline')}</p>
            {props.sample.outputs.map((item) => (
              <button key={item.role} type='button' className='nocto-sc-btn'>
                {item.role}
              </button>
            ))}
          </div>
        )}
      </div>
      <ShowcaseDetails sample={props.sample} curl={props.curl} t={props.t} onView={props.onView} requestOpen={props.requestOpen} />
    </div>
  )
}

function currentCueInfo(text: string, time: number): { text: string; speaker: string } {
  const blocks = text.split(/\n\s*\n/)
  for (const block of blocks) {
    const lines = block.split('\n')
    const stamp = lines.find((line) => line.includes('-->'))
    if (!stamp) continue
    const [startRaw, endRaw] = stamp.split('-->')
    const start = subtitleSeconds(startRaw)
    const end = subtitleSeconds((endRaw || '').trim().split(' ')[0] || '')
    if (time >= start && time <= end) {
      const raw = lines.filter((line) => line !== stamp && !/^\d+$/.test(line.trim())).join(' ')
      const voice = raw.match(/^<v(?:\.[^ >]+)?\s+([^>]+)>/)
      return { text: raw.replaceAll(/<\/?v[^>]*>/g, '').trim(), speaker: voice?.[1]?.trim() || '' }
    }
  }
  return { text: '', speaker: '' }
}

function subtitleSeconds(raw: string): number {
  const parts = raw.trim().replace(',', '.').split(':')
  if (parts.length === 3) return Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2])
  if (parts.length === 2) return Number(parts[0]) * 60 + Number(parts[1])
  return 0
}

export function DocsPriceRow(props: { capability: PublicCapability }) {
  const { t } = useTranslation()
  const price = capabilityPriceSummary(props.capability)
  const rows = price.skuLines.map((tier) => ({
    label: tier.label || tier.value,
    price: tier.priceLabel,
  }))
  if (rows.length === 0 && price.status === 'priced') {
    return (
      <div className='nocto-docs-price-row'>
        <span>
          <b>{price.priceLabel}</b>
          {' / '}
          {t(price.unitKey)}
        </span>
      </div>
    )
  }
  return (
    <div className='nocto-docs-price-row'>
      {rows.map((row, index) => (
        <span key={row.label}>
          {row.label} <b>{row.price}</b>
          {' / '}
          {t(price.unitKey)}
          {index < rows.length - 1 ? ' · ' : ''}
        </span>
      ))}
    </div>
  )
}

export function CapabilityPricingBlock(props: { capability: PublicCapability }) {
  const { t } = useTranslation()
  const price = capabilityPriceSummary(props.capability)
  const multiSku = price.skuLines.length > 1
  return (
    <section className='nocto-docs-pricing'>
      <h3>{multiSku ? t('Pricing tiers') : t('Billing notes')}</h3>
      {price.status === 'free' ? <p>{t('Capability free')}</p> : null}
      {price.status === 'tbd' ? <p>{t('Price TBD')}</p> : null}
      {multiSku ? (
        <p>
          {t('Tier is selected by the {{key}} parameter.', {
            key: price.skuMatchKey || 'resolution',
          })}
        </p>
      ) : null}
      <p>
        {t(
          'Amounts are in USD; see usage logs for the actual charge.'
        )}
      </p>
      <p>
        {props.capability.is_async
          ? t(
              'Nocto holds an estimated charge when you submit, settles it when the task completes, and refunds failed tasks in full.'
            )
          : t('A synchronous call is charged when it succeeds. Check usage logs for the amount.')}
      </p>
    </section>
  )
}
