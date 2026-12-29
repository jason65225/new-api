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
import type { PublicCapability } from '@/features/capabilities/types'

import { localizedCapabilityText } from './locale'
import { sanitizePublicText } from './sanitize'

export const CATEGORY_LABEL_KEYS: Record<string, string> = {
  llm: 'LLM',
  moderation: 'Moderation',
  video: 'Video',
  image: 'Image',
  audio: 'Audio',
  digital_human: 'Digital human',
  other: 'Other',
}

const HOMEPAGE_CATEGORY_ALIASES: Record<
  string,
  { categories: string[]; keywords: string[] }
> = {
  moderation: { categories: ['moderation'], keywords: ['moderation'] },
  watermark: {
    categories: ['video', 'image'],
    keywords: ['watermark', '浮水印', '水印'],
  },
  upscale: { categories: ['video', 'image'], keywords: ['upscale', '放大'] },
  subtitle: {
    categories: ['video', 'audio'],
    keywords: ['subtitle', '字幕'],
  },
  voice: { categories: ['audio'], keywords: ['audio', 'asr', 'voice', '語音'] },
  llm: { categories: ['llm'], keywords: ['llm', 'chat'] },
}

export function capabilityDisplayName(
  capability: PublicCapability,
  language?: string | null
): string {
  return sanitizePublicText(
    localizedCapabilityText(
      capability.name_i18n,
      language,
      capability.name || capability.public_id
    ),
    language
  )
}

export function capabilityDisplayDescription(
  capability: PublicCapability,
  language?: string | null
): string {
  return sanitizePublicText(
    localizedCapabilityText(
      capability.description_i18n,
      language,
      capability.description
    ),
    language
  )
}

export function categoryLabelKey(category: string): string {
  return CATEGORY_LABEL_KEYS[category] || category
}

export function uniqueCapabilityCategories(
  capabilities: PublicCapability[]
): string[] {
  const seen = new Set<string>()
  const categories: string[] = []
  for (const capability of capabilities) {
    const category = capability.category?.trim()
    if (!category || seen.has(category)) continue
    seen.add(category)
    categories.push(category)
  }
  return categories
}

export function matchesCapabilityCategory(
  capability: PublicCapability,
  category: string | undefined,
  language?: string | null
): boolean {
  if (!category || category === 'all') return true
  if (capability.category === category) return true
  const alias = HOMEPAGE_CATEGORY_ALIASES[category]
  if (!alias) return false
  if (alias.categories.includes(capability.category)) {
    if (alias.keywords.length === 0) return true
    const haystack = [
      capability.public_id,
      capability.category,
      capabilityDisplayName(capability, language),
      capabilityDisplayDescription(capability, language),
    ]
      .join(' ')
      .toLowerCase()
    return alias.keywords.some((keyword) =>
      haystack.includes(keyword.toLowerCase())
    )
  }
  return false
}

export function matchesCapabilitySearch(
  capability: PublicCapability,
  query: string,
  language?: string | null
): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  const haystack = [
    capability.public_id,
    capability.category,
    capabilityDisplayName(capability, language),
    capabilityDisplayDescription(capability, language),
  ]
    .join(' ')
    .toLowerCase()
  return haystack.includes(needle)
}

export function filterPublicCapabilities(
  capabilities: PublicCapability[],
  options: {
    category?: string
    query?: string
    language?: string | null
  }
): PublicCapability[] {
  return capabilities.filter(
    (capability) =>
      matchesCapabilityCategory(
        capability,
        options.category,
        options.language
      ) &&
      matchesCapabilitySearch(capability, options.query || '', options.language)
  )
}

export function groupCapabilitiesByCategory(
  capabilities: PublicCapability[]
): { category: string; items: PublicCapability[] }[] {
  const groups: { category: string; items: PublicCapability[] }[] = []
  for (const capability of capabilities) {
    const category = capability.category || 'other'
    const existing = groups.find((group) => group.category === category)
    if (existing) {
      existing.items.push(capability)
      continue
    }
    groups.push({ category, items: [capability] })
  }
  return groups
}
