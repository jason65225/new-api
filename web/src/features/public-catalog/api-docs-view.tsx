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
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { PublicCapability } from '@/features/capabilities/types'
import { NoctoContainer } from '@/features/home/nocto/nocto-container'

import { CatalogHero } from './components/catalog-hero'
import { DocsCodePanel } from './components/docs-code-panel'
import { DocsParameterTable } from './components/docs-parameter-table'
import { usePublicCapabilities } from './hooks/use-public-capabilities'
import { capabilityPriceSummary } from './lib/billing'
import {
  capabilityDisplayDescription,
  capabilityDisplayName,
  categoryLabelKey,
  groupCapabilitiesByCategory,
} from './lib/catalog'
import { NOCTO_API_BASE_URL } from './lib/code-samples'
import { resolveCapabilityDocSchema } from './lib/doc-fallback'
import { localizedCapabilityText } from './lib/locale'

type ApiDocsViewProps = {
  capabilityId?: string
}

const COMMON_SECTIONS = [
  { id: 'quick-start', label: 'Quick Start' },
  { id: 'authentication', label: 'Authentication' },
  { id: 'async-task-polling', label: 'Async Task Polling' },
  { id: 'error-codes', label: 'Error Codes & Rate Limits' },
  { id: 'billing-rules', label: 'Billing Rules' },
] as const

const EMPTY_CAPABILITIES: PublicCapability[] = []

const DEFAULT_DOC_CAPABILITY: PublicCapability = {
  public_id: 'YOUR_CAPABILITY_ID',
  name: 'Nocto',
  description: '',
  name_i18n: {},
  description_i18n: {},
  category: 'llm',
  icon_url: '',
  cover_type: '',
  cover_url: '',
  endpoint_path: '/v1/chat/completions',
  http_method: 'POST',
  is_async: false,
  billing_mode: 'per_token',
  price_unit: 'token',
  price_per_unit: 0,
  input_price: 0,
  output_price: 0,
  pricing_tiers: {},
  sku_match_key: '',
  sku_prices: [],
  is_free: false,
  doc_schema: {},
  protocol_type: 'openai_standard',
}

