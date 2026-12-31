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
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useStatus } from '@/hooks/use-status'
import {
  i18nToUrlLocale,
  localizePublicPath,
  PUBLIC_LOCALES,
  type PublicLocale,
} from '@/lib/public-locale'

import { getDocsSeo, subscribeDocsSeo } from './docs-seo'
import seoCopyData from './seo-copy.json'
import { siteOrigin } from './site-origin'

export type PublicSeoPageKey =
  | 'home'
  | 'capabilities'
  | 'docs'
  | 'pricing'
  | 'contact'
  | 'privacy'
  | 'terms'

type PublicSeoProps = {
  title?: string
  description?: string
  path: string
  pageKey?: PublicSeoPageKey
  noindex?: boolean
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>
}

function clearManagedSeoNodes() {
  for (const el of document.head.querySelectorAll('[data-nocto-seo]')) {
    el.remove()
  }
  for (const selector of [
    'meta[name="description"]',
    'meta[name="robots"]',
    'meta[property^="og:"]',
    'meta[name^="twitter:"]',
    'link[rel="canonical"]',
    'link[rel="alternate"][hreflang]',
    '#nocto-jsonld',
  ]) {
    for (const el of document.head.querySelectorAll(selector)) {
      el.remove()
    }
  }
}

function appendMeta(attrs: Record<string, string>) {
  const el = document.createElement('meta')
  el.setAttribute('data-nocto-seo', '1')
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, value)
  }
  document.head.appendChild(el)
}

function appendLink(attrs: Record<string, string>) {
  const el = document.createElement('link')
  el.setAttribute('data-nocto-seo', '1')
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, value)
  }
  document.head.appendChild(el)
}

export function getStaticPageSeo(
  pageKey: PublicSeoPageKey,
  locale: PublicLocale
) {
  const pages = seoCopyData.pages as Record<
    string,
    typeof seoCopyData.pages.en
  >
  const bundle = pages[locale] || seoCopyData.pages.en
  return {
    title: bundle[pageKey].title,
    description: bundle[pageKey].description,
    ogImageAlt: bundle.ogImageAlt,
    breadcrumbHome: bundle.breadcrumbHome,
    breadcrumbDocs: bundle.breadcrumbDocs,
    capTitleSuffix: bundle.capTitleSuffix,
    capDescSuffix: bundle.capDescSuffix,
    capDescFallback: bundle.capDescFallback,
  }
}

