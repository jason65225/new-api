import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useStatus } from '@/hooks/use-status'

import { getDocsSeo, subscribeDocsSeo } from './docs-seo'
import { siteOrigin } from './site-origin'
import { getNoctoRouteTitle } from './use-nocto-page-title'

type PublicSeoProps = {
  title: string
  description: string
  path: string
  noindex?: boolean
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>
}

function upsertMeta(selector: string, attrs: Record<string, string>) {
  let el = document.head.querySelector(selector) as HTMLMetaElement | null
  if (!el) {
    el = document.createElement('meta')
    document.head.appendChild(el)
  }
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, value)
  }
}

function upsertLink(rel: string, href: string) {
  let el = document.head.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null
  if (!el) {
    el = document.createElement('link')
    el.rel = rel
    document.head.appendChild(el)
  }
  el.href = href
}

export function PublicSeo(props: PublicSeoProps) {
  const { i18n } = useTranslation()
  const { status } = useStatus()
  const [docsTick, setDocsTick] = useState(0)
  useEffect(() => subscribeDocsSeo(() => setDocsTick((value) => value + 1)), [])
  useEffect(() => {
    const origin = siteOrigin(status as Record<string, unknown> | undefined)
    const url = `${origin}${props.path}`
    const image = `${origin}/og-nocto.png`
    const docs = props.path.startsWith('/docs') ? getDocsSeo() : null
    const title = docs?.title || getNoctoRouteTitle() || props.title
    const description = docs?.description || props.description
    document.title = title
    upsertMeta('meta[name="description"]', {
      name: 'description',
      content: description,
    })
    upsertMeta('meta[property="og:title"]', {
      property: 'og:title',
      content: title,
    })
    upsertMeta('meta[property="og:description"]', {
      property: 'og:description',
      content: description,
    })
    upsertMeta('meta[property="og:url"]', { property: 'og:url', content: url })
    upsertMeta('meta[property="og:image"]', {
      property: 'og:image',
      content: image,
    })
    upsertMeta('meta[property="og:site_name"]', {
      property: 'og:site_name',
      content: 'Nocto',
    })
    upsertMeta('meta[name="twitter:card"]', {
      name: 'twitter:card',
      content: 'summary_large_image',
    })
    upsertMeta('meta[name="twitter:title"]', {
      name: 'twitter:title',
      content: title,
    })
    upsertMeta('meta[name="twitter:description"]', {
      name: 'twitter:description',
      content: description,
    })
    upsertMeta('meta[name="twitter:image"]', {
      name: 'twitter:image',
      content: image,
    })
    upsertMeta('meta[name="robots"]', {
      name: 'robots',
      content: props.noindex ? 'noindex,nofollow' : 'index,follow',
    })
    if (origin) upsertLink('canonical', url)
    const existing = document.querySelector('#nocto-jsonld')
    if (existing) existing.remove()
    if (props.jsonLd) {
      const script = document.createElement('script')
      script.id = 'nocto-jsonld'
      script.type = 'application/ld+json'
      script.textContent = JSON.stringify(props.jsonLd)
      document.head.appendChild(script)
    }
  }, [
    i18n.language,
    props.description,
    props.jsonLd,
    props.noindex,
    props.path,
    props.title,
    status,
    docsTick,
  ])
  return null
}
