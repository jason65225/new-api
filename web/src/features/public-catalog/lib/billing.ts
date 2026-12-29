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
import type {
  CapabilitySkuPrice,
  PublicCapability,
} from '@/features/capabilities/types'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'

export type CapabilityPriceStatus = 'free' | 'tbd' | 'priced'

export type CapabilitySkuLine = {
  value: string
  label: string
  price: number
  priceLabel: string
  isDefault: boolean
}

export type CapabilityPriceSummary = {
  billingKey: string
  unitKey: string
  priceLabel: string
  status: CapabilityPriceStatus
  skuLines: CapabilitySkuLine[]
  skuMatchKey: string
  hasDistinctSkuPrices: boolean
  minPriceLabel: string
  maxPriceLabel: string
}

function publicTierPrices(capability: PublicCapability): CapabilitySkuPrice[] {
  const skuPrices = parseSkuPrices(capability.sku_prices)
  if (skuPrices.length > 0) return skuPrices
  return (capability.tiers || [])
    .filter((tier) => tier?.value)
    .map((tier) => ({
      value: tier.value,
      label: tier.label,
      price_per_unit: tier.price_usd,
    }))
}

export function parseSkuPrices(
  raw: PublicCapability['sku_prices']
): CapabilitySkuPrice[] {
  if (!raw) return []
  if (Array.isArray(raw)) return raw.filter((item) => item?.value)
  if (typeof raw !== 'string' || !raw.trim()) return []
  try {
    const parsed = JSON.parse(raw) as CapabilitySkuPrice[]
    return Array.isArray(parsed) ? parsed.filter((item) => item?.value) : []
  } catch {
    return []
  }
}

export function billingModeKey(capability: PublicCapability): string {
  if (capability.is_free) return 'Capability free'
  if (capability.billing_mode === 'per_second') return 'Per second'
  if (capability.billing_mode === 'per_token') return 'Per token'
  return 'Per call'
}

export function capabilityPriceSummary(
  capability: PublicCapability
): CapabilityPriceSummary {
  const skuPrices = publicTierPrices(capability)
  const skuLines = skuPrices.map((sku) => ({
    value: sku.value,
    label: sku.label?.trim() || sku.value,
    price: sku.price_per_unit,
    priceLabel: formatUsd(sku.price_per_unit),
    isDefault: Boolean(sku.is_default),
  }))
  const unitKey = unitKeyFor(capability)
  const billingKey = billingModeKey(capability)
  const skuMatchKey =
    capability.sku_match_key?.trim() || capability.tiers?.[0]?.param || ''

  if (capability.is_free) {
    return {
      billingKey: 'Capability free',
      unitKey: 'Capability free',
      priceLabel: 'Capability free',
      status: 'free',
      skuLines,
      skuMatchKey,
      hasDistinctSkuPrices: false,
      minPriceLabel: '',
      maxPriceLabel: '',
    }
  }

  const positivePrices = collectPositivePrices(capability, skuPrices)
  if (positivePrices.length === 0) {
    return {
      billingKey,
      unitKey,
      priceLabel: 'Price TBD',
      status: 'tbd',
      skuLines,
      skuMatchKey,
      hasDistinctSkuPrices: false,
      minPriceLabel: '',
      maxPriceLabel: '',
    }
  }

  const minPrice = Math.min(...positivePrices)
  const maxPrice = Math.max(...positivePrices)
  const hasDistinctSkuPrices = minPrice !== maxPrice
  const priceLabel =
    capability.billing_mode === 'per_token'
      ? `${formatUsd(capability.input_price)} / ${formatUsd(capability.output_price)}`
      : formatUsd(minPrice)

  return {
    billingKey,
    unitKey,
    priceLabel,
    status: 'priced',
    skuLines,
    skuMatchKey,
    hasDistinctSkuPrices,
    minPriceLabel: formatUsd(minPrice),
    maxPriceLabel: formatUsd(maxPrice),
  }
}

export function capabilityCardPriceLabel(
  capability: PublicCapability,
  t: (key: string) => string
): string {
  const price = capabilityPriceSummary(capability)
  if (price.status === 'free') return t('Capability free')
  if (price.status === 'tbd') return t('Price TBD')
  if (capability.billing_mode === 'per_token') {
    return price.priceLabel
  }
  const amount = price.hasDistinctSkuPrices
    ? `${price.minPriceLabel}–${price.maxPriceLabel}`
    : price.priceLabel
  return `${amount} / ${t(price.unitKey)}`
}

function collectPositivePrices(
  capability: PublicCapability,
  skuPrices: CapabilitySkuPrice[]
): number[] {
  if (capability.billing_mode === 'per_token') {
    return [capability.input_price, capability.output_price].filter(
      (price) => price > 0
    )
  }
  if (skuPrices.length > 0) {
    return skuPrices
      .map((sku) => sku.price_per_unit)
      .filter((price) => price > 0)
  }
  return capability.price_per_unit > 0 ? [capability.price_per_unit] : []
}

function unitKeyFor(capability: PublicCapability): string {
  if (capability.billing_mode === 'per_second') return 'second'
  if (capability.billing_mode === 'per_token') return '1M tokens'
  return 'call'
}

function formatUsd(amount: number): string {
  return formatBillingCurrencyFromUSD(amount)
}
