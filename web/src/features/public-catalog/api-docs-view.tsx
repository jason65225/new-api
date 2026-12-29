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
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { PublicCapability } from '@/features/capabilities/types'
import { NoctoContainer } from '@/features/home/nocto/nocto-container'
import { useNoctoPageTitle } from '@/features/home/nocto/use-nocto-page-title'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'

import { CatalogHero } from './components/catalog-hero'
import { DocsCodePanel } from './components/docs-code-panel'
import { DocsExampleBlock } from './components/docs-example-block'
import { DocsNavIcon } from './components/docs-icons'
import {
  AsyncTaskCallbackSlot,
  AsyncTaskGuide,
  NotesContent,
  ResultRetentionNotice,
  notesUseListFormat,
  useResultRetentionHours,
} from './components/docs-notes'
import { DocsParameterTable } from './components/docs-parameter-table'
import { usePublicCapabilities } from './hooks/use-public-capabilities'
import { usePublicApiBaseUrl } from './lib/api-base-url'
import { capabilityPriceSummary } from './lib/billing'
import { accountGetCurl } from './lib/public-examples'
import {
  capabilityDisplayDescription,
  capabilityDisplayName,
  categoryLabelKey,
  groupCapabilitiesByCategory,
} from './lib/catalog'
import { resolveCapabilityDocSchema } from './lib/doc-fallback'
import { localizedCapabilityText } from './lib/locale'
import { sanitizePublicText } from './lib/sanitize'

type ApiDocsViewProps = {
  capabilityId?: string
}

const GUIDE_SECTIONS = [
  { id: 'quick-start', label: 'Quick Start' },
  { id: 'authentication', label: 'Authentication & permissions' },
  { id: 'explore-capabilities', label: 'Explore capabilities' },
  { id: 'async-task-polling', label: 'Async Task Polling' },
  { id: 'error-codes', label: 'Error Codes & Rate Limits' },
] as const

const ERROR_CODE_ROWS = [
  {
    code: 'invalid_api_key',
    status: '401',
    meaning: 'The API key is missing or invalid. Create a new key and retry.',
  },
  {
    code: 'insufficient_balance',
    status: '402',
    meaning: 'The account balance is too low. Top up, then retry.',
  },
  {
    code: 'key_limit_exceeded',
    status: '402',
    meaning: 'This key has reached its spending limit. Raise the limit or use another key.',
  },
  {
    code: 'capability_not_allowed',
    status: '403',
    meaning: 'This key cannot call that capability. Allow it on the key, then retry.',
  },
  {
    code: 'capability_not_found',
    status: '404',
    meaning: 'The capability ID is unknown. Check GET /v1/capabilities.',
  },
  {
    code: 'task_not_found',
    status: '404',
    meaning: 'The task ID is unknown or expired. Submit the task again.',
  },
  {
    code: 'invalid_request_error',
    status: '400',
    meaning: 'A required parameter is missing or invalid. Fix the request body.',
  },
  {
    code: 'image_fetch_failed',
    status: '400',
    meaning: 'The image URL could not be fetched. Use a public URL or upload the file.',
  },
  {
    code: 'moderation_failed',
    status: '502',
    meaning: 'Moderation could not finish. Retry later.',
  },
  {
    code: 'service_unavailable',
    status: '502 / 503',
    meaning: 'The service is temporarily unavailable. Retry with backoff.',
  },
  {
    code: 'rate_limit_exceeded',
    status: '429',
    meaning: 'Too many requests. Wait, then retry with backoff.',
  },
] as const

const TOOL_SECTIONS = [
  { id: 'cli-tool', label: 'CLI tool' },
  { id: 'agent-skill', label: 'Agent Skill' },
  { id: 'mcp-service', label: 'MCP service' },
] as const

const ALL_COMMON_SECTIONS = [...GUIDE_SECTIONS, ...TOOL_SECTIONS]

const NOCTO_CLI_REPO = 'https://github.com/NoCtoApi/nocto-cli'
const NOCTO_SKILL_REPO = 'https://github.com/NoCtoApi/nocto-skill'

function DocsRepoLinks(props: { cli?: boolean; skill?: boolean }) {
  const { t } = useTranslation()
  const showCli = props.cli !== false
  const showSkill = props.skill !== false
  return (
    <p className='nocto-docs-repo-links'>
      {showCli ? (
        <a
          href={NOCTO_CLI_REPO}
          target='_blank'
          rel='noopener noreferrer'
        >
          {t('Official CLI repository')}
        </a>
      ) : null}
      {showSkill ? (
        <a
          href={NOCTO_SKILL_REPO}
          target='_blank'
          rel='noopener noreferrer'
        >
          {t('Official Agent Skill repository')}
        </a>
      ) : null}
    </p>
  )
}

