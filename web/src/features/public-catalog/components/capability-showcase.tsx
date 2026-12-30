import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { CopyButton } from '@/components/copy-button'
import type {
  PublicCapability,
  PublicShowcaseSample,
} from '@/features/capabilities/types'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'

import {
  capabilityDisplayPattern,
  publishedShowcaseSamples,
  showcaseCurl,
} from '../lib/showcase'
import '../showcase.css'

const COLLAPSE_KEY = 'nocto.showcase.collapsed'

type CapabilityShowcaseProps = {
  capability: PublicCapability
  apiBaseUrl: string
  previewLocale?: string
  samples?: PublicShowcaseSample[]
  pattern?: string
}

export function CapabilityShowcase(props: CapabilityShowcaseProps) {
  const { t } = useTranslation()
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

  if (!sample) return null

  const curl = showcaseCurl(props.apiBaseUrl, props.capability, sample)

  return (
    <section className='nocto-showcase' aria-labelledby='sc-title'>
      <div className='nocto-sc-head'>
        <h2 id='sc-title'>{t('Showcase')}</h2>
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
              {item.title}
            </button>
          ))}
        </div>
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
      {collapsed ? null : (
        <div className='nocto-sc-body'>
          <PatternBody
            pattern={pattern}
            sample={sample}
            curl={curl}
            onView={() => setRequestOpen(true)}
          />
          <div className='nocto-sc-source'>
            <p>{t('Only process media you own or are authorized to use.')}</p>
            <p>
              {t(
                'Watermarks in these samples were overlaid by us on licensed source media so the original can be compared.'
              )}
            </p>
          </div>
        </div>
      )}
      {requestOpen ? (
        <dialog open className='nocto-sc-dialog'>
          <pre>{curl}</pre>
          <p className='nocto-sc-note'>
            {t('Running this request is billed at the current price. Replace YOUR_API_KEY.')}
          </p>
          <button type='button' className='nocto-sc-btn' onClick={() => setRequestOpen(false)}>
            {t('Close')}
          </button>
        </dialog>
      ) : null}
    </section>
  )
}

function PatternBody(props: {
  pattern: 'P1' | 'P2' | 'P3' | 'P4' | 'P5'
  sample: PublicShowcaseSample
  curl: string
  onView: () => void
}) {
  if (props.pattern === 'P5') {
    return <ModerationShowcase sample={props.sample} curl={props.curl} onView={props.onView} />
  }
  if (props.pattern === 'P4') {
    return <AudioShowcase sample={props.sample} curl={props.curl} onView={props.onView} />
  }
  if (props.pattern === 'P2' || props.pattern === 'P3') {
    return (
      <GenericShowcase
        sample={props.sample}
        curl={props.curl}
        pattern={props.pattern}
        onView={props.onView}
      />
    )
  }
  return <CompareShowcase sample={props.sample} curl={props.curl} onView={props.onView} />
}

