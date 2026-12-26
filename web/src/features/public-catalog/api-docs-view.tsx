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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { PublicCapability } from '@/features/capabilities/types'
import { NoctoContainer } from '@/features/home/nocto/nocto-container'

import { CatalogHero } from './components/catalog-hero'
import { DocsCodePanel } from './components/docs-code-panel'
import { DocsNavIcon } from './components/docs-icons'
import { DocsParameterTable } from './components/docs-parameter-table'
import { usePublicCapabilities } from './hooks/use-public-capabilities'
import { capabilityPriceSummary } from './lib/billing'
import {
  capabilityDisplayDescription,
  capabilityDisplayName,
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
  const [clickedId, setClickedId] = useState('')
  const hashId =
    typeof window === 'undefined' ? '' : window.location.hash.replace(/^#/, '')
  const requestedId =
    clickedId || props.capabilityId || hashId || COMMON_SECTIONS[0].id
  const activeCapability = capabilities.find(
    (item) => item.public_id === requestedId
  )
  const activeCommon = COMMON_SECTIONS.find((item) => item.id === requestedId)
  const activeId =
    activeCapability || activeCommon ? requestedId : COMMON_SECTIONS[0].id
  const exampleCapability =
    activeCapability ?? capabilities[0] ?? DEFAULT_DOC_CAPABILITY
  const exampleSchema = resolveCapabilityDocSchema(exampleCapability)
  const isCapabilityDoc = Boolean(activeCapability)

  const selectDoc = (id: string) => {
    setClickedId(id)
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `#${id}`)
    }
  }

  return (
    <NoctoContainer className='nocto-docs-page'>
      <CatalogHero
        eyebrow={t('API Docs')}
        title={t('Nocto API')}
        accent={t('Docs keyword')}
        description={t(
          'Unified API conventions and capability integration notes. Examples import directly into Postman.'
        )}
      >
        <div className='nocto-docs-base-url'>
          <span>{t('Base URL')}</span>
          <code>{NOCTO_API_BASE_URL}</code>
        </div>
      </CatalogHero>
      <div className='nocto-docs-layout'>
        <nav className='nocto-docs-toc' aria-label={t('Common Specifications')}>
          <div className='nocto-docs-toc-head'>
            <span className='nocto-docs-toc-icon' aria-hidden='true'>
              <DocsNavIcon name='quick-start' />
            </span>
            <div>
              <strong>Nocto API</strong>
              <span className='nocto-docs-toc-meta'>v1 · REST</span>
            </div>
          </div>
          <p>{t('Common Specifications')}</p>
          {COMMON_SECTIONS.map((section) => (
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
          <p>{t('Capability Endpoints')}</p>
          {capabilities.map((capability) => (
            <button
              key={capability.public_id}
              type='button'
              className={activeId === capability.public_id ? 'is-active' : ''}
              onClick={() => selectDoc(capability.public_id)}
            >
              <DocsNavIcon name={capability.category || 'llm'} />
              {capabilityDisplayName(capability, language)}
            </button>
          ))}
        </nav>
        <div className='nocto-docs-main'>
          {queryResult.isLoading ? (
            <p className='nocto-catalog-status'>{t('Loading...')}</p>
          ) : null}
          <p className='nocto-docs-crumb'>
            {t('API Docs')} /{' '}
            {isCapabilityDoc
              ? t('Capability Endpoints')
              : t('Common Specifications')}
          </p>
          {activeCapability ? (
            <CapabilityDoc capability={activeCapability} language={language} />
          ) : (
            <CommonDocSection id={activeId} />
          )}
          <DocsCodePanel
            schema={exampleSchema}
            publicId={exampleCapability.public_id}
          />
        </div>
      </div>
    </NoctoContainer>
  )
}

function CapabilityDoc(props: {
  capability: PublicCapability
  language: string
}) {
  const { t } = useTranslation()
  const schema = resolveCapabilityDocSchema(props.capability)
  const price = capabilityPriceSummary(props.capability)
  return (
    <article className='nocto-docs-article'>
      <div className='nocto-docs-title-row'>
        <h2>{capabilityDisplayName(props.capability, props.language)}</h2>
        <span className='nocto-cap-badge'>
          {t(price.billingKey)}
          {props.capability.is_free ? '' : ` · ${price.priceLabel}`}
        </span>
      </div>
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
          <pre className='nocto-docs-example'>
            <code>{schema.example_response}</code>
          </pre>
        </>
      ) : null}
    </article>
  )
}

function CommonDocSection(props: { id: string }) {
  const { t } = useTranslation()
  if (props.id === 'authentication') {
    return (
      <article className='nocto-docs-article'>
        <h2>{t('Authentication')}</h2>
        <p>
          {t(
            'Send Authorization: Bearer YOUR_NOCTO_API_KEY on every request. Keep keys on the server.'
          )}
        </p>
      </article>
    )
  }
  if (props.id === 'async-task-polling') {
    return (
      <article className='nocto-docs-article'>
        <h2>{t('Async Task Polling')}</h2>
        <p>
          {t(
            'Async capabilities return a task ID. Poll the task endpoint until the status is completed, then download the result.'
          )}
        </p>
      </article>
    )
  }
  if (props.id === 'error-codes') {
    return (
      <article className='nocto-docs-article'>
        <h2>{t('Error Codes & Rate Limits')}</h2>
        <p>
          {t(
            'Invalid keys return 401. Missing capabilities return 404. Rate-limited requests return 429. Retry with backoff.'
          )}
        </p>
      </article>
    )
  }
  if (props.id === 'billing-rules') {
    return (
      <article className='nocto-docs-article'>
        <h2>{t('Billing Rules')}</h2>
        <p>
          {t(
            'Each capability bills per call, per second, or per token using the published unit price. Free capabilities do not consume balance.'
          )}
        </p>
      </article>
    )
  }
  return (
    <article className='nocto-docs-article'>
      <h2>{t('Quick Start')}</h2>
      <p>
        {t(
          'Create a Nocto API key, pick a capability public ID, and send requests to {{url}}.',
          { url: NOCTO_API_BASE_URL }
        )}
      </p>
      <div className='nocto-docs-steps'>
        <article>
          <span>1</span>
          <div>
            <strong>{t('Create an API key')}</strong>
            <p>{t('Create a Nocto API key.')}</p>
          </div>
        </article>
        <article>
          <span>2</span>
          <div>
            <strong>{t('Choose a public ID')}</strong>
            <p>{t('Pick a capability public ID from the catalog.')}</p>
          </div>
        </article>
        <article>
          <span>3</span>
          <div>
            <strong>{t('Send a request')}</strong>
            <p>
              {t('Send the request to {{url}} and read the example below.', {
                url: NOCTO_API_BASE_URL,
              })}
            </p>
          </div>
        </article>
      </div>
      <div className='nocto-docs-callout'>
        {t('The example below can be imported directly into Postman.')}
      </div>
    </article>
  )
}
