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

import { CopyButton } from '@/components/copy-button'
import type { CapabilityDocSchema } from '@/features/capabilities/lib/doc-schema'
import type { PublicCapability } from '@/features/capabilities/types'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'

import { capabilityPriceSummary } from '../lib/billing'
import {
  capabilityCodeSample,
  capabilityRequiresMultipart,
  type DocsCodeLang,
} from '../lib/code-samples'

type DocsCodePanelProps = {
  schema: CapabilityDocSchema
  publicId: string
  baseUrl: string
  capability?: PublicCapability
}

const LANGS: { id: DocsCodeLang; label: string }[] = [
  { id: 'curl', label: 'cURL' },
  { id: 'python', label: 'Python' },
  { id: 'node', label: 'Node.js' },
  { id: 'go', label: 'Go' },
  { id: 'java', label: 'Java' },
]

export function DocsCodePanel(props: DocsCodePanelProps) {
  const { t, i18n } = useTranslation()
  const [lang, setLang] = useState<DocsCodeLang>('curl')
  const [uploadMode, setUploadMode] = useState(false)
  const language = i18n.resolvedLanguage || i18n.language
  const multipart = capabilityRequiresMultipart(props.schema)
  const allowUploadSwitch = props.schema.endpoint === '/v1/images/edits'
  const code = capabilityCodeSample(
    lang,
    props.schema,
    props.publicId,
    props.baseUrl,
    props.capability,
    language,
    allowUploadSwitch ? uploadMode : multipart
  )
  const title = `${LANGS.find((item) => item.id === lang)?.label || 'cURL'} · ${t('Send a request')}`
  const chargeNote = paidExampleNote(props.capability, t)

  return (
    <section className='nocto-docs-code'>
      <h3>{t('Request example')}</h3>
      {chargeNote ? <p className='nocto-docs-charge-note'>{chargeNote}</p> : null}
      {allowUploadSwitch ? (
        <div className='nocto-docs-code-lang' style={{ marginBottom: 10 }}>
          <button
            type='button'
            className={uploadMode ? '' : 'is-active'}
            onClick={() => setUploadMode(false)}
          >
            {t('JSON URL')}
          </button>
          <button
            type='button'
            className={uploadMode ? 'is-active' : ''}
            onClick={() => setUploadMode(true)}
          >
            {t('File upload')}
          </button>
        </div>
      ) : null}
      <div className='nocto-docs-code-card'>
        <div className='nocto-docs-code-tabs'>
          <span className='nocto-docs-code-title' title={title}>
            {title}
          </span>
          <div className='nocto-docs-code-lang'>
            {LANGS.map((item) => (
              <button
                key={item.id}
                type='button'
                className={lang === item.id ? 'is-active' : ''}
                onClick={() => setLang(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <CopyButton
            value={code}
            size='sm'
            variant='outline'
            className='nocto-copy-btn'
            notify
            successMessage={t('Copied')}
            aria-label={t('Copy')}
            copiedChildren={t('Copied')}
          >
            {t('Copy')}
          </CopyButton>
        </div>
        <pre className='nocto-docs-code-body'>
          <code>{code}</code>
        </pre>
        <div className='nocto-docs-code-foot'>
          {lang === 'curl' ? <span>{t('Postman importable')}</span> : <span />}
          <span>
            {multipart || (allowUploadSwitch && uploadMode)
              ? t('HTTPS · multipart/form-data')
              : t('HTTPS · JSON')}
          </span>
        </div>
      </div>
    </section>
  )
}

function paidExampleNote(
  capability: PublicCapability | undefined,
  t: (key: string, options?: Record<string, unknown>) => string
): string {
  if (!capability || capability.is_free) return ''
  const price = capabilityPriceSummary(capability)
  if (price.status !== 'priced') return ''
  const defaultTier =
    price.skuLines.find((sku) => sku.isDefault) || price.skuLines[0]
  const unitPrice = defaultTier?.price || capability.price_per_unit
  if (capability.billing_mode === 'per_second' && unitPrice > 0) {
    const resolution = defaultTier?.value || '480p'
    return t(
      'This request is charged: {{resolution}} {{price}}/second, about {{estimate}} for a 5-second clip. Replace the sample URL before running it.',
      {
        resolution,
        price: formatBillingCurrencyFromUSD(unitPrice),
        estimate: formatBillingCurrencyFromUSD(unitPrice * 5),
      }
    )
  }
  if (unitPrice > 0) {
    return t('This request is charged: {{price}} per call. Replace sample inputs before running it.', {
      price: formatBillingCurrencyFromUSD(unitPrice),
    })
  }
  return t('This request is charged. Check the billing notes above before running it.')
}
