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
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'

import type { PublicCapability } from '@/features/capabilities/types'
import { NoctoContainer } from '@/features/home/nocto/nocto-container'
import { useNoctoPageTitle } from '@/features/home/nocto/use-nocto-page-title'
import { CatalogHero } from './components/catalog-hero'
import {
  CapabilityDocPage,
  CapabilityToc,
} from './components/capability-doc-page'
import {
  capabilityDocBlocks,
  capabilityDocSeo,
} from './lib/capability-doc-meta'
import { DocsCodeTabs } from './components/docs-code-tabs'
import { DocsExampleBlock } from './components/docs-example-block'
import { DocsNavIcon } from './components/docs-icons'
import {
  AsyncTaskCallbackSlot,
  ResultRetentionNotice,
  renderInlineCode,
  useResultRetentionHours,
} from './components/docs-notes'
import { DocsParameterTable } from './components/docs-parameter-table'
import { NotFoundError } from '@/features/errors/not-found-error'
import { setDocsSeo } from '@/features/home/nocto/docs-seo'
import { i18nToUrlLocale, localizePublicPath } from '@/lib/public-locale'
import './capability-docs.css'
import { usePublicCapabilities } from './hooks/use-public-capabilities'
import { usePublicApiBaseUrl } from './lib/api-base-url'
import {
  accountGetCurl,
  invalidKeyCurl,
  videoDownloadCurl,
  videoLifecycleSamples,
  videoPollCurl,
} from './lib/public-examples'
import {
  capabilityDisplayName,
  categoryLabelKey,
  groupCapabilitiesByCategory,
} from './lib/catalog'

