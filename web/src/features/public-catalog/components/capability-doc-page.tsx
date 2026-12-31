import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { PublicCapability } from '@/features/capabilities/types'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'

import { capabilityPriceSummary } from '../lib/billing'
import {
  capabilityDisplayDescription,
  capabilityDisplayName,
  categoryLabelKey,
} from '../lib/catalog'
import { resolveCapabilityDocSchema } from '../lib/doc-fallback'
import { billingTemplateLines, capabilityIsAsync } from '../lib/docs-billing'
import {
  docsLayoutText,
  groupCompareRows,
  LIMIT_PRESET_KEYS,
  memberTierPrice,
  parseDocsLayout,
  publishedGroupMembers,
  unionTierValues,
} from '../lib/docs-layout'
import { videoDownloadCurl, videoPollCurl } from '../lib/public-examples'
import { sanitizePublicText } from '../lib/sanitize'
import { CapabilityShowcase } from './capability-showcase'
import { DocsCodePanel } from './docs-code-panel'
import { useResultRetentionHours, renderInlineCode } from './docs-notes'
import { capabilityLocaleKey } from '../lib/locale'
import { DocsParameterTable } from './docs-parameter-table'

type CapabilityDocPageProps = {
  capability: PublicCapability
  capabilities: PublicCapability[]
  language: string
  apiBaseUrl: string
  onSelect: (id: string) => void
}