function CompareShowcase(props: {
  sample: PublicShowcaseSample
  curl: string
  onView: () => void
}) {
  const { t } = useTranslation()
  const before = props.sample.inputs[0]
  const after = props.sample.outputs[0]
  const [split, setSplit] = useState(50)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const beforeRef = useRef<HTMLVideoElement>(null)
  const afterRef = useRef<HTMLVideoElement>(null)
  const isVideo = before?.type === 'video' || after?.type === 'video'

  const sync = (next: number) => {
    if (beforeRef.current) beforeRef.current.currentTime = next
    if (afterRef.current) afterRef.current.currentTime = next
    setTime(next)
  }

  return (
    <div className='nocto-sc-grid'>
      <div
        className='nocto-sc-stage'
        tabIndex={0}
        onKeyDown={(event) => {
          if (!isVideo) return
          if (event.key === 'ArrowLeft') {
            event.preventDefault()
            sync(Math.max(0, time - 1 / 24))
          }
          if (event.key === 'ArrowRight') {
            event.preventDefault()
            sync(Math.min(duration || time + 1 / 24, time + 1 / 24))
          }
        }}
      >
        {before?.url && before.type === 'video' ? (
          <video ref={beforeRef} src={before.url} muted playsInline loop />
        ) : null}
        {before?.url && before.type !== 'video' ? <img src={before.url} alt='' /> : null}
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
          {after?.url && after.type !== 'video' ? <img src={after.url} alt='' /> : null}
        </div>
        <span className='nocto-sc-label left'>{t('Original')}</span>
        <span className='nocto-sc-label right'>{t('Result')}</span>
        <span className='nocto-sc-placeholder'>{t('PLACEHOLDER')}</span>
        <div
          className='nocto-sc-divider'
          role='slider'
          tabIndex={0}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(split)}
          aria-label={t('Drag to compare before and after')}
          style={{ left: `${split}%` }}
          onPointerDown={(event) => {
            const stage = event.currentTarget.parentElement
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
          }}
        >
          <span className='nocto-sc-handle'>↔</span>
        </div>
        {isVideo ? (
          <div className='nocto-sc-transport'>
            <button
              type='button'
              className='nocto-sc-mini'
              aria-label={playing ? t('Pause') : t('Play both')}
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
              aria-label={t('Previous frame')}
              onClick={() => sync(Math.max(0, time - 1 / 24))}
            >
              ‹
            </button>
            <input
              type='range'
              min={0}
              max={duration || 0}
              step={0.04}
              value={time}
              aria-label={t('Playback position')}
              onChange={(event) => sync(Number(event.target.value))}
            />
            <button
              type='button'
              className='nocto-sc-mini'
              aria-label={t('Next frame')}
              onClick={() => sync(time + 1 / 24)}
            >
              ›
            </button>
            <span className='nocto-sc-time'>
              {Math.floor(time / 60)}:{String(Math.floor(time % 60)).padStart(2, '0')} /{' '}
              {Math.floor(duration / 60)}:{String(Math.floor(duration % 60)).padStart(2, '0')}
            </span>
          </div>
        ) : null}
      </div>
      <ShowcaseDetails sample={props.sample} curl={props.curl} onView={props.onView} />
    </div>
  )
}

function AudioMedia(props: { media?: { url?: string; type?: string } }) {
  if (!props.media?.url) return null
  if (props.media.type === 'video') {
    return <video src={props.media.url} controls />
  }
  return (
    <audio
      src={props.media.url}
      controls
      style={{ position: 'absolute', left: 16, right: 16, bottom: 16, width: 'calc(100% - 32px)' }}
    />
  )
}

function ShowcaseDetails(props: {
  sample: PublicShowcaseSample
  curl: string
  onView: () => void
}) {
  const { t } = useTranslation()
  const params = props.sample.request_params || {}
  return (
    <div className='nocto-sc-details'>
      <p className='nocto-sc-caption'>{props.sample.caption}</p>
      <div className='nocto-sc-detail-title'>{t('Parameters used')}</div>
      <dl className='nocto-sc-params'>
        {Object.entries(params).map(([key, value]) => (
          <div className='nocto-sc-param' key={key}>
            <dt>{key}</dt>
            <dd>{typeof value === 'string' ? value : JSON.stringify(value)}</dd>
          </div>
        ))}
      </dl>
      <div className='nocto-sc-charge'>
        <span>{t('Example charge')}</span>
        <strong>{formatBillingCurrencyFromUSD(props.sample.charge_usd)}</strong>
        {props.sample.charge_formula ? (
          <span className='nocto-sc-formula'>{props.sample.charge_formula}</span>
        ) : null}
      </div>
      <div className='nocto-sc-actions'>
        <CopyButton value={props.curl} className='nocto-sc-btn nocto-sc-primary'>
          {t('Copy cURL')}
        </CopyButton>
        <button type='button' className='nocto-sc-btn' onClick={props.onView}>
          {t('View request')}
        </button>
      </div>
      <p className='nocto-sc-note'>
        {t('Running this request is billed at the current price. Replace YOUR_API_KEY.')}
      </p>
    </div>
  )
}

