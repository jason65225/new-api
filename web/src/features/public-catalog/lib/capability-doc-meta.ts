import type { PublicCapability } from '@/features/capabilities/types'

import {
  capabilityDisplayDescription,
  capabilityDisplayName,
} from './catalog'
import { resolveCapabilityDocSchema } from './doc-fallback'
import { capabilityIsAsync } from './docs-billing'
import { parseDocsLayout, publishedGroupMembers } from './docs-layout'

export function capabilityDocBlocks(
  capability: PublicCapability,
  capabilities: PublicCapability[],
  t: (key: string) => string
): Array<{ id: string; label: string }> {
  const schema = resolveCapabilityDocSchema(capability)
  const layout = parseDocsLayout(capability.docs_layout)
  const group = (layout.variant_group || '').trim()
  const members = group ? publishedGroupMembers(capabilities, group) : []
  const items = [{ id: 'showcase', label: t('Showcase') }]
  if (members.length >= 2) items.push({ id: 'choose', label: t('How to choose') })
  items.push({ id: 'billing', label: t('Billing and limits') })
  if (capabilityIsAsync(capability, schema)) {
    items.push({ id: 'async', label: t('Async task') })
  }
  items.push({ id: 'params-sec', label: t('Request parameters') })
  items.push({ id: 'code', label: t('Sample code') })
  if (schema.response_fields.length > 0) {
    items.push({ id: 'response', label: t('Response fields') })
  }
  if ((layout.faq || []).length > 0) {
    items.push({ id: 'faq', label: t('Common questions') })
  }
  return items
}

export function capabilityDocSeo(
  capability: PublicCapability,
  language: string,
  docsTitle: string
): { title: string; description: string } {
  return {
    title: `${capabilityDisplayName(capability, language)} — ${docsTitle}`,
    description: capabilityDisplayDescription(capability, language),
  }
}