export function CapabilityDocPage(props: CapabilityDocPageProps) {
  const { t } = useTranslation()
  const schema = resolveCapabilityDocSchema(props.capability)
  const layout = parseDocsLayout(props.capability.docs_layout)
  const asyncMode = capabilityIsAsync(props.capability, schema)
  const group = (layout.variant_group || '').trim()
  const members = group ? publishedGroupMembers(props.capabilities, group) : []
  const showGroup = members.length >= 2
  const hours = useResultRetentionHours()
  const [asyncOpen, setAsyncOpen] = useState(false)
  const faq = layout.faq || []
  const limits = layout.limits || []

  return (
    <article className='nocto-docs-article nocto-cap-doc'>
        <p className='nocto-cap-crumb'>
          <button type='button' className='nocto-docs-inline-link' onClick={() => props.onSelect('quick-start')}>
            {t('API Docs')}
          </button>
          {' / '}
          {t(categoryLabelKey(props.capability.category))}
          {' / '}
          {capabilityDisplayName(props.capability, props.language)}
        </p>
        <h1>{capabilityDisplayName(props.capability, props.language)}</h1>
        <p className='nocto-cap-desc'>
          {capabilityDisplayDescription(props.capability, props.language)}
        </p>
        <div className='nocto-cap-endpoint'>
          <span className='nocto-cap-method'>{schema.method}</span>
          <code>{schema.endpoint}</code>
          {asyncMode ? (
            <span className='nocto-cap-async'>{t('Asynchronous')}</span>
          ) : null}
        </div>

        <section className='nocto-cap-block' id='showcase'>
          <CapabilityShowcase
            capability={props.capability}
            apiBaseUrl={props.apiBaseUrl}
          />
        </section>

        {showGroup ? (
          <section className='nocto-cap-block' id='choose'>
            <h2 className='nocto-cap-sec'>{t('How to choose')}</h2>
            <VariantCompare
              members={members}
              currentId={props.capability.public_id}
              language={props.language}
              onSelect={props.onSelect}
            />
          </section>
        ) : null}

        <section className='nocto-cap-block' id='billing'>
          <h2 className='nocto-cap-sec'>{t('Billing and limits')}</h2>
          <div className={`nocto-bill-card${limits.length === 0 ? ' is-single' : ''}`}>
            {!showGroup ? (
              <SinglePriceRow capability={props.capability} />
            ) : null}
            <div className='nocto-bill-col'>
              <p className='nocto-bill-sub'>{t('Billing')}</p>
              <ul className='nocto-bill-list'>
                {billingTemplateLines(props.capability, schema, t).map((line) => (
                  <li key={line}>{renderInlineCode(line)}</li>
                ))}
              </ul>
            </div>
            {limits.length > 0 ? (
              <div className='nocto-bill-col'>
                <p className='nocto-bill-sub'>{t('Limits')}</p>
                <dl
                  className={
                    ['zh-TW', 'zh-CN'].includes(
                      capabilityLocaleKey(props.language)
                    )
                      ? 'nocto-bill-limits'
                      : 'nocto-bill-limits is-flexible'
                  }
                >
                  {limits.map((item) => {
                    const label = item.preset
                      ? t(LIMIT_PRESET_KEYS[item.preset] || item.preset)
                      : docsLayoutText(item.label_i18n, props.language)
                    let value = docsLayoutText(item.value_i18n, props.language)
                    if (item.preset === 'retention') {
                      value = value.replaceAll('{hours}', String(hours))
                    }
                    return (
                      <div key={item.preset || docsLayoutText(item.label_i18n, 'en') || label}>
                        <dt>{label}</dt>
                        <dd>{renderInlineCode(sanitizePublicText(value, props.language))}</dd>
                      </div>
                    )
                  })}
                </dl>
              </div>
            ) : null}
          </div>
        </section>

        {asyncMode ? (
          <section className='nocto-cap-block' id='async'>
            <h2 className='nocto-cap-sec'>{t('Async task')}</h2>
            <div className='nocto-async-card'>
              <ol className='nocto-async-steps'>
                <li>
                  <span className='nocto-async-n'>1</span>
                  <div>
                    <strong>{t('Submit the task')}</strong>
                    {renderInlineCode(
                      t('Call `POST {{endpoint}}` and save the returned `id`.', {
                        endpoint: schema.endpoint,
                      })
                    )}
                  </div>
                </li>
                <li>
                  <span className='nocto-async-n'>2</span>
                  <div>
                    <strong>{t('Check progress')}</strong>
                    {renderInlineCode(
                      t(
                        'Call `GET {{endpoint}}/{id}` every 5-10 seconds until `status` is `completed` or `failed`.',
                        { endpoint: schema.endpoint }
                      )
                    )}
                  </div>
                </li>
                <li>
                  <span className='nocto-async-n'>3</span>
                  <div>
                    <strong>{t('Download the result')}</strong>
                    {renderInlineCode(
                      t(
                        'Call `GET {{endpoint}}/{id}/content` with `Authorization: Bearer YOUR_API_KEY`, otherwise the API returns 401.',
                        { endpoint: schema.endpoint }
                      )
                    )}
                  </div>
                </li>
              </ol>
              <div className='nocto-async-foot'>
                <button
                  type='button'
                  className='nocto-async-more'
                  aria-expanded={asyncOpen}
                  aria-controls='async-full'
                  onClick={() => setAsyncOpen((open) => !open)}
                >
                  {t('Full example')} <span aria-hidden='true'>→</span>
                </button>
              </div>
              {asyncOpen ? (
                <div className='nocto-async-full' id='async-full'>
                  <div>
                    <p>{t('Check progress')}</p>
                    <pre>{videoPollCurl(props.apiBaseUrl)}</pre>
                  </div>
                  <div>
                    <p>{t('Download the result')}</p>
                    <pre>{videoDownloadCurl(props.apiBaseUrl)}</pre>
                  </div>
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        <section className='nocto-cap-block' id='params-sec'>
          <h2 className='nocto-cap-sec'>{t('Request parameters')}</h2>
          <DocsParameterTable parameters={schema.parameters} variant='capability' />
        </section>

        <section className='nocto-cap-block' id='code'>
          <h2 className='nocto-cap-sec'>{t('Sample code')}</h2>
          <DocsCodePanel
            schema={schema}
            publicId={props.capability.public_id}
            baseUrl={props.apiBaseUrl}
            capability={props.capability}
            variant='capability'
          />
        </section>

        {schema.response_fields.length > 0 ? (
          <section className='nocto-cap-block' id='response'>
            <h2 className='nocto-cap-sec'>{t('Response fields')}</h2>
            <DocsParameterTable
              responseFields={schema.response_fields}
              variant='capability'
            />
          </section>
        ) : null}

        {faq.length > 0 ? (
          <section className='nocto-cap-block' id='faq'>
            <h2 className='nocto-cap-sec'>{t('Common questions')}</h2>
            <div className='nocto-faq'>
              {faq.map((item) => (
                <details key={docsLayoutText(item.q_i18n, 'en')}>
                  <summary>
                    <span>
                      {renderInlineCode(
                        sanitizePublicText(
                          docsLayoutText(item.q_i18n, props.language),
                          props.language
                        )
                      )}
                    </span>
                    <svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' aria-hidden='true'>
                      <path d='m6 9 6 6 6-6' strokeLinecap='round' strokeLinejoin='round' />
                    </svg>
                  </summary>
                  <div className='nocto-faq-ans'>
                    {renderInlineCode(
                      sanitizePublicText(
                        docsLayoutText(item.a_i18n, props.language),
                        props.language
                      )
                    )}
                  </div>
                </details>
              ))}
            </div>
          </section>
        ) : null}
    </article>
  )
}

function SinglePriceRow(props: { capability: PublicCapability }) {
  const { t } = useTranslation()
  const price = capabilityPriceSummary(props.capability)
  if (price.status === 'free') {
    return (
      <div className='nocto-single-prices'>
        <span className='nocto-bill-sub'>{t('Price')}</span>
        <span>{t('Capability free')}</span>
      </div>
    )
  }
  if (price.status === 'tbd') {
    return (
      <div className='nocto-single-prices'>
        <span className='nocto-bill-sub'>{t('Price')}</span>
        <span>{t('Price TBD')}</span>
      </div>
    )
  }
  const unit = t(price.unitKey)
  return (
    <div className='nocto-single-prices'>
      <span className='nocto-bill-sub'>{t('Price')}</span>
      <div className='nocto-single-prices-line'>
        {price.skuLines.length > 0
          ? price.skuLines.map((sku, index) => (
              <span key={sku.value}>
                {sku.value} <b>{sku.priceLabel}</b> / {unit}
                {index < price.skuLines.length - 1 ? (
                  <span className='nocto-price-dot'> · </span>
                ) : null}
              </span>
            ))
          : (
            <span>
              <b>{price.priceLabel}</b> / {unit}
            </span>
          )}
      </div>
    </div>
  )
}

function VariantCompare(props: {
  members: PublicCapability[]
  currentId: string
  language: string
  onSelect: (id: string) => void
}) {
  const { t } = useTranslation()
  const rows = groupCompareRows(props.members)
  const tiers = unionTierValues(props.members)
  const rowCount = 1 + rows.length + tiers.length
  return (
    <div
      className='nocto-choose'
      style={{
        gridTemplateColumns: `repeat(${props.members.length}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rowCount}, auto)`,
        ['--choose-rows' as string]: String(rowCount),
      }}
    >
      {props.members.map((member) => {
        const layout = parseDocsLayout(member.docs_layout)
        const current = member.public_id === props.currentId
        const title =
          docsLayoutText(layout.variant_label_i18n, props.language) ||
          capabilityDisplayName(member, props.language)
        const unit = t(capabilityPriceSummary(member).unitKey)
        const body = (
          <>
            <h3>
              {current ? (
                <>
                  {title} <span className='nocto-cur-tag'>{t('Current page')}</span>
                </>
              ) : (
                <>
                  {title} <span aria-hidden='true'>→</span>
                </>
              )}
            </h3>
            <dl className='nocto-choice-kv'>
              {rows.map((row) => (
                <div key={row.key}>
                  <dt>{docsLayoutText(row.label_i18n, props.language)}</dt>
                  <dd>
                    {docsLayoutText(layout.compare_cells?.[row.key], props.language) || '—'}
                  </dd>
                </div>
              ))}
              {tiers.map((tier, index) => {
                const amount = memberTierPrice(member, tier)
                const unsupported = amount == null
                return (
                  <div
                    key={tier}
                    className={`tier${index === 0 ? ' tier-first' : ''}${unsupported ? ' tier-none' : ''}`}
                  >
                    <dt>{tier}</dt>
                    <dd>
                      {unsupported ? (
                        <span className='na'>{t('Not supported')}</span>
                      ) : (
                        <>
                          <b>{formatBillingCurrencyFromUSD(amount)}</b> / {unit}
                        </>
                      )}
                    </dd>
                  </div>
                )
              })}
            </dl>
          </>
        )
        if (current) {
          return (
            <div key={member.public_id} className='nocto-choice current'>
              {body}
            </div>
          )
        }
        return (
          <button
            key={member.public_id}
            type='button'
            className='nocto-choice'
            onClick={() => props.onSelect(member.public_id)}
          >
            {body}
          </button>
        )
      })}
    </div>
  )
}

export function CapabilityToc(props: { blocks: Array<{ id: string; label: string }> }) {
  const { t } = useTranslation()
  const [active, setActive] = useState(props.blocks[0]?.id || '')
  useEffect(() => {
    const update = () => {
      const y = window.scrollY + 110
      let current = props.blocks[0]?.id || ''
      for (const block of props.blocks) {
        const el = document.getElementById(block.id)
        if (el && el.getBoundingClientRect().top + window.scrollY <= y) current = block.id
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        current = props.blocks.at(-1)?.id || current
      }
      setActive(current)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [props.blocks])
  return (
    <aside className='nocto-cap-toc' aria-label={t('On this page')}>
      <p>{t('On this page')}</p>
      {props.blocks.map((block) => (
        <a
          key={block.id}
          href={`#${block.id}`}
          className={active === block.id ? 'active' : ''}
          onClick={(event) => {
            event.preventDefault()
            const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
            document.getElementById(block.id)?.scrollIntoView({
              behavior: reduced ? 'auto' : 'smooth',
              block: 'start',
            })
          }}
        >
          {block.label}
        </a>
      ))}
    </aside>
  )
}