export function PublicSeo(props: PublicSeoProps) {
  const { i18n } = useTranslation()
  const { status } = useStatus()
  const [docsTick, setDocsTick] = useState(0)

  useEffect(
    () => subscribeDocsSeo(() => setDocsTick((value) => value + 1)),
    []
  )

  useEffect(() => {
    const locale = i18nToUrlLocale(i18n.resolvedLanguage || i18n.language)
    const origin = siteOrigin(status as Record<string, unknown> | undefined)

    clearManagedSeoNodes()

    if (props.noindex) {
      if (props.title) document.title = props.title
      appendMeta({ name: 'robots', content: 'noindex,nofollow' })
      return
    }

    document.documentElement.lang = locale
    const internalPath = (props.path.split(/[?#]/)[0] || '/').replace(
      /\/+$/,
      ''
    ) || '/'
    const docs = internalPath.startsWith('/docs') ? getDocsSeo() : null
    const staticBundle = props.pageKey
      ? getStaticPageSeo(props.pageKey, locale)
      : getStaticPageSeo('home', locale)

    const title = docs?.title || props.title || staticBundle.title
    const description =
      docs?.description || props.description || staticBundle.description
    const canonicalPath = localizePublicPath(internalPath, locale)
    const canonicalUrl = origin ? `${origin}${canonicalPath}` : canonicalPath
    const imageUrl = origin
      ? `${origin}${seoCopyData.ogImagePath}`
      : seoCopyData.ogImagePath
    const ogLocales = seoCopyData.ogLocales as Record<string, string>
    const ogLocale = ogLocales[locale] || 'en_US'

    document.title = title
    appendMeta({ name: 'description', content: description })
    appendMeta({ name: 'robots', content: 'index,follow' })
    if (origin) {
      appendLink({ rel: 'canonical', href: canonicalUrl })
      for (const alt of PUBLIC_LOCALES) {
        appendLink({
          rel: 'alternate',
          hreflang: alt,
          href: `${origin}${localizePublicPath(internalPath, alt)}`,
        })
      }
      appendLink({
        rel: 'alternate',
        hreflang: 'x-default',
        href: `${origin}${localizePublicPath(internalPath, 'en')}`,
      })
    }

    appendMeta({ property: 'og:type', content: 'website' })
    appendMeta({ property: 'og:site_name', content: seoCopyData.siteName })
    appendMeta({ property: 'og:title', content: title })
    appendMeta({ property: 'og:description', content: description })
    appendMeta({ property: 'og:url', content: canonicalUrl })
    appendMeta({ property: 'og:locale', content: ogLocale })
    for (const alt of PUBLIC_LOCALES) {
      if (alt === locale) continue
      const altOg = ogLocales[alt]
      if (altOg) {
        appendMeta({ property: 'og:locale:alternate', content: altOg })
      }
    }
    appendMeta({ property: 'og:image', content: imageUrl })
    appendMeta({
      property: 'og:image:width',
      content: String(seoCopyData.ogImageWidth),
    })
    appendMeta({
      property: 'og:image:height',
      content: String(seoCopyData.ogImageHeight),
    })
    appendMeta({ property: 'og:image:type', content: 'image/png' })
    appendMeta({ property: 'og:image:alt', content: staticBundle.ogImageAlt })

    appendMeta({ name: 'twitter:card', content: 'summary_large_image' })
    appendMeta({ name: 'twitter:title', content: title })
    appendMeta({ name: 'twitter:description', content: description })
    appendMeta({ name: 'twitter:image', content: imageUrl })
    appendMeta({ name: 'twitter:image:alt', content: staticBundle.ogImageAlt })

    if (origin) {
      const graph: Array<Record<string, unknown>> = [
        {
          '@type': 'Organization',
          '@id': `${origin}/#organization`,
          name: seoCopyData.siteName,
          url: origin,
          logo: {
            '@type': 'ImageObject',
            url: `${origin}/logo.png`,
          },
        },
        {
          '@type': 'WebSite',
          '@id': `${origin}/#website`,
          name: seoCopyData.siteName,
          url: origin,
          inLanguage: [...PUBLIC_LOCALES],
          publisher: { '@id': `${origin}/#organization` },
        },
      ]
      if (internalPath === '/docs' || internalPath.startsWith('/docs/')) {
        const items: Array<Record<string, unknown>> = [
          {
            '@type': 'ListItem',
            position: 1,
            name: staticBundle.breadcrumbHome,
            item: `${origin}${localizePublicPath('/', locale)}`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: staticBundle.breadcrumbDocs,
            item: `${origin}${localizePublicPath('/docs', locale)}`,
          },
        ]
        if (internalPath.startsWith('/docs/') && docs?.capabilityName) {
          items.push({
            '@type': 'ListItem',
            position: 3,
            name: docs.capabilityName,
            item: canonicalUrl,
          })
        }
        graph.push({
          '@type': 'BreadcrumbList',
          itemListElement: items,
        })
      }
      const script = document.createElement('script')
      script.id = 'nocto-jsonld'
      script.setAttribute('data-nocto-seo', '1')
      script.type = 'application/ld+json'
      script.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': graph,
      })
      document.head.appendChild(script)
    }
  }, [
    i18n.language,
    i18n.resolvedLanguage,
    props.description,
    props.noindex,
    props.pageKey,
    props.path,
    props.title,
    status,
    docsTick,
  ])

  return null
}
