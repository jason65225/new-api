import type {
  PublicCapability,
  PublicShowcaseSample,
} from '@/features/capabilities/types'

import { capabilityPriceSummary } from './billing'

export type DisplayPattern = 'P1' | 'P2' | 'P3' | 'P4' | 'P5'

export function capabilityDisplayPattern(
  capability: PublicCapability
): DisplayPattern {
  const raw = (capability.display_pattern || '').toUpperCase()
  if (raw === 'P1' || raw === 'P2' || raw === 'P3' || raw === 'P4' || raw === 'P5') {
    return raw
  }
  if (capability.public_id.includes('watermark-remove')) return 'P1'
  if (
    capability.public_id === 'video-upscale' ||
    capability.public_id === 'video-subtitle-render'
  ) {
    return 'P1'
  }
  if (capability.public_id.startsWith('audio-')) return 'P4'
  if (capability.public_id.includes('moderation')) return 'P5'
  return 'P5'
}

export function publishedShowcaseSamples(
  capability: PublicCapability
): PublicShowcaseSample[] {
  if (!capability.showcase_enabled) return []
  return capability.showcase_samples || []
}

export function featuredPriceLine(
  capability: PublicCapability,
  t: (key: string, opts?: Record<string, string>) => string
): string {
  const price = capabilityPriceSummary(capability)
  if (price.status === 'free') return t('Capability free')
  if (price.status === 'tbd') return t('Price TBD')
  if (capability.billing_mode === 'per_second') {
    return t('Billed per second from {{price}}', { price: price.minPriceLabel })
  }
  if (capability.billing_mode === 'per_token') {
    return price.priceLabel
  }
  return t('Billed per call {{price}}', { price: price.priceLabel })
}

export function featuredMetaRest(
  capability: PublicCapability,
  t: (key: string) => string
): string {
  const price = capabilityPriceSummary(capability)
  const parts: string[] = []
  if (capability.billing_mode === 'per_second') parts.push(t('Per second'))
  else if (capability.billing_mode === 'per_token') parts.push(t('Per token'))
  else parts.push(t('Per call'))
  const tiers = price.skuLines.map((sku) => sku.label || sku.value).filter(Boolean)
  if (tiers.length > 0) parts.push(tiers.join(' · '))
  return parts.join(' · ')
}

export function docsPriceRow(
  capability: PublicCapability,
  t: (key: string) => string
): Array<{ label: string; price: string; unit: string }> {
  const price = capabilityPriceSummary(capability)
  if (price.status !== 'priced') return []
  if (price.skuLines.length > 0) {
    return price.skuLines.map((sku) => ({
      label: sku.label || sku.value,
      price: sku.priceLabel,
      unit: t(price.unitKey),
    }))
  }
  return [
    {
      label: '',
      price: price.priceLabel,
      unit: t(price.unitKey),
    },
  ]
}

export function showcaseCurl(
  apiBaseUrl: string,
  capability: PublicCapability,
  sample: PublicShowcaseSample
): string {
  const path = capability.endpoint_path || '/v1'
  const url = `${apiBaseUrl.replace(/\/$/, '')}${path}`
  const body = JSON.stringify(sample.request_params || { model: capability.public_id }, null, 2).replaceAll(
    "'",
    "'\\''"
  )
  return `curl --location '${url}' \\\n  --header 'Authorization: Bearer YOUR_API_KEY' \\\n  --header 'Content-Type: application/json' \\\n  --data '${body}'`
}

export function chargeFormula(sample: PublicShowcaseSample): string {
  if (sample.charge_formula) return sample.charge_formula
  return ''
}
