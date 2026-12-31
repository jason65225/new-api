import type { CapabilityI18n, PublicCapability } from '@/features/capabilities/types'

import { capabilityLocaleKey } from './locale'

export type DocsLayoutLimit = {
  preset?: string
  label_i18n?: CapabilityI18n
  value_i18n?: CapabilityI18n
}

export type DocsLayoutFaq = {
  q_i18n?: CapabilityI18n
  a_i18n?: CapabilityI18n
}

export type DocsLayoutCompareRow = {
  key: string
  label_i18n?: CapabilityI18n
}

export type DocsLayout = {
  variant_group?: string
  variant_order?: number
  variant_label_i18n?: CapabilityI18n
  group_compare_rows?: DocsLayoutCompareRow[]
  compare_cells?: Record<string, CapabilityI18n>
  limits?: DocsLayoutLimit[]
  faq?: DocsLayoutFaq[]
}

export function parseDocsLayout(raw: unknown): DocsLayout {
  if (!raw) return {}
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (!trimmed) return {}
    try {
      return parseDocsLayout(JSON.parse(trimmed) as unknown)
    } catch {
      return {}
    }
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) return {}
  return raw as DocsLayout
}

export function docsLayoutText(
  values: CapabilityI18n | undefined,
  language?: string | null
): string {
  const map = values || {}
  const requested = capabilityLocaleKey(language)
  const order = [requested, 'en', 'zh-TW']
  for (const key of order) {
    const text = map[key as keyof CapabilityI18n]
    if (text?.trim()) return text.trim()
  }
  for (const text of Object.values(map)) {
    if (typeof text === 'string' && text.trim()) return text.trim()
  }
  return ''
}

export function publishedGroupMembers(
  capabilities: PublicCapability[],
  group: string
): PublicCapability[] {
  const members = capabilities.filter((item) => {
    const layout = parseDocsLayout(item.docs_layout)
    return (layout.variant_group || '').trim() === group
  })
  return members.sort((a, b) => {
    const left = parseDocsLayout(a.docs_layout)
    const right = parseDocsLayout(b.docs_layout)
    const orderDiff = (left.variant_order || 0) - (right.variant_order || 0)
    if (orderDiff !== 0) return orderDiff
    return a.public_id.localeCompare(b.public_id)
  })
}

export function groupCompareRows(
  members: PublicCapability[]
): DocsLayoutCompareRow[] {
  for (const member of members) {
    const rows = parseDocsLayout(member.docs_layout).group_compare_rows
    if (rows && rows.length > 0) return rows
  }
  return []
}

export const LIMIT_PRESET_KEYS: Record<string, string> = {
  input: 'Input',
  max_duration: 'Max duration',
  retention: 'Result retention',
  formats: 'Formats',
  timeout: 'Timeout',
}

const TIER_ORDER = ['480p', '720p', '1080p', '1440p', '2160p']

export function unionTierValues(members: PublicCapability[]): string[] {
  const seen = new Set<string>()
  for (const member of members) {
    for (const tier of member.tiers || []) {
      if (tier.value) seen.add(tier.value)
    }
  }
  const known = TIER_ORDER.filter((value) => seen.has(value))
  const extra = [...seen]
    .filter((value) => !TIER_ORDER.includes(value))
    .sort((a, b) => a.localeCompare(b))
  return [...known, ...extra]
}

export function memberTierPrice(
  member: PublicCapability,
  value: string
): number | null {
  const tier = (member.tiers || []).find(
    (item) => item.value.toLowerCase() === value.toLowerCase()
  )
  if (!tier) return null
  return tier.price_usd
}
