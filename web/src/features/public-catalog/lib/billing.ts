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

export type CapabilityPriceSummary = {
  billingKey: string
  unitKey: string
  priceLabel: string
  skuLines: { label: string; priceLabel: string }[]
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
  if (capability.is_free) return 'Free'
  if (capability.billing_mode === 'per_second') return 'Per second'
  if (capability.billing_mode === 'per_token') return 'Per token'
  return 'Per call'
}

export function capabilityPriceSummary(
  capability: PublicCapability
): CapabilityPriceSummary {
  const skuPrices = parseSkuPrices(capability.sku_prices)
  const skuLines = skuPrices.map((sku) => ({
    label: sku.label?.trim() || sku.value,
    priceLabel: formatUsd(sku.price_per_unit),
  }))

  if (capability.is_free) {
    return {
      billingKey: 'Free',
      unitKey: 'Free',
      priceLabel: formatUsd(0),
      skuLines,
    }
  }

  if (capability.billing_mode === 'per_token') {
    return {
      billingKey: 'Per token',
      unitKey: '1M tokens',
      priceLabel: `${formatUsd(capability.input_price)} / ${formatUsd(capability.output_price)}`,
      skuLines,
    }
  }

  const unitKey = capability.billing_mode === 'per_second' ? 'second' : 'call'
  const basePrice =
    skuPrices.find((sku) => sku.is_default)?.price_per_unit ??
    skuPrices[0]?.price_per_unit ??
    capability.price_per_unit

  return {
    billingKey: billingModeKey(capability),
    unitKey,
    priceLabel: formatUsd(basePrice),
    skuLines,
  }
}

function formatUsd(amount: number): string {
  return formatBillingCurrencyFromUSD(amount)
}
