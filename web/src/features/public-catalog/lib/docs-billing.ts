import type { CapabilityDocSchema } from '@/features/capabilities/lib/doc-schema'
import type { PublicCapability } from '@/features/capabilities/types'

export function capabilityIsAsync(
  capability: PublicCapability,
  schema: CapabilityDocSchema
): boolean {
  return (
    capability.is_async ||
    capability.protocol_type === 'async_task' ||
    schema.execution_mode === 'async'
  )
}

export function billingTemplateLines(
  capability: PublicCapability,
  schema: CapabilityDocSchema,
  t: (key: string, opts?: Record<string, string>) => string
): string[] {
  if (capability.is_free) return [t('This capability is free.')]
  const asyncMode = capabilityIsAsync(capability, schema)
  const usd = t('Amounts are in USD. See usage logs for the actual charge.')
  if (capability.billing_mode === 'per_token') {
    return [t('Billed per token.'), usd]
  }
  if (asyncMode && capability.billing_mode === 'per_second') {
    const lines: string[] = []
    const tiers = (capability.tiers || []).map((tier) => tier.value).filter(Boolean)
    if (tiers.length > 0) {
      const param =
        capability.tiers?.[0]?.param || capability.sku_match_key || 'resolution'
      lines.push(
        t('The price depends on `{{param}}`: {{values}}.', {
          param,
          values: tiers.join('、'),
        })
      )
    }
    const hasSeconds = schema.parameters.some((item) => item.name === 'seconds')
    lines.push(
      hasSeconds
        ? t(
            'An estimated charge is held at submit (5 seconds if `seconds` is omitted), then settled on the actual output duration. Failed tasks are refunded in full.'
          )
        : t(
            'An estimated charge is held at submit, then settled on the actual output duration. Failed tasks are refunded in full.'
          )
    )
    lines.push(usd)
    return lines
  }
  if (asyncMode && capability.billing_mode === 'per_call') {
    return [
      t('Billed per call. Each submit counts as one call.'),
      t(
        'The charge is held at submit and settled when the task completes. Failed tasks are refunded in full.'
      ),
      usd,
    ]
  }
  if (!asyncMode && capability.billing_mode === 'per_second') {
    if (capability.public_id === 'audio-subtitles-translate') {
      return [t('Billed by subtitle timeline seconds. Charged only when the call succeeds.'), usd]
    }
    return [
      t(
        'Billed per second from the audio or video duration. Charged only when the call succeeds.'
      ),
      usd,
    ]
  }
  return [t('Billed per call. Charged only when the call succeeds.'), usd]
}