const EMPTY_CAPABILITIES: PublicCapability[] = []

export function ApiDocsView(props: ApiDocsViewProps) {
  const { t, i18n } = useTranslation()
  const queryResult = usePublicCapabilities()
  const capabilities = queryResult.data ?? EMPTY_CAPABILITIES
  const language = i18n.resolvedLanguage || i18n.language
  const apiBaseUrl = usePublicApiBaseUrl()
  const [clickedId, setClickedId] = useState('')
  const [navQuery, setNavQuery] = useState('')
  const [tocOpen, setTocOpen] = useState(false)
  const [collapsedCats, setCollapsedCats] = useState<Record<string, boolean>>(
    {}
  )
  const [hashId, setHashId] = useState(() =>
    typeof window === 'undefined'
      ? ''
      : normalizeDocsId(window.location.hash.replace(/^#/, ''))
  )
  useEffect(() => {
    function applyHash() {
      const next = normalizeDocsId(window.location.hash.replace(/^#/, ''))
      setHashId(next)
      if (!next) return
      setClickedId(next)
      window.requestAnimationFrame(() => {
        const target =
          document.getElementById(next) ||
          document.querySelector('.nocto-docs-main')
        target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    }
    applyHash()
    window.addEventListener('hashchange', applyHash)
    return () => window.removeEventListener('hashchange', applyHash)
  }, [])
  const requestedId =
    clickedId || props.capabilityId || hashId || GUIDE_SECTIONS[0].id
  const activeCapability = capabilities.find(
    (item) => item.public_id === requestedId
  )
  const activeCommon = ALL_COMMON_SECTIONS.find(
    (item) => item.id === requestedId
  )
  const activeId =
    activeCapability || activeCommon ? requestedId : GUIDE_SECTIONS[0].id
  const isCapabilityDoc = Boolean(activeCapability)
  const isToolDoc = TOOL_SECTIONS.some((item) => item.id === activeId)
  const docsTitle = docsPageTitle(activeCapability, activeCommon, language, t)
  useNoctoPageTitle(docsTitle)

  const selectDoc = (id: string) => {
    setClickedId(id)
    setTocOpen(false)
    if (typeof window === 'undefined') return
    window.history.replaceState(null, '', `#${publicDocsHash(id)}`)
    window.requestAnimationFrame(() => {
      const docsMain = document.querySelector('.nocto-docs-main')
      if (
        docsMain instanceof HTMLElement &&
        typeof docsMain.scrollTo === 'function'
      ) {
        docsMain.scrollTo({ top: 0, behavior: 'smooth' })
      }
      const docsPage = document.querySelector('.nocto-docs-page')
      if (
        docsPage instanceof HTMLElement &&
        typeof docsPage.scrollTo === 'function'
      ) {
        docsPage.scrollTo({ top: 0, behavior: 'smooth' })
      }
      window.scrollTo({ top: 0, behavior: 'smooth' })
    })
  }
  const query = navQuery.trim().toLowerCase()
  const visibleGuides = GUIDE_SECTIONS.filter((section) =>
    matchesQuery(t(section.label), query)
  )
  const visibleTools = TOOL_SECTIONS.filter((section) =>
    matchesQuery(t(section.label), query)
  )
  const visibleCapabilities = capabilities.filter((capability) => {
    if (!query) return true
    const name = capabilityDisplayName(capability, language).toLowerCase()
    return (
      name.includes(query) || capability.public_id.toLowerCase().includes(query)
    )
  })
  const capabilityGroups = groupCapabilitiesByCategory(visibleCapabilities)

  return (
    <NoctoContainer className='nocto-docs-page'>
      <CatalogHero
        eyebrow={t('API Docs')}
        title={t('Nocto API')}
        accent={t('Docs keyword')}
        description={t(
          'Unified API conventions and capability integration notes. Examples import directly into Postman.'
        )}
        aside={
          <div className='nocto-docs-hero-meta'>
            <div className='nocto-docs-version-card'>
              <span className='nocto-docs-version-icon' aria-hidden='true'>
                <svg width='18' height='18' viewBox='0 0 24 24' fill='none'>
                  <path
                    d='M7 4.5h7.2L18 8.3V19.5H7V4.5Z'
                    stroke='currentColor'
                    strokeWidth='1.6'
                  />
                  <path
                    d='M14 4.5V8.5H18'
                    stroke='currentColor'
                    strokeWidth='1.6'
                  />
                </svg>
              </span>
              <span className='nocto-docs-version-copy'>
                <span className='nocto-docs-version-title'>
                  Nocto API
                  <span className='nocto-docs-version-stable'>v1 · Stable</span>
                </span>
                <span className='nocto-docs-version-meta'>
                  REST · OpenAI Compatible · MCP
                </span>
              </span>
            </div>
          </div>
        }
      >
        <div className='nocto-docs-base-url'>
          <span>{t('Base URL')}</span>
          <code>{apiBaseUrl}</code>
        </div>
      </CatalogHero>
      <button
        type='button'
        className='nocto-docs-toc-toggle'
        aria-expanded={tocOpen}
        onClick={() => setTocOpen((open) => !open)}
      >
        {t('Contents and search')}
      </button>
      <div className='nocto-docs-layout'>
        <nav
          className={tocOpen ? 'nocto-docs-toc is-open' : 'nocto-docs-toc'}
          aria-label={t('Integration guide')}
        >
          <div className='nocto-docs-search'>
            <span className='nocto-docs-search-icon' aria-hidden='true'>
              <svg width='14' height='14' viewBox='0 0 16 16' fill='none'>
                <circle
                  cx='7'
                  cy='7'
                  r='4.4'
                  stroke='currentColor'
                  strokeWidth='1.5'
                />
                <path
                  d='m10.4 10.4 3 3'
                  stroke='currentColor'
                  strokeWidth='1.5'
                  strokeLinecap='round'
                />
              </svg>
            </span>
            <input
              value={navQuery}
              onChange={(event) => setNavQuery(event.target.value)}
              placeholder={t('Search docs or capabilities')}
              aria-label={t('Search docs or capabilities')}
            />
            {navQuery ? (
              <button
                type='button'
                className='nocto-docs-search-clear'
                aria-label={t('Clear')}
                onClick={() => setNavQuery('')}
              >
                ×
              </button>
            ) : null}
          </div>
          {visibleGuides.length > 0 ? (
            <div className='nav-group'>
              <p>{t('Integration guide')}</p>
              {visibleGuides.map((section) => (
                <button
                  key={section.id}
                  type='button'
                  className={activeId === section.id ? 'is-active' : ''}
                  onClick={() => selectDoc(section.id)}
                >
                  <DocsNavIcon name={section.id} />
                  {t(section.label)}
                </button>
              ))}
            </div>
          ) : null}
          {visibleTools.length > 0 ? (
            <div className='nav-group'>
              <p>{t('Tools & Agent integration')}</p>
              {visibleTools.map((section) => (
                <button
                  key={section.id}
                  type='button'
                  className={activeId === section.id ? 'is-active' : ''}
                  onClick={() => selectDoc(section.id)}
                >
                  <DocsNavIcon name={section.id} />
                  {t(section.label)}
                </button>
              ))}
            </div>
          ) : null}
          {capabilityGroups.length > 0 ? (
            <div className='nav-group'>
              <p>{t('Capability Endpoints')}</p>
              {capabilityGroups.map((group) => {
                const expanded = query ? true : !collapsedCats[group.category]
                return (
                  <div key={group.category} className='nocto-docs-cat'>
                    <button
                      type='button'
                      className='nocto-docs-cat-toggle'
                      aria-expanded={expanded}
                      onClick={() =>
                        setCollapsedCats((current) => ({
                          ...current,
                          [group.category]: !current[group.category],
                        }))
                      }
                    >
                      <span className='nocto-docs-cat-left'>
                        <span
                          className={`nocto-docs-cat-icon is-${group.category}`}
                          aria-hidden='true'
                        >
                          <DocsNavIcon
                            name={group.category || 'llm'}
                            size={14}
                          />
                        </span>
                        <span className='nocto-docs-cat-label'>
                          {t(categoryLabelKey(group.category))}
                        </span>
                        <span className='nocto-docs-cat-count'>
                          {group.items.length}
                        </span>
                      </span>
                      <svg
                        className={
                          expanded
                            ? 'nocto-docs-cat-chevron'
                            : 'nocto-docs-cat-chevron is-collapsed'
                        }
                        width='14'
                        height='14'
                        viewBox='0 0 24 24'
                        fill='none'
                        aria-hidden='true'
                      >
                        <path
                          d='m6 9 6 6 6-6'
                          stroke='currentColor'
                          strokeWidth='1.6'
                          strokeLinecap='round'
                          strokeLinejoin='round'
                        />
                      </svg>
                    </button>
                    {expanded ? (
                      <div className='nocto-docs-cat-children'>
                        {group.items.map((capability) => (
                          <button
                            key={capability.public_id}
                            type='button'
                            className={
                              activeId === capability.public_id
                                ? 'nocto-docs-cat-child is-active'
                                : 'nocto-docs-cat-child'
                            }
                            onClick={() => selectDoc(capability.public_id)}
                          >
                            {capabilityDisplayName(capability, language)}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
          ) : null}
        </nav>
        <div className='nocto-docs-main'>
          {queryResult.isLoading ? (
            <p className='nocto-catalog-status'>{t('Loading...')}</p>
          ) : null}
          <p className='nocto-docs-crumb'>
            {t('API Docs')} / {docsCrumbLabel(isCapabilityDoc, isToolDoc, t)}
          </p>
          {activeCapability ? (
            <>
              <CapabilityDoc
                capability={activeCapability}
                language={language}
                apiBaseUrl={apiBaseUrl}
                onSelect={selectDoc}
              />
              <DocsCodePanel
                schema={resolveCapabilityDocSchema(activeCapability)}
                publicId={activeCapability.public_id}
                baseUrl={apiBaseUrl}
                capability={activeCapability}
              />
            </>
          ) : (
            <CommonDocSection
              id={activeId}
              apiBaseUrl={apiBaseUrl}
              capabilityId={
                capabilities.find((item) => item.is_async)?.public_id
              }
              onSelect={selectDoc}
            />
          )}
        </div>
      </div>
    </NoctoContainer>
  )
}

function CapabilityDoc(props: {
  capability: PublicCapability
  language: string
  apiBaseUrl: string
  onSelect: (id: string) => void
}) {
  const { t } = useTranslation()
  const schema = resolveCapabilityDocSchema(props.capability)
  return (
    <article className='nocto-docs-article'>
      <h2>{capabilityDisplayName(props.capability, props.language)}</h2>
      <p>{capabilityDisplayDescription(props.capability, props.language)}</p>
      <div className='nocto-docs-endpoint'>
        <span className='nocto-docs-method'>{schema.method}</span>
        <code>{schema.endpoint}</code>
      </div>
      <p>
        {localizedCapabilityText(
          schema.summary_i18n,
          props.language,
          schema.summary
        )}
      </p>
      <p>
        {schema.execution_mode === 'async'
          ? t('This capability runs as an async task.')
          : t('This capability returns a synchronous response.')}
      </p>
      <CapabilityNotes
        schema={schema}
        language={props.language}
        capability={props.capability}
        apiBaseUrl={props.apiBaseUrl}
        onSelect={props.onSelect}
      />
      <CapabilityPricingBlock capability={props.capability} />
      <h3>{t('Request parameters')}</h3>
      <DocsParameterTable parameters={schema.parameters} />
      {schema.response_fields.length > 0 ? (
        <>
          <h3>{t('Response fields')}</h3>
          <DocsParameterTable responseFields={schema.response_fields} />
        </>
      ) : null}
      {schema.example_response ? (
        <>
          <h3>{t('Example response')}</h3>
          <DocsExampleBlock code={schema.example_response} />
        </>
      ) : null}
      {schema.endpoint === '/v1/images/edits' ? (
        <p>
          {t(
            'A successful image watermark removal returns JSON with data[].b64_json. Pass image_url in the JSON body. File upload is also accepted as the image field.'
          )}
        </p>
      ) : null}
    </article>
  )
}

function isAsyncVideoCapability(
  capability: PublicCapability,
  schema: ReturnType<typeof resolveCapabilityDocSchema>
): boolean {
  const isAsync =
    capability.protocol_type === 'xingjian_async_task' ||
    capability.is_async ||
    schema.execution_mode === 'async'
  if (!isAsync) return false
  const endpoint = (schema.endpoint || capability.endpoint_path || '').trim()
  return endpoint === '/v1/videos' || endpoint.startsWith('/v1/videos/')
}

function CapabilityNotes(props: {
  schema: ReturnType<typeof resolveCapabilityDocSchema>
  language: string
  capability: PublicCapability
  apiBaseUrl: string
  onSelect: (id: string) => void
}) {
  const notes = sanitizePublicText(
    localizedCapabilityText(
      props.schema.notes_i18n,
      props.language,
      props.schema.notes
    ),
    props.language
  ).trim()
  const showAsyncGuide = isAsyncVideoCapability(props.capability, props.schema)
  if (!notes && !showAsyncGuide) return null
  // Legacy plain-text notes on synchronous capabilities keep the old markup.
  if (!showAsyncGuide && !notesUseListFormat(notes)) {
    return <div className='nocto-docs-callout'>{notes}</div>
  }
  return (
    <div className='nocto-docs-callout nocto-docs-notes'>
      {notes && notesUseListFormat(notes) ? (
        <NotesContent notes={notes} />
      ) : null}
      {notes && !notesUseListFormat(notes) ? (
        <p className='nocto-docs-notes-paragraph'>{notes}</p>
      ) : null}
      {showAsyncGuide ? (
        <AsyncTaskGuide
          endpoint={props.schema.endpoint || props.capability.endpoint_path}
          apiBaseUrl={props.apiBaseUrl}
          onOpenPolling={() => props.onSelect('async-task-polling')}
        />
      ) : null}
    </div>
  )
}

function AsyncTaskPollingDoc(props: {
  apiBaseUrl: string
  capabilityId?: string
  onSelect: (id: string) => void
}) {
  const { t } = useTranslation()
  const hours = useResultRetentionHours()
  return (
    <article className='nocto-docs-article'>
      <h2>{t('Async Task Polling')}</h2>
      <p>
        {t(
          'Async video capabilities use a 3-step flow: submit the task, poll until it finishes, then download the result.'
        )}
      </p>
      <h3>{t('1. Submit the task')}</h3>
      <p>
        {t(
          'POST /v1/videos returns a task object such as { id: "task_...", status: "queued", ... }.'
        )}
      </p>
      <h3>{t('2. Poll task status')}</h3>
      <p>
        {t(
          'GET /v1/videos/{id} with Authorization: Bearer YOUR_API_KEY every 5-10 seconds until status is completed or failed. progress is 0-100. seconds is returned as a string. url is a relative path /v1/videos/{id}/content.'
        )}
      </p>
      <h3>{t('3. Download the result')}</h3>
      <p>
        {t(
          'GET /v1/videos/{id}/content with Authorization: Bearer YOUR_API_KEY streams the result file.'
        )}
      </p>
      {props.capabilityId ? (
        <p>
          <button
            type='button'
            className='nocto-docs-inline-link'
            onClick={() => props.onSelect(props.capabilityId || '')}
          >
            {t('Open a capability page for a runnable paid example.')}
          </button>
        </p>
      ) : null}
      <FreeAccountExample apiBaseUrl={props.apiBaseUrl} path='/v1/key' />
      <div className='nocto-docs-retention-section'>
        <ResultRetentionNotice hours={hours} />
      </div>
      <AsyncTaskCallbackSlot />
    </article>
  )
}

function CapabilityPricingBlock(props: { capability: PublicCapability }) {
  const { t } = useTranslation()
  const price = capabilityPriceSummary(props.capability)
  const multiSku = price.skuLines.length > 1
  return (
    <section className='nocto-docs-pricing'>
      <h3>{multiSku ? t('Pricing tiers') : t('Billing notes')}</h3>
      {price.status === 'free' ? <p>{t('Capability free')}</p> : null}
      {price.status === 'tbd' ? <p>{t('Price TBD')}</p> : null}
      {price.status === 'priced' && !multiSku ? (
        <p>
          {props.capability.billing_mode === 'per_token'
            ? `${t(price.billingKey)} · ${price.priceLabel}`
            : `${t(price.billingKey)} · ${price.priceLabel} / ${t(price.unitKey)}`}
        </p>
      ) : null}
      {multiSku ? (
        <>
          <p>
            {t('Tier is selected by the {{key}} parameter.', {
              key: price.skuMatchKey || 'resolution',
            })}
          </p>
          <div className='nocto-docs-sku-list'>
            {price.skuLines.map((sku) => (
              <div key={sku.value} className='nocto-docs-sku-row'>
                <code>{sku.value}</code>
                {sku.label !== sku.value ? <span>{sku.label}</span> : null}
                <strong>
                  {skuPriceText(price, sku.price, sku.priceLabel, t)}
                </strong>
                {sku.isDefault ||
                (!price.skuLines.some((item) => item.isDefault) &&
                  sku.value === price.skuLines[0]?.value) ? (
                  <span className='nocto-docs-sku-default'>{t('Default')}</span>
                ) : null}
              </div>
            ))}
          </div>
        </>
      ) : null}
      <p>{capabilityCostNote(props.capability, price, t)}</p>
      <p>
        {t(
          'Usage is reserved when a task is submitted. Failed tasks are refunded.'
        )}
      </p>
    </section>
  )
}

function CommonDocSection(props: {
  id: string
  apiBaseUrl: string
  capabilityId?: string
  onSelect: (id: string) => void
}) {
  const { t } = useTranslation()
  if (props.id === 'authentication') {
    return (
      <article className='nocto-docs-article'>
        <h2>{t('Authentication & permissions')}</h2>
        <p>
          {t(
            'Send Authorization: Bearer YOUR_API_KEY on every request. Keep keys on the server.'
          )}
        </p>
        <FreeAccountExample apiBaseUrl={props.apiBaseUrl} path='/v1/key' />
      </article>
    )
  }
  if (props.id === 'explore-capabilities') {
    return <ExploreCapabilitiesDoc apiBaseUrl={props.apiBaseUrl} />
  }
  if (props.id === 'async-task-polling') {
    return (
      <AsyncTaskPollingDoc
        apiBaseUrl={props.apiBaseUrl}
        capabilityId={props.capabilityId}
        onSelect={props.onSelect}
      />
    )
  }
  if (props.id === 'error-codes') {
    return (
      <article className='nocto-docs-article'>
        <h2>{t('Error Codes & Rate Limits')}</h2>
        <p>{t('Failed requests return a standard JSON error payload.')}</p>
        <DocsExampleBlock
          code={`{
  "error": {
    "message": "...",
    "type": "invalid_api_key",
    "code": "invalid_api_key",
    "param": "",
    "request_id": "req_..."
  }
}`}
        />
        <p>
          {t(
            'Every response includes the x-nocto-request-id header. The same value is returned as error.request_id. Error messages follow the Accept-Language header.'
          )}
        </p>
        <div className='nocto-docs-table'>
          <table>
            <thead>
              <tr>
                <th>{t('Error code')}</th>
                <th>{t('HTTP status')}</th>
                <th>{t('What to do')}</th>
              </tr>
            </thead>
            <tbody>
              {ERROR_CODE_ROWS.map((row) => (
                <tr key={row.code}>
                  <td>
                    <code>{row.code}</code>
                  </td>
                  <td>{row.status}</td>
                  <td>{t(row.meaning)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          {t(
            'Capability calls use the request rate limit when an administrator enables it. The default is off, with a 1-minute window, unlimited total requests when the count is 0, and 1000 successful requests. Group overrides can replace those values. Public catalog and dashboard APIs use a separate IP limit of 360 requests per 180 seconds.'
          )}
        </p>
        <p>
          {t(
            'Use a client timeout of at least 90 seconds for synchronous image, audio, and subtitle translation calls.'
          )}
        </p>
        <FreeAccountExample apiBaseUrl={props.apiBaseUrl} path='/v1/key' />
      </article>
    )
  }
  if (props.id === 'cli-tool') {
    return (
      <article className='nocto-docs-article'>
        <h2>{t('CLI tool')}</h2>
        <p>
          {t(
            'Install the Nocto CLI, sign in with an API key and the gateway base URL, then list or run capabilities.'
          )}
        </p>
        <DocsExampleBlock
          code={`npm install -g @nocto/cli
nocto login
nocto capabilities
nocto run <capability-id> --data '<json>'
nocto mcp-config`}
        />
        <p>
          {t('Use {{baseUrl}} as the CLI base URL during login.', {
            baseUrl: props.apiBaseUrl,
          })}
        </p>
        <DocsRepoLinks skill={false} />
        <FreeAccountExample apiBaseUrl={props.apiBaseUrl} path='/v1/key' />
      </article>
    )
  }
  if (props.id === 'agent-skill') {
    return (
      <article className='nocto-docs-article'>
        <h2>{t('Agent Skill')}</h2>
        <p>
          {t(
            'Add the nocto-skill SKILL.md to Cursor, Claude Code, Codex, or OpenClaw. Point the skill at {{baseUrl}} and a Nocto API key.',
            { baseUrl: props.apiBaseUrl }
          )}
        </p>
        <p>
          {t(
            'GET /v1/capabilities lists the capabilities this key can call. GET /v1/models exists only for OpenAI SDK compatibility.'
          )}
        </p>
        <DocsExampleBlock
          code={`# nocto-skill / SKILL.md
NOCTO_BASE_URL=${props.apiBaseUrl}
NOCTO_API_KEY=YOUR_API_KEY

# Discover capabilities
GET ${props.apiBaseUrl}/v1/capabilities

# Remote MCP
POST ${props.apiBaseUrl}/mcp
Authorization: Bearer YOUR_API_KEY`}
        />
        <DocsRepoLinks cli={false} />
        <FreeAccountExample
          apiBaseUrl={props.apiBaseUrl}
          path='/v1/capabilities'
        />
      </article>
    )
  }
  if (props.id === 'mcp-service') {
    const mcpUrl = `${props.apiBaseUrl}/mcp`
    const mcpConfig = JSON.stringify(
      {
        mcpServers: {
          nocto: {
            url: mcpUrl,
            headers: { Authorization: 'Bearer YOUR_API_KEY' },
          },
        },
      },
      null,
      2
    )
    return (
      <article className='nocto-docs-article'>
        <h2>{t('MCP service')}</h2>
        <p>
          {t(
            'Connect Cursor or Claude Desktop to the remote MCP endpoint {{url}} with Authorization: Bearer YOUR_API_KEY.',
            { url: mcpUrl }
          )}
        </p>
        <DocsExampleBlock code={mcpConfig} />
        <p>
          {t(
            'Supported tools list capabilities, run a capability by public ID, and poll async tasks.'
          )}
        </p>
        <DocsRepoLinks />
        <FreeAccountExample apiBaseUrl={props.apiBaseUrl} path='/v1/key' />
      </article>
    )
  }
  return (
    <article className='nocto-docs-article'>
      <h2>{t('Quick Start')}</h2>
      <section className='nocto-docs-eco'>
        <div className='nocto-docs-eco-label-row'>
          <span className='nocto-docs-eco-kicker'>
            {t('RECOMMENDED · CLI, AGENT SKILL & MCP')}
          </span>
          <span className='nocto-docs-eco-hint'>
            {t('Click a card to jump to its integration guide')}
          </span>
        </div>
        <div className='nocto-docs-entry-grid'>
          {TOOL_SECTIONS.map((section) => (
            <button
              key={section.id}
              type='button'
              className={`nocto-docs-entry-card ${entryCardTone(section.id)}`}
              onClick={() => props.onSelect(section.id)}
            >
              <span className='nocto-docs-entry-top'>
                <span className='nocto-docs-entry-icon' aria-hidden='true'>
                  <DocsNavIcon name={section.id} size={22} />
                </span>
                <span className='nocto-docs-entry-badge'>
                  {entryBadge(section.id)}
                </span>
              </span>
              <span className='nocto-docs-entry-body'>
                <strong>{t(section.label)}</strong>
                <span>{toolEntryCopy(section.id, t)}</span>
              </span>
              <span className='nocto-docs-entry-foot'>
                <span className='nocto-docs-entry-cmd'>
                  {entryCommand(section.id, props.apiBaseUrl)}
                </span>
                <span className='nocto-docs-entry-arrow' aria-hidden='true'>
                  →
                </span>
              </span>
            </button>
          ))}
        </div>
      </section>
      <h3 className='nocto-docs-rest-heading'>
        {t('Or integrate via standard REST API in 3 steps')}
      </h3>
      <p>
        {t(
          'Create a Nocto API key, pick a capability public ID, and send requests to {{url}}.',
          { url: props.apiBaseUrl }
        )}
      </p>
      <div className='nocto-docs-steps'>
        <article>
          <span>1</span>
          <div>
            <strong>
              <Link to='/keys'>{t('Create a key')}</Link>
            </strong>
            <p>{t('Create a Nocto API key.')}</p>
          </div>
        </article>
        <article>
          <span>2</span>
          <div>
            <strong>
              <Link to='/capabilities'>{t('View capabilities')}</Link>
            </strong>
            <p>{t('Pick a capability public ID from the catalog.')}</p>
          </div>
        </article>
        <article>
          <span>3</span>
          <div>
            <strong>
              <Link to='/wallet'>{t('Top up')}</Link>
            </strong>
            <p>
              {t('Send the request to {{url}} and read the example below.', {
                url: props.apiBaseUrl,
              })}
            </p>
          </div>
        </article>
      </div>
      <DocsGlossary />
      <div className='nocto-docs-callout'>
        {t('Official developer kits are published on GitHub.')}
        <DocsRepoLinks />
      </div>
      <FreeAccountExample apiBaseUrl={props.apiBaseUrl} path='/v1/key' />
    </article>
  )
}

function docsPageTitle(
  capability: PublicCapability | undefined,
  section: { label: string } | undefined,
  language: string,
  t: (key: string) => string
): string {
  if (capability) {
    return `${t('Docs')} · ${capabilityDisplayName(capability, language)}`
  }
  if (section) {
    return `${t('Docs')} · ${t(section.label)}`
  }
  return t('Docs')
}

function FreeAccountExample(props: { apiBaseUrl: string; path: string }) {
  const { t } = useTranslation()
  return (
    <>
      <h3>{t('Free request example')}</h3>
      <p>
        {t(
          'GET {{path}} is free and does not consume balance. Use it to verify a key before calling a paid capability.',
          { path: props.path }
        )}
      </p>
      <DocsExampleBlock code={accountGetCurl(props.apiBaseUrl, props.path)} />
    </>
  )
}

function ExploreCapabilitiesDoc(props: { apiBaseUrl: string }) {
  const { t } = useTranslation()
  return (
    <article className='nocto-docs-article'>
      <h2>{t('Explore capabilities')}</h2>
      <p>
        {t(
          'These account endpoints are free. They return key status, remaining balance, and the capabilities this key can call.'
        )}
      </p>
      <h3>
        <code>GET /v1/key</code>
      </h3>
      <DocsExampleBlock code={accountGetCurl(props.apiBaseUrl, '/v1/key')} />
      <h3>
        <code>GET /v1/balance</code>
      </h3>
      <DocsExampleBlock code={accountGetCurl(props.apiBaseUrl, '/v1/balance')} />
      <h3>
        <code>GET /v1/capabilities</code>
      </h3>
      <DocsExampleBlock
        code={accountGetCurl(props.apiBaseUrl, '/v1/capabilities')}
      />
      <p>
        {t(
          'GET /v1/models exists only for OpenAI SDK compatibility. Prefer GET /v1/capabilities for discovery.'
        )}
      </p>
    </article>
  )
}

function DocsGlossary() {
  const { t } = useTranslation()
  return (
    <section className='nocto-docs-glossary'>
      <h3>{t('Glossary')}</h3>
      <dl>
        <div>
          <dt>{t('Capability')}</dt>
          <dd>{t('A callable Nocto service with a public ID.')}</dd>
        </div>
        <div>
          <dt>{t('API key')}</dt>
          <dd>{t('The secret used in Authorization: Bearer.')}</dd>
        </div>
        <div>
          <dt>{t('Call')}</dt>
          <dd>{t('One request to a capability endpoint.')}</dd>
        </div>
        <div>
          <dt>{t('Interface')}</dt>
          <dd>{t('The HTTP path and method of a capability.')}</dd>
        </div>
        <div>
          <dt>{t('Task')}</dt>
          <dd>
            {t(
              'An async job returned after a video capability is submitted.'
            )}
          </dd>
        </div>
      </dl>
    </section>
  )
}

function capabilityCostNote(
  capability: PublicCapability,
  price: ReturnType<typeof capabilityPriceSummary>,
  t: (key: string, options?: Record<string, unknown>) => string
): string {
  if (price.status === 'free') return t('Capability free')
  const defaultTier =
    price.skuLines.find((sku) => sku.isDefault) || price.skuLines[0]
  const unitPrice = defaultTier?.price || capability.price_per_unit
  if (capability.billing_mode === 'per_call' || capability.category !== 'video') {
    if (capability.category === 'audio' && capability.billing_mode === 'per_second') {
      if (unitPrice > 0) {
        return t('About {{amount}} per minute of audio.', {
          amount: formatBillingCurrencyFromUSD(unitPrice * 60),
        })
      }
      return t('Audio cost is the per-second unit price multiplied by 60.')
    }
    if (unitPrice > 0) {
      return t('Per-call price: {{amount}}.', {
        amount: formatBillingCurrencyFromUSD(unitPrice),
      })
    }
    return t('Price TBD')
  }
  const resolution = defaultTier?.value
  if (unitPrice > 0 && resolution) {
    return t('A 1-minute {{resolution}} video costs about {{amount}}.', {
      resolution,
      amount: formatBillingCurrencyFromUSD(unitPrice * 60),
    })
  }
  if (unitPrice > 0) {
    return t('A 1-minute video costs about {{amount}}.', {
      amount: formatBillingCurrencyFromUSD(unitPrice * 60),
    })
  }
  return t(
    'A 1-minute video costs the default tier unit price multiplied by 60 seconds.'
  )
}

function docsCrumbLabel(
  isCapabilityDoc: boolean,
  isToolDoc: boolean,
  t: (key: string) => string
): string {
  if (isCapabilityDoc) return t('Capability Endpoints')
  if (isToolDoc) return t('Tools & Agent integration')
  return t('Integration guide')
}

function skuPriceText(
  price: ReturnType<typeof capabilityPriceSummary>,
  amount: number,
  priceLabel: string,
  t: (key: string) => string
): string {
  if (price.status === 'free') return t('Capability free')
  if (amount > 0) return `${priceLabel} / ${t(price.unitKey)}`
  return t('Price TBD')
}

function toolEntryCopy(id: string, t: (key: string) => string): string {
  if (id === 'cli-tool') return t('CLI tool entry')
  if (id === 'agent-skill') return t('Agent Skill entry')
  return t('MCP service entry')
}

function entryCardTone(id: string): string {
  if (id === 'cli-tool') return 'is-cli'
  if (id === 'agent-skill') return 'is-skill'
  return 'is-mcp'
}

function entryBadge(id: string): string {
  if (id === 'cli-tool') return 'CLI · Terminal'
  if (id === 'agent-skill') return 'SKILL.md'
  return 'Remote MCP'
}

function entryCommand(id: string, apiBaseUrl: string): string {
  if (id === 'cli-tool') return 'nocto run'
  if (id === 'agent-skill') return 'nocto-skill / SKILL.md'
  return `${apiBaseUrl}/mcp`
}

function normalizeDocsId(id: string): string {
  if (id === 'quickstart') return 'quick-start'
  if (id === 'cli') return 'cli-tool'
  if (id === 'mcp') return 'mcp-service'
  return id
}

function publicDocsHash(id: string): string {
  if (id === 'quick-start') return 'quickstart'
  if (id === 'cli-tool') return 'cli'
  if (id === 'mcp-service') return 'mcp'
  return id
}

function matchesQuery(label: string, query: string): boolean {
  if (!query) return true
  return label.toLowerCase().includes(query)
}
