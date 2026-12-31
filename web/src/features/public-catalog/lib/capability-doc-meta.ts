import type { PublicCapability } from '@/features/capabilities/types'
import { getStaticPageSeo } from '@/features/home/nocto/public-seo'
import { i18nToUrlLocale } from '@/lib/public-locale'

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

function stripMarkdownPlain(raw: string): string {
  return raw
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*_~#>]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function truncateChars(text: string, max: number, cjk: boolean): string {
  const chars = [...text]
  if (chars.length <= max) return text
  let cut = chars.slice(0, max).join('')
  if (!cjk) {
    const idx = cut.lastIndexOf(' ')
    if (idx > max / 2) cut = cut.slice(0, idx)
  }
  return cut.replace(/[ ,.;:\-—–|·、，。]+$/, '')
}

export function capabilityDocSeo(
  capability: PublicCapability,
  language: string,
  _docsTitle?: string
): { title: string; description: string; capabilityName: string } {
  const locale = i18nToUrlLocale(language)
  const cjk = locale === 'zh-TW' || locale === 'ja'
  const lc = getStaticPageSeo('docs', locale)
  let name = stripMarkdownPlain(capabilityDisplayName(capability, language))
  if (locale === 'zh-TW') name = name.replaceAll('模型', '能力')
  if (!name) name = capability.public_id

  let desc = stripMarkdownPlain(
    capabilityDisplayDescription(capability, language)
  )
  if (locale === 'zh-TW') desc = desc.replaceAll('模型', '能力')

  let title = `${name} — ${lc.capTitleSuffix}`
  const maxTitle = cjk ? 38 : 60
  if ([...title].length > maxTitle) {
    const avail = Math.max(12, maxTitle - [...' — NOCTO'].length)
    title = `${truncateChars(name, avail, cjk)} — NOCTO`
  }
  if (!cjk && [...title].length < 50) {
    const candidate = `${name} — ${lc.capTitleSuffix}`
    title =
      [...candidate].length < 50
        ? truncateChars(`${candidate} | AI Capability`, 60, false)
        : candidate
  }

  const minDesc = cjk ? 35 : 80
  const maxDesc = cjk ? 75 : 125
  if (!desc) desc = lc.capDescFallback
  if ([...desc].length < minDesc && !desc.includes(lc.capDescSuffix)) {
    const sep = cjk ? '' : ' '
    if (!desc.endsWith('.') && !desc.endsWith('。')) {
      desc += cjk ? '。' : '.'
    }
    desc = `${desc}${sep}${lc.capDescSuffix}`
  }
  if ([...desc].length > maxDesc) {
    desc = `${truncateChars(desc, maxDesc - 1, cjk)}${cjk ? '。' : '.'}`
  }

  return { title, description: desc, capabilityName: name }
}