export function ApiDocsView(props: ApiDocsViewProps) {
  const { t, i18n } = useTranslation()
  const queryResult = usePublicCapabilities()
  const capabilities = queryResult.data ?? EMPTY_CAPABILITIES
  const language = i18n.resolvedLanguage || i18n.language
  const groups = useMemo(
    () => groupCapabilitiesByCategory(capabilities),
    [capabilities]
  )
  const [clickedId, setClickedId] = useState('')
  const hashId =
    typeof window === 'undefined' ? '' : window.location.hash.replace(/^#/, '')
  const activeId =
    clickedId || props.capabilityId || hashId || COMMON_SECTIONS[0].id
  const activeCapability = capabilities.find(
    (item) => item.public_id === activeId
  )
  const exampleCapability = activeCapability ?? DEFAULT_DOC_CAPABILITY
  const exampleSchema = resolveCapabilityDocSchema(exampleCapability)

  useEffect(() => {
    if (!clickedId && !props.capabilityId && !hashId) return
    const node = document.querySelector(`#${CSS.escape(activeId)}`)
    node?.scrollIntoView({ block: 'start' })
  }, [activeId, capabilities.length, clickedId, hashId, props.capabilityId])

  return (
    <NoctoContainer className='nocto-docs-page'>
      <CatalogHero
        eyebrow={t('Developer Docs')}
        title={t('Developer')}
        accent={t('Docs keyword')}
        description={t(
          'White-label endpoints synced from the live capability catalog. Base URL: {{url}}',
          { url: NOCTO_API_BASE_URL }
        )}
        metrics={[
          {
            value: String(capabilities.length),
            label: t('Live catalog'),
          },
          {
            value: 'HTTPS',
            label: t('Base URL'),
          },
        ]}
      />
      <div className='nocto-docs-layout'>
        <nav className='nocto-docs-toc' aria-label={t('Common Specifications')}>
          <div className='nocto-docs-toc-head'>
            <span className='nocto-docs-toc-icon' aria-hidden='true'>
              <svg viewBox='0 0 24 24' width='16' height='16' fill='none'>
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
            <strong>{t('Developer Docs')}</strong>
          </div>
          <p>{t('Common Specifications')}</p>
          {COMMON_SECTIONS.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className={activeId === section.id ? 'is-active' : ''}
              onClick={() => setClickedId(section.id)}
            >
              {t(section.label)}
            </a>
          ))}
          <p>{t('Capability Endpoints')}</p>
          {groups.map((group) => (
            <div key={group.category} className='nocto-docs-toc-group'>
              <span className='nocto-docs-toc-badge'>
                {t(categoryLabelKey(group.category))}
              </span>
              {group.items.map((capability) => (
                <a
                  key={capability.public_id}
                  href={`#${capability.public_id}`}
                  className={
                    activeId === capability.public_id ? 'is-active' : ''
                  }
                  onClick={() => setClickedId(capability.public_id)}
                >
                  {capabilityDisplayName(capability, language)}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className='nocto-docs-main'>
          {queryResult.isLoading ? (
            <p className='nocto-catalog-status'>{t('Loading...')}</p>
          ) : null}
          <div className='nocto-docs-base-url'>
            <span>{t('Base URL')}</span>
            <code>{NOCTO_API_BASE_URL}</code>
          </div>
          <CommonDocSections />
          {capabilities.map((capability) => {
            const schema = resolveCapabilityDocSchema(capability)
            const price = capabilityPriceSummary(capability)
            return (
              <section
                key={capability.public_id}
                id={capability.public_id}
                className='nocto-docs-section'
              >
                <h2>{capabilityDisplayName(capability, language)}</h2>
                <p>{capabilityDisplayDescription(capability, language)}</p>
                <div className='nocto-docs-endpoint'>
                  <span className='nocto-docs-method'>{schema.method}</span>
                  <code>{schema.endpoint}</code>
                </div>
                <p>
                  {localizedCapabilityText(
                    schema.summary_i18n,
                    language,
                    schema.summary
                  )}
                </p>
                <p>
                  {schema.execution_mode === 'async'
                    ? t('This capability runs as an async task.')
                    : t('This capability returns a synchronous response.')}
                </p>
                <p>
                  {t(price.billingKey)}
                  {capability.is_free ? '' : ` · ${price.priceLabel}`}
                </p>
                <div className='nocto-docs-callout'>
                  {t(
                    'Use the request example below with this capability public ID.'
                  )}
                </div>
                <h3>{t('Request parameters')}</h3>
                <DocsParameterTable parameters={schema.parameters} />
                {schema.response_fields.length > 0 ? (
                  <>
                    <h3>{t('Response fields')}</h3>
                    <DocsParameterTable
                      responseFields={schema.response_fields}
                    />
                  </>
                ) : null}
                {schema.example_response ? (
                  <>
                    <h3>{t('Example response')}</h3>
                    <pre className='nocto-docs-example'>
                      <code>{schema.example_response}</code>
                    </pre>
                  </>
                ) : null}
              </section>
            )
          })}
          <DocsCodePanel
            schema={exampleSchema}
            publicId={exampleCapability.public_id}
          />
        </div>
      </div>
    </NoctoContainer>
  )
}

function CommonDocSections() {
  const { t } = useTranslation()
  return (
    <>
      <section id='quick-start' className='nocto-docs-section'>
        <h2>{t('Quick Start')}</h2>
        <div className='nocto-docs-steps'>
          <article>
            <strong>01</strong>
            <p>{t('Create a Nocto API key.')}</p>
          </article>
          <article>
            <strong>02</strong>
            <p>{t('Pick a capability public ID from the catalog.')}</p>
          </article>
          <article>
            <strong>03</strong>
            <p>
              {t('Send the request to {{url}} and read the example below.', {
                url: NOCTO_API_BASE_URL,
              })}
            </p>
          </article>
        </div>
        <div className='nocto-docs-callout'>
          {t(
            'Create a Nocto API key, pick a capability public ID, and send requests to {{url}}.',
            { url: NOCTO_API_BASE_URL }
          )}
        </div>
      </section>
      <section id='authentication' className='nocto-docs-section'>
        <h2>{t('Authentication')}</h2>
        <p>
          {t(
            'Send Authorization: Bearer YOUR_NOCTO_API_KEY on every request. Keep keys on the server.'
          )}
        </p>
      </section>
      <section id='async-task-polling' className='nocto-docs-section'>
        <h2>{t('Async Task Polling')}</h2>
        <p>
          {t(
            'Async capabilities return a task ID. Poll the task endpoint until the status is completed, then download the result.'
          )}
        </p>
      </section>
      <section id='error-codes' className='nocto-docs-section'>
        <h2>{t('Error Codes & Rate Limits')}</h2>
        <p>
          {t(
            'Invalid keys return 401. Missing capabilities return 404. Rate-limited requests return 429. Retry with backoff.'
          )}
        </p>
      </section>
      <section id='billing-rules' className='nocto-docs-section'>
        <h2>{t('Billing Rules')}</h2>
        <p>
          {t(
            'Each capability bills per call, per second, or per token using the published unit price. Free capabilities do not consume balance.'
          )}
        </p>
      </section>
    </>
  )
}