function ModerationShowcase(props: {
  sample: PublicShowcaseSample
  curl: string
  onView: () => void
}) {
  const { t } = useTranslation()
  const text = props.sample.inputs.find((item) => item.type === 'text')?.text
  const image = props.sample.inputs.find((item) => item.type === 'image')
  const json = useMemo(
    () => JSON.stringify(props.sample.response_snapshot ?? {}, null, 2).split('\n'),
    [props.sample.response_snapshot]
  )
  const highlights = props.sample.highlight_paths || []
  return (
    <div className='nocto-sc-mod'>
      <div className='nocto-sc-mod-content'>
        <div className='nocto-sc-mod-input'>
          <div>{t('Input')}</div>
          {text ? <p>{text}</p> : null}
          {image?.url ? <img src={image.url} alt='' style={{ width: '100%', borderRadius: 7 }} /> : null}
        </div>
        <div className='nocto-sc-mod-json'>
          <div className='nocto-sc-json-head'>
            <span>{t('Response · JSON')}</span>
          </div>
          <pre className='nocto-sc-json'>
            {json.map((line) => {
              const hit = highlights.some((path) => line.includes(path.split('.').pop() || path))
              return (
                <span key={line + String(hit)} className={hit ? 'hl' : 'line'}>
                  {line}
                </span>
              )
            })}
          </pre>
        </div>
      </div>
      <div className='nocto-sc-mod-foot'>
        <div>
          {Object.entries(props.sample.request_params || {}).map(([key, value]) => (
            <span className='nocto-sc-chip' key={key}>
              {key}: {typeof value === 'string' ? value : JSON.stringify(value)}
            </span>
          ))}
        </div>
        <div className='nocto-sc-charge'>
          <span>{t('Example charge')}</span>
          <strong>{formatBillingCurrencyFromUSD(props.sample.charge_usd)}</strong>
          <CopyButton value={props.curl} className='nocto-sc-btn nocto-sc-primary'>
            {t('Copy cURL')}
          </CopyButton>
          <button type='button' className='nocto-sc-btn' onClick={props.onView}>
            {t('View request')}
          </button>
        </div>
      </div>
      <p className='nocto-sc-caption'>{props.sample.caption}</p>
      <p className='nocto-sc-note'>
        {t('Running this request is billed at the current price. Replace YOUR_API_KEY.')}
      </p>
    </div>
  )
}

function AudioShowcase(props: {
  sample: PublicShowcaseSample
  curl: string
  onView: () => void
}) {
  const media = props.sample.inputs[0] || props.sample.outputs[0]
  const tracks = props.sample.subtitle_tracks || []
  const [lang, setLang] = useState(tracks[0]?.language || '')
  const track = tracks.find((item) => item.language === lang) || tracks[0]
  return (
    <div className='nocto-sc-grid'>
      <div className='nocto-sc-stage'>
        <AudioMedia media={media} />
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
        {track ? (
          <pre style={{ position: 'absolute', left: 12, right: 12, bottom: 48, margin: 0, whiteSpace: 'pre-wrap' }}>
            {track.text}
          </pre>
        ) : null}
      </div>
      <ShowcaseDetails sample={props.sample} curl={props.curl} onView={props.onView} />
    </div>
  )
}

function GenericShowcase(props: {
  sample: PublicShowcaseSample
  curl: string
  pattern: 'P2' | 'P3'
  onView: () => void
}) {
  const { t } = useTranslation()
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
            <p>{t('Clip timeline')}</p>
            {props.sample.outputs.map((item) => (
              <button key={item.role} type='button' className='nocto-sc-btn'>
                {item.role}
              </button>
            ))}
          </div>
        )}
      </div>
      <ShowcaseDetails sample={props.sample} curl={props.curl} onView={props.onView} />
    </div>
  )
}

export function DocsPriceRow(props: { capability: PublicCapability }) {
  const { t } = useTranslation()
  const price = publishedShowcaseSamples(props.capability)
  void price
  const summaryRows = props.capability
  const rows = (summaryRows.tiers || []).map((tier) => ({
    label: tier.label || tier.value,
    price: tier.price_usd,
  }))
  if (rows.length === 0 && props.capability.price_per_unit > 0) {
    return (
      <div className='nocto-docs-price-row'>
        <span>
          <b>{formatBillingCurrencyFromUSD(props.capability.price_per_unit)}</b>
          {' / '}
          {props.capability.billing_mode === 'per_second' ? t('second') : t('call')}
        </span>
      </div>
    )
  }
  return (
    <div className='nocto-docs-price-row'>
      {rows.map((row, index) => (
        <span key={row.label}>
          {row.label} <b>{formatBillingCurrencyFromUSD(row.price)}</b>
          {' / '}
          {props.capability.billing_mode === 'per_second' ? t('second') : t('call')}
          {index < rows.length - 1 ? ' · ' : ''}
        </span>
      ))}
    </div>
  )
}