type ApiDocsViewProps = {
  capabilityId?: string
  isPathRoute?: boolean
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
    meaning:
      'The task ID is unknown or expired. Check the original task before submitting again, because a new video submit is charged again.',
  },
  {
    code: 'invalid_request_error',
    status: '400',
    meaning: 'A required parameter is missing or invalid. Fix the request body.',
  },
  {
    code: 'image_fetch_failed',
    status: '400',
    meaning:
      'The image URL could not be fetched. Use a public image URL. Image watermark removal also accepts a file upload.',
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
    meaning:
      'Too many requests. Wait for the Retry-After seconds, then retry.',
  },
  {
    code: 'access_denied',
    status: '403',
    meaning:
      'This key has an IP allowlist and the client IP is not on it. Call from an allowed IP or update the key.',
  },
  {
    code: 'invalid_request_error',
    status: '413',
    meaning:
      'The request body (JSON or upload) exceeds the size limit (128 MB by default). This is the size of the request itself, not of a file referenced by a URL such as `video_url`.',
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
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const isConsoleDocs = pathname.startsWith('/console/')
  const queryResult = usePublicCapabilities()
  const capabilities = queryResult.data ?? EMPTY_CAPABILITIES
  const language = i18n.resolvedLanguage || i18n.language
  const urlLocale = i18nToUrlLocale(language)
  const apiBaseUrl = usePublicApiBaseUrl()
  const [clickedId, setClickedId] = useState('')

  useEffect(() => {
    setClickedId('')
  }, [props.capabilityId, pathname])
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
  const isUnknownPathCapability =
    Boolean(props.isPathRoute) &&
    !isConsoleDocs &&
    !queryResult.isLoading &&
    capabilities.length > 0 &&
    Boolean(props.capabilityId) &&
    !capabilities.some((item) => item.public_id === props.capabilityId)

  // Redirect legacy /docs#<capability-id> links to /docs/<capability-id>
  useEffect(() => {
    if (isConsoleDocs || props.isPathRoute || !hashId) return
    if (capabilities.some((item) => item.public_id === hashId)) {
      void navigate({
        to: '/docs/$capabilityId',
        params: { capabilityId: hashId },
        replace: true,
      })
    }
  }, [capabilities, hashId, isConsoleDocs, navigate, props.isPathRoute])

  let seoTitle = ''
  let seoDescription = ''
  let seoCapabilityName = ''
  if (activeCapability) {
    const capabilitySeo = capabilityDocSeo(
      activeCapability,
      language,
      t('Nocto API Docs')
    )
    seoTitle = capabilitySeo.title
    seoDescription = capabilitySeo.description
    seoCapabilityName = capabilitySeo.capabilityName
  } else if (activeCommon) {
    seoTitle = `${t(activeCommon.label)} — ${t('Nocto API Docs')}`
  }
  useNoctoPageTitle(seoTitle || t('Nocto API Docs'), true)
  useEffect(() => {
    if (activeCapability) {
      setDocsSeo({
        title: seoTitle,
        description: seoDescription,
        capabilityName: seoCapabilityName,
      })
    } else {
      setDocsSeo(null)
    }
    return () => setDocsSeo(null)
  }, [activeCapability, seoCapabilityName, seoDescription, seoTitle])

  const docHrefFor = (id: string) => {
    const isCommon = ALL_COMMON_SECTIONS.some((section) => section.id === id)
    if (isConsoleDocs) {
      return isCommon
        ? `/console/docs#${publicDocsHash(id)}`
        : `/console/docs?capability=${encodeURIComponent(id)}`
    }
    if (isCommon) {
      return localizePublicPath(`/docs#${publicDocsHash(id)}`, urlLocale)
    }
    return localizePublicPath(`/docs/${encodeURIComponent(id)}`, urlLocale)
  }

  const scrollToDocsStart = () => {
    if (typeof window === 'undefined') return
    window.requestAnimationFrame(() => {
      for (const selector of ['.nocto-docs-main', '.nocto-docs-page']) {
        const el = document.querySelector(selector)
        if (el instanceof HTMLElement && el.scrollTop !== 0) el.scrollTop = 0
      }
      const layout = document.querySelector('.nocto-docs-layout')
      if (!layout) return
      const header = layout
        .closest('.nocto-public')
        ?.querySelector(':scope > header')
      const headerHeight = header?.getBoundingClientRect().height ?? 0
      const top =
        layout.getBoundingClientRect().top + window.scrollY - headerHeight - 16
      window.scrollTo({ top: Math.max(0, top), behavior: 'instant' })
    })
  }

  const selectDoc = (id: string) => {
    setClickedId(id)
    setTocOpen(false)
    if (typeof window === 'undefined') return
    const isCommon = ALL_COMMON_SECTIONS.some((section) => section.id === id)
    if (!isConsoleDocs) {
      if (isCommon) {
        void navigate({
          to: '/docs',
          hash: publicDocsHash(id),
          resetScroll: false,
        }).then(scrollToDocsStart)
      } else {
        void navigate({
          to: '/docs/$capabilityId',
          params: { capabilityId: id },
          resetScroll: false,
        }).then(scrollToDocsStart)
      }
      return
    }
    // Switching documents in console docs only changes local state.
    const previousState = window.history.state
    window.history.replaceState(
      {
        ...(previousState && typeof previousState === 'object'
          ? previousState
          : {}),
        __hashScrollIntoViewOptions: false,
      },
      '',
      `#${publicDocsHash(id)}`
    )
    scrollToDocsStart()
  }

  const handleDocLinkClick = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }
    event.preventDefault()
    selectDoc(id)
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
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const tocToggleRef = useRef<HTMLButtonElement | null>(null)
  const tocCloseRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!tocOpen) return
    const toggle = tocToggleRef.current
    tocCloseRef.current?.focus({ preventScroll: true })
    const mobile = window.matchMedia('(max-width: 768px)')
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setTocOpen(false)
    }
    const onResize = () => {
      if (!mobile.matches) setTocOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    mobile.addEventListener('change', onResize)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      mobile.removeEventListener('change', onResize)
      if (mobile.matches) toggle?.focus({ preventScroll: true })
    }
  }, [tocOpen])
  const [fade, setFade] = useState({ up: false, down: false })
  const updateFades = () => {
    const el = scrollRef.current
    if (!el) return
    setFade({
      up: el.scrollTop > 2,
      down: el.scrollTop + el.clientHeight < el.scrollHeight - 2,
    })
  }
  const scrollActiveIntoView = () => {
    const el = scrollRef.current
    if (!el) return
    const active = el.querySelector('.is-active, .nocto-docs-cat-child.is-active')
    if (!(active instanceof HTMLElement)) return
    const er = el.getBoundingClientRect()
    const ar = active.getBoundingClientRect()
    const top = ar.top - er.top + el.scrollTop
    if (top < el.scrollTop || top + ar.height > el.scrollTop + el.clientHeight) {
      el.scrollTop = Math.max(0, top - el.clientHeight / 2 + ar.height / 2)
    }
    updateFades()
  }
  useEffect(() => {
    updateFades()
    const onResize = () => updateFades()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [navQuery, collapsedCats, capabilities.length, tocOpen])
  useEffect(() => {
    const id = window.requestAnimationFrame(() => scrollActiveIntoView())
    return () => window.cancelAnimationFrame(id)
  }, [activeId, tocOpen, capabilities.length])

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
                  REST · MCP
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
        ref={tocToggleRef}
        type='button'
        className='nocto-docs-toc-toggle'
        aria-expanded={tocOpen}
        aria-controls='nocto-docs-navigation'
        onClick={() => setTocOpen((open) => !open)}
      >
        {t('Contents and search')}
      </button>
      <div
        className={
          isCapabilityDoc
            ? 'nocto-docs-layout is-capability'
            : 'nocto-docs-layout'
        }
      >
        {tocOpen ? (
          <div
            className='nocto-docs-backdrop'
            aria-hidden='true'
            onClick={() => setTocOpen(false)}
          />
        ) : null}
        <nav
          id='nocto-docs-navigation'
          className={tocOpen ? 'nocto-docs-toc is-open' : 'nocto-docs-toc'}
          aria-label={t('Integration guide')}
        >
          <div className='nocto-docs-nav-top'>
          <div className='nocto-docs-search'>
            <div className='nocto-docs-search-field'>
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
          </div>
          <button
            ref={tocCloseRef}
            type='button'
            className='nocto-docs-nav-close'
            aria-label={t('Close')}
            title={t('Close')}
            onClick={() => setTocOpen(false)}
          >
            <svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' aria-hidden='true'>
              <path d='M18 6 6 18M6 6l12 12' strokeLinecap='round' />
            </svg>
          </button>
          </div>
          <div
            className={`nocto-docs-scrollwrap${fade.up ? ' can-up' : ''}${fade.down ? ' can-down' : ''}`}
          >
          <div
            className='nocto-docs-scroll'
            ref={scrollRef}
            onScroll={updateFades}
          >
          {visibleGuides.length > 0 ? (
            <div className='nav-group'>
              <p>{t('Integration guide')}</p>
              {visibleGuides.map((section) => (
                <a
                  key={section.id}
                  href={docHrefFor(section.id)}
                  className={activeId === section.id ? 'is-active' : ''}
                  onClick={(event) => handleDocLinkClick(event, section.id)}
                >
                  <DocsNavIcon name={section.id} />
                  {t(section.label)}
                </a>
              ))}
            </div>
          ) : null}
          {visibleTools.length > 0 ? (
            <div className='nav-group'>
              <p>{t('Tools & Agent integration')}</p>
              {visibleTools.map((section) => (
                <a
                  key={section.id}
                  href={docHrefFor(section.id)}
                  className={activeId === section.id ? 'is-active' : ''}
                  onClick={(event) => handleDocLinkClick(event, section.id)}
                >
                  <DocsNavIcon name={section.id} />
                  {t(section.label)}
                </a>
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
                          <a
                            key={capability.public_id}
                            href={docHrefFor(capability.public_id)}
                            className={
                              activeId === capability.public_id
                                ? 'nocto-docs-cat-child is-active'
                                : 'nocto-docs-cat-child'
                            }
                            onClick={(event) =>
                              handleDocLinkClick(event, capability.public_id)
                            }
                          >
                            {capabilityDisplayName(capability, language)}
                          </a>
                        ))}
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
          ) : null}
          </div>
          </div>
        </nav>
        <div className='nocto-docs-main'>
          {queryResult.isLoading ? (
            <p className='nocto-catalog-status'>{t('Loading...')}</p>
          ) : null}
          {isCapabilityDoc ? null : (
            <p className='nocto-docs-crumb'>
              {t('API Docs')} / {docsCrumbLabel(isCapabilityDoc, isToolDoc, t)}
            </p>
          )}
          {isUnknownPathCapability ? (
            <NotFoundError />
          ) : activeCapability ? (
            <>
              <CapabilityDocPage
                capability={activeCapability}
                capabilities={capabilities}
                language={language}
                apiBaseUrl={apiBaseUrl}
                onSelect={selectDoc}
              />
              <DocsPager
                ids={docsOrder(capabilities)}
                activeId={activeId}
                hrefFor={docHrefFor}
                onLinkClick={handleDocLinkClick}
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
          {!activeCapability && !isUnknownPathCapability ? (
            <DocsPager
              ids={docsOrder(capabilities)}
              activeId={activeId}
              hrefFor={docHrefFor}
              onLinkClick={handleDocLinkClick}
            />
          ) : null}
        </div>
        {activeCapability ? (
          <CapabilityToc
            blocks={capabilityDocBlocks(activeCapability, capabilities, t)}
          />
        ) : null}
      </div>
    </NoctoContainer>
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
          'POST /v1/videos returns a task object. Save the id. Submitting a paid video capability is charged.'
        )}
      </p>
      <DocsExampleBlock
        title={t('Response example · JSON')}
        code={`{
  "id": "task_01a2b3c4d5e6f7g8h9i0j1k2l3m4n5o6",
  "object": "video",
  "model": "video-watermark-remove",
  "status": "queued",
  "progress": 0,
  "created_at": 1766900000,
  "seconds": null,
  "url": null,
  "error": null
}`}
      />
      <h3>{t('2. Poll task status')}</h3>
      <p>
        {t(
          'GET /v1/videos/{id} with Authorization: Bearer YOUR_API_KEY every 5-10 seconds until status is completed or failed. If status is failed, read error.code and error.message. progress is 0-100. seconds is a string. This poll is not a new paid submit.'
        )}
      </p>
      <DocsExampleBlock
        title={t('cURL · Poll task status')}
        code={videoPollCurl(props.apiBaseUrl)}
      />
      <DocsExampleBlock
        title={t('Response example · JSON')}
        code={`{
  "id": "task_01a2b3c4d5e6f7g8h9i0j1k2l3m4n5o6",
  "object": "video",
  "status": "failed",
  "progress": 100,
  "error": { "code": "generation_failed", "message": "The video task failed" }
}`}
      />
      <h3>{t('3. Download the result')}</h3>
      <p>
        {t(
          'GET /v1/videos/{id}/content with Authorization: Bearer YOUR_API_KEY downloads the file. If the task is not finished, the download is not ready. After expiry the task returns task_not_found. Result files are served through dl.noctoapi.com.'
        )}
      </p>
      <DocsExampleBlock
        title={t('cURL · Download the result')}
        code={videoDownloadCurl(props.apiBaseUrl)}
      />
      <div className='nocto-docs-retention-section'>
        <ResultRetentionNotice hours={hours} />
      </div>
      <p>
        {t(
          'The submit step is charged. Polling and download use the saved task ID and do not create a new task.'
        )}
      </p>
      <DocsCodeTabs
        title={t('Submit, wait, and download the result')}
        samples={videoLifecycleSamples(
          props.apiBaseUrl,
          props.capabilityId || 'video-watermark-remove'
        )}
      />
      <p>
        {t(
          'Callbacks and task cancellation are not currently supported. Poll to query the result.'
        )}
      </p>
      <AsyncTaskCallbackSlot />
    </article>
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
        <p>
          <Link to='/keys'>{t('Create a key')}</Link>
        </p>
        <p>
          {t(
            'A key can allow every capability or only selected public IDs. A blocked capability returns 403 capability_not_allowed. New keys are unlimited unless you set a spend limit. The create form starts a limited key at $10. A reached limit returns 402 key_limit_exceeded. An expired key returns 401. An IP allowlist returns 403 when the client IP is not listed.'
          )}
        </p>
        <p>
          {t(
            'If a key leaks, disable it in the console and create a new one. The old key stops working immediately.'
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
          title={t('cURL · Invalid API key')}
          code={invalidKeyCurl(props.apiBaseUrl)}
        />
        <DocsExampleBlock
          title={t('Response example · JSON')}
          code={`{
  "error": {
    "message": "Invalid API key",
    "type": "invalid_api_key",
    "code": "invalid_api_key",
    "param": "",
    "request_id": "202612291407479341187368268d9d60lKWEWdK"
  }
}`}
        />
        <p>
          {t(
            'error.code is the stable machine code. error.param names a missing field when known. error.request_id matches the x-nocto-request-id response header. Send that request ID when you contact support.'
          )}
        </p>
        <p>
          {t(
            'Every response includes the x-nocto-request-id header. Error messages follow Accept-Language. Supported values include zh-TW, zh-CN, en, es, fr, ru, ja, and vi. Other values fall back to English.'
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
                  <td>{renderInlineCode(t(row.meaning))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          {t(
            'If a request is rate limited, the API returns HTTP 429 with code rate_limit_exceeded and a Retry-After header in seconds. Wait that many seconds before retrying. Capability calls do not publish a fixed public quota; honor Retry-After when you receive 429.'
          )}
        </p>
        <p>
          {t(
            'Retry 429, 502, and 503 with backoff. Do not blindly resend a paid video submit after a timeout: poll the original task first, because a new submit is charged again. Sync image, audio, and translation calls should use a client timeout of at least 90 seconds.'
          )}
        </p>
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
        <p>
          {t(
            'The CLI needs Node.js 18 or newer. Install @nocto/cli, then run nocto login. Login asks for the API key and the base URL.'
          )}
        </p>
        <DocsExampleBlock
          title={t('Shell · Install and sign in to the CLI')}
          code={`npm install -g @nocto/cli
nocto login
nocto capabilities
nocto balance`}
        />
        <p>
          {t('Use {{baseUrl}} as the CLI base URL during login.', {
            baseUrl: props.apiBaseUrl,
          })}
        </p>
        <p>
          {t(
            'nocto run sends a paid capability call. Check the capability page for the price before you run it. After an async video task finishes, poll with the HTTP task ID; the CLI README states that audio-asr and audio-subtitles-auto cannot upload files.'
          )}
        </p>
        <DocsExampleBlock
          title={t('Shell · Run a capability')}
          code={`nocto run video-watermark-remove --data '{"video_url":"https://cdn.example.com/sample.mp4","resolution":"480p"}'`}
        />
        <DocsRepoLinks skill={false} />
      </article>
    )
  }
  if (props.id === 'agent-skill') {
    return (
      <article className='nocto-docs-article'>
        <h2>{t('Agent Skill')}</h2>
        <p>
          {t(
            'Download nocto-skill, then copy SKILL.md into the skills directory of Cursor, Claude Code, Codex, or OpenClaw. Cursor uses .cursor/skills/nocto-skill/SKILL.md. Claude Code uses .claude/skills/nocto-skill/SKILL.md.'
          )}
        </p>
        <DocsExampleBlock
          title={t('Shell · Export skill environment')}
          code={`export NOCTO_BASE_URL=${props.apiBaseUrl}
export NOCTO_API_KEY=YOUR_API_KEY`}
        />
        <p>
          {t(
            'Ask the assistant to list capabilities first, then run one public ID. Paid skill calls use the same billing as the HTTP API.'
          )}
        </p>
        <DocsRepoLinks cli={false} />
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
        <DocsExampleBlock
          title={t('JSON · MCP server config')}
          code={mcpConfig}
        />
        <p>
          {t(
            'In Cursor, add the JSON to ~/.cursor/mcp.json. In Claude Desktop, add it to the Claude desktop config file under mcpServers. The remote endpoint is {{url}}.',
            { url: mcpUrl }
          )}
        </p>
        <p>
          {t(
            'Tools: nocto_list_capabilities, nocto_get_balance, nocto_get_task, plus one tool per enabled capability public ID. MCP calls are billed the same way as HTTP. Audio file upload and video result download still need HTTP.'
          )}
        </p>
        <p>
          {t(
            'Ask the assistant to list available capabilities first.'
          )}
        </p>
        <DocsRepoLinks />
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
          'Sign up or sign in, create a key, then send a free request to {{url}} before calling a paid capability.',
          { url: props.apiBaseUrl }
        )}
      </p>
      <div className='nocto-docs-steps'>
        <article>
          <span>1</span>
          <div>
            <strong>
              <Link to='/keys'>{t('Sign in and create a key')}</Link>
            </strong>
            <p>
              {t(
                'Register or sign in, create a Nocto API key, and copy it immediately. The full key is shown only once.'
              )}
            </p>
          </div>
        </article>
        <article>
          <span>2</span>
          <div>
            <strong>
              <Link to='/wallet'>{t('Top up for paid capabilities')}</Link>
            </strong>
            <p>
              {t(
                'Add USD balance before paid calls. Free key, balance, and capability checks do not need a top-up.'
              )}
            </p>
          </div>
        </article>
        <article>
          <span>3</span>
          <div>
            <strong>
              <Link to='/capabilities'>{t('Verify the key, then pick a capability')}</Link>
            </strong>
            <p>
              {t(
                'Send the free GET /v1/key example below. After it succeeds, open a capability page and run a paid example only when you are ready to be charged.'
              )}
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
      <DocsExampleBlock
        title={t('Response example · JSON')}
        code={`{
  "object": "api_key",
  "name": "my-key",
  "status": "enabled",
  "created_at": 1798500000,
  "expires_at": null,
  "last_used_at": 1798503600,
  "limit": {
    "unlimited": false,
    "total_usd": 20,
    "used_usd": 1.25,
    "remaining_usd": 18.75
  },
  "capabilities": "all"
}`}
      />
      <p>
        <button
          type='button'
          className='nocto-docs-inline-link'
          onClick={() => props.onSelect('explore-capabilities')}
        >
          {t('Next: explore capabilities')}
        </button>
      </p>
    </article>
  )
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
      <DocsExampleBlock
        title={t('cURL · Check the current key')}
        code={accountGetCurl(props.apiBaseUrl, props.path)}
      />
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
          'These account endpoints are free. They return key status, account balance, and the capabilities this key can call.'
        )}
      </p>
      <h3>
        <code>GET /v1/key</code>
      </h3>
      <p>{t('Returns the current key name, status, spend limit, and allowed capabilities.')}</p>
      <DocsExampleBlock
        title={t('cURL · Check the current key')}
        code={accountGetCurl(props.apiBaseUrl, '/v1/key')}
      />
      <DocsExampleBlock
        title={t('Response example · JSON')}
        code={`{
  "object": "api_key",
  "name": "my-key",
  "status": "enabled",
  "created_at": 1798500000,
  "expires_at": null,
  "last_used_at": 1798503600,
  "limit": {
    "unlimited": false,
    "total_usd": 20,
    "used_usd": 1.25,
    "remaining_usd": 18.75
  },
  "capabilities": "all"
}`}
      />
      <DocsParameterTable
        responseFields={[
          { id: 'object', name: 'object', type: 'string', description: 'Always api_key', description_i18n: { en: 'Always api_key' } },
          { id: 'name', name: 'name', type: 'string', description: 'Key name', description_i18n: { en: 'Key name' } },
          { id: 'status', name: 'status', type: 'string', description: 'enabled or disabled', description_i18n: { en: 'enabled or disabled' } },
          { id: 'created_at', name: 'created_at', type: 'integer', description: 'Unix seconds (UTC)', description_i18n: { en: 'Unix seconds (UTC)' } },
          { id: 'expires_at', name: 'expires_at', type: 'integer | null', description: 'Unix seconds (UTC), or null if the key does not expire', description_i18n: { en: 'Unix seconds (UTC), or null if the key does not expire' } },
          { id: 'last_used_at', name: 'last_used_at', type: 'integer | null', description: 'Unix seconds (UTC), or null if never used', description_i18n: { en: 'Unix seconds (UTC), or null if never used' } },
          { id: 'limit.unlimited', name: 'limit.unlimited', type: 'boolean', description: 'True when the key has no spend limit', description_i18n: { en: 'True when the key has no spend limit' } },
          { id: 'limit.total_usd', name: 'limit.total_usd', type: 'number | null', description: 'Spend limit in USD. Null when unlimited', description_i18n: { en: 'Spend limit in USD. Null when unlimited' } },
          { id: 'limit.used_usd', name: 'limit.used_usd', type: 'number', description: 'Amount already used, in USD', description_i18n: { en: 'Amount already used, in USD' } },
          { id: 'limit.remaining_usd', name: 'limit.remaining_usd', type: 'number | null', description: 'Remaining limit in USD. Null when unlimited', description_i18n: { en: 'Remaining limit in USD. Null when unlimited' } },
          { id: 'capabilities', name: 'capabilities', type: 'string | array', description: '"all", or the public capability IDs this key may call', description_i18n: { en: '"all", or the public capability IDs this key may call' } },
        ]}
      />
      <h3>
        <code>GET /v1/balance</code>
      </h3>
      <p>{t('Returns the account balance available to spend, in USD.')}</p>
      <DocsExampleBlock
        title={t('cURL · Check account balance')}
        code={accountGetCurl(props.apiBaseUrl, '/v1/balance')}
      />
      <DocsExampleBlock
        title={t('Response example · JSON')}
        code={`{
  "object": "balance",
  "currency": "USD",
  "available_usd": 42.5
}`}
      />
      <DocsParameterTable
        responseFields={[
          { id: 'currency', name: 'currency', type: 'string', description: 'Always USD', description_i18n: { en: 'Always USD' } },
          { id: 'available_usd', name: 'available_usd', type: 'number', description: 'Account balance available in USD', description_i18n: { en: 'Account balance available in USD' } },
        ]}
      />
      <h3>
        <code>GET /v1/capabilities</code>
      </h3>
      <p>
        {t(
          'Returns the capabilities this key can call, limited to the key scope, with their prices.'
        )}
      </p>
      <DocsExampleBlock
        title={t('cURL · List callable capabilities')}
        code={accountGetCurl(props.apiBaseUrl, '/v1/capabilities')}
      />
      <DocsExampleBlock
        title={t('Response example · JSON')}
        code={`{
  "object": "list",
  "data": [
    {
      "id": "video-watermark-remove",
      "name": "Video watermark removal (full frame)",
      "category": "video",
      "mode": "async",
      "method": "POST",
      "endpoint": "/v1/videos",
      "billing": {
        "unit": "second",
        "tiers": [
          { "param": "resolution", "value": "480p", "price_usd": 0.16 }
        ]
      }
    }
  ]
}`}
      />
      <DocsParameterTable
        responseFields={[
          { id: 'data.id', name: 'data[].id', type: 'string', description: 'Public capability ID', description_i18n: { en: 'Public capability ID' } },
          { id: 'data.name', name: 'data[].name', type: 'string', description: 'Name localized by Accept-Language', description_i18n: { en: 'Name localized by Accept-Language' } },
          { id: 'data.category', name: 'data[].category', type: 'string', description: 'Capability category', description_i18n: { en: 'Capability category' } },
          { id: 'data.mode', name: 'data[].mode', type: 'string', description: 'sync or async', description_i18n: { en: 'sync or async' } },
          { id: 'data.method', name: 'data[].method', type: 'string', description: 'HTTP method', description_i18n: { en: 'HTTP method' } },
          { id: 'data.endpoint', name: 'data[].endpoint', type: 'string', description: 'HTTP path', description_i18n: { en: 'HTTP path' } },
          { id: 'billing.unit', name: 'billing.unit', type: 'string', description: 'Billing unit, such as second or call', description_i18n: { en: 'Billing unit, such as second or call' } },
          { id: 'billing.price_usd', name: 'billing.price_usd', type: 'number', description: 'USD per unit when there are no tiers', description_i18n: { en: 'USD per unit when there are no tiers' } },
          { id: 'billing.tiers', name: 'billing.tiers[]', type: 'array', description: 'Tier rows with param, value, and price_usd', description_i18n: { en: 'Tier rows with param, value, and price_usd' } },
        ]}
      />
      <p>
        {t(
          'GET /v1/models exists only for OpenAI SDK compatibility. Prefer GET /v1/capabilities for discovery. Most capabilities use their own request fields, so an OpenAI SDK chat example does not apply to video, image, audio, or moderation calls.'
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

function docsCrumbLabel(
  isCapabilityDoc: boolean,
  isToolDoc: boolean,
  t: (key: string) => string
): string {
  if (isCapabilityDoc) return t('Capability Endpoints')
  if (isToolDoc) return t('Tools & Agent integration')
  return t('Integration guide')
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

function docsOrder(capabilities: PublicCapability[]): string[] {
  return [
    ...ALL_COMMON_SECTIONS.map((item) => item.id),
    ...capabilities.map((item) => item.public_id),
  ]
}

function DocsPager(props: {
  ids: string[]
  activeId: string
  hrefFor: (id: string) => string
  onLinkClick: (event: MouseEvent<HTMLAnchorElement>, id: string) => void
}) {
  const { t } = useTranslation()
  const index = props.ids.indexOf(props.activeId)
  const prev = index > 0 ? props.ids[index - 1] : ''
  const next = index >= 0 && index < props.ids.length - 1 ? props.ids[index + 1] : ''
  if (!prev && !next) return null
  return (
    <div className='nocto-docs-pager'>
      {prev ? (
        <a
          href={props.hrefFor(prev)}
          onClick={(event) => props.onLinkClick(event, prev)}
        >
          {t('Previous chapter')}
        </a>
      ) : (
        <span />
      )}
      {next ? (
        <a
          href={props.hrefFor(next)}
          onClick={(event) => props.onLinkClick(event, next)}
        >
          {t('Next chapter')}
        </a>
      ) : (
        <span />
      )}
    </div>
  )
}
