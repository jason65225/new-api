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
import { useTranslation } from 'react-i18next'

import { parseDocSchema } from '../lib/doc-schema'
import { parseI18nField } from '../lib/i18n-fields'
import { parseSkuPrices } from '../lib/sku-prices'
import type { CapabilityI18n } from '../types'

const LOCALES = ['zh-TW', 'zh-CN', 'en', 'es', 'fr', 'ru', 'ja', 'vi'] as const

export type DocsGateInput = {
  names: CapabilityI18n
  descriptions: CapabilityI18n
  docSchema: string
  isFree: boolean
  pricePerUnit: number
  inputPrice: number
  outputPrice: number
  skuPrices: string
  pricingTiers?: string
}

export type DocsGateResult = {
  complete: boolean
  missing: string[]
}

function hasAllLocales(values: CapabilityI18n): boolean {
  return LOCALES.every((locale) => Boolean(values[locale]?.trim()))
}

export function checkCapabilityDocsGate(input: DocsGateInput): DocsGateResult {
  const missing: string[] = []
  const parsed = parseDocSchema(input.docSchema)
  const schema = parsed.schema
  if (!hasAllLocales(input.names) || !hasAllLocales(input.descriptions)) {
    missing.push('purpose')
  }
  const hasPrice =
    input.isFree ||
    input.pricePerUnit > 0 ||
    input.inputPrice > 0 ||
    input.outputPrice > 0 ||
    parseSkuPrices(input.skuPrices, input.pricingTiers).length > 0
  if (!hasPrice) missing.push('price')
  const paramsOk =
    schema.parameters.length > 0 &&
    schema.parameters.every((parameter) =>
      hasAllLocales(parameter.description_i18n)
    )
  if (!paramsOk) missing.push('parameters')
  const limits = (schema.extra.input_limits_i18n || {}) as CapabilityI18n
  if (!hasAllLocales(limits)) missing.push('input_limits')
  if (!schema.example_request.trim()) missing.push('request_example')
  if (!schema.example_response.trim()) missing.push('response_example')
  const fieldsOk = schema.response_fields.every((field) =>
    hasAllLocales(field.description_i18n)
  )
  if (
    !hasAllLocales(schema.summary_i18n) ||
    !hasAllLocales(schema.notes_i18n) ||
    !fieldsOk
  ) {
    missing.push('locales')
  }
  return { complete: missing.length === 0, missing }
}

export function CapabilityDocsGate(props: { input: DocsGateInput }) {
  const { t } = useTranslation()
  const result = checkCapabilityDocsGate(props.input)
  const labels: Record<string, string> = {
    purpose: t('Purpose is missing in one or more locales'),
    price: t('Price is missing'),
    parameters: t('Parameter allowed values or defaults are incomplete'),
    input_limits: t('Input limits are missing'),
    request_example: t('Request example is missing'),
    response_example: t('Response example is missing'),
    locales: t('Docs text is missing in one or more of the 8 locales'),
  }
  return (
    <div className='nocto-docs-callout' style={{ marginTop: 12 }}>
      <strong>{t('Docs completeness check')}</strong>
      {result.complete ? (
        <p>{t('Docs are complete enough to enable this capability.')}</p>
      ) : (
        <ul>
          {result.missing.map((id) => (
            <li key={id}>{labels[id] || id}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function docsGateFromCapability(row: {
  name_i18n: string
  description_i18n: string
  doc_schema: string
  is_free: boolean
  price_per_unit: number
  input_price: number
  output_price: number
  sku_prices: string
  pricing_tiers?: string
}): DocsGateInput {
  return {
    names: parseI18nField(row.name_i18n),
    descriptions: parseI18nField(row.description_i18n),
    docSchema: row.doc_schema,
    isFree: row.is_free,
    pricePerUnit: row.price_per_unit,
    inputPrice: row.input_price,
    outputPrice: row.output_price,
    skuPrices: row.sku_prices,
    pricingTiers: row.pricing_tiers,
  }
}
