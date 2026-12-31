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
export type CapabilityI18n = {
  'zh-CN'?: string
  'zh-TW'?: string
  en?: string
  es?: string
  fr?: string
  ru?: string
  ja?: string
  vi?: string
}

export type CapabilitySkuPrice = {
  id?: string
  value: string
  label?: string
  price_per_unit: number
  is_default?: boolean
}

export type Capability = {
  id: number
  public_id: string
  upstream_model: string
  channel_id: number
  protocol_type: string
  category: string
  endpoint_path: string
  http_method: string
  is_async: boolean
  name_i18n: string
  description_i18n: string
  doc_schema: string
  docs_layout?: string
  icon_url: string
  cover_type: string
  cover_url: string
  billing_mode: string
  price_unit: string
  price_per_unit: number
  input_price: number
  output_price: number
  pricing_tiers: string
  sku_match_key: string
  sku_prices: string
  is_free: boolean
  protocol_config: string
  enabled: boolean
  sort_order: number
  showcase_enabled?: boolean
  display_pattern?: string
}

export type ProtocolTemplate = {
  key: string
  name: string
  endpoint_path: string
  http_method: string
  is_async: boolean
  default_doc_schema: string
}

export type PublicCapability = {
  public_id: string
  name: string
  description: string
  name_i18n: CapabilityI18n
  description_i18n: CapabilityI18n
  category: string
  icon_url: string
  cover_type: string
  cover_url: string
  endpoint_path: string
  http_method: string
  is_async: boolean
  billing_mode: string
  price_unit: string
  price_per_unit: number
  input_price: number
  output_price: number
  pricing_tiers: Record<string, number> | string
  sku_match_key?: string
  sku_prices?: CapabilitySkuPrice[] | string
  tiers?: Array<{
    param: string
    value: string
    price_usd: number
    label?: string
  }>
  is_free: boolean
  doc_schema: unknown
  docs_layout?: unknown
  protocol_type: string
  showcase_enabled?: boolean
  display_pattern?: string
  showcase_samples?: PublicShowcaseSample[]
}

export type PublicShowcaseMedia = {
  role: string
  type: string
  url?: string
  text?: string
}

export type PublicShowcaseSample = {
  id: number
  title: string
  caption: string
  title_i18n?: Record<string, string>
  caption_i18n?: Record<string, string>
  inputs: PublicShowcaseMedia[]
  outputs: PublicShowcaseMedia[]
  poster_url?: string
  subtitle_tracks?: Array<{ language: string; text: string; speaker?: string }>
  response_snapshot?: unknown
  highlight_paths?: string[]
  request_params?: Record<string, unknown>
  charge_usd: number
  charge_formula?: string
  elapsed_ms?: number | null
}
