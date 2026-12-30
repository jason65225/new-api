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
import { useRouterState } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { NoctoAnnouncementBar } from './nocto-announcement'
import { PublicSeo } from './public-seo'
import { siteOrigin } from './site-origin'
import { useStatus } from '@/hooks/use-status'
import { NoctoFooter } from './nocto-footer'
import { NoctoHeader } from './nocto-header'
import { WingSolid } from './nocto-visuals'

type NoctoPublicLayoutProps = {
  children: ReactNode
}

export function NoctoPublicLayout(props: NoctoPublicLayoutProps) {
  const { t } = useTranslation()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const search = useRouterState({ select: (state) => state.location.searchStr })
  const { status } = useStatus()
  const origin = siteOrigin(status as Record<string, unknown> | undefined)
  const seo = publicSeoForPath(pathname, search, t)
  return (
    <div
      className='nocto-public nocto-subpage'
      style={{
        minHeight: '100vh',
        background: '#0B0D0F',
        color: '#F5F7FA',
        fontFamily:
          "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', 'Noto Sans', 'PingFang SC', 'Noto Sans SC', 'Noto Sans TC', 'Microsoft YaHei', sans-serif",
        position: 'relative',
        overflowX: 'clip',
      }}
    >
      <PublicSeo
        title={seo.title}
        description={seo.description}
        path={`${pathname}${search || ''}`}
        jsonLd={seo.jsonLd(origin)}
      />
      <div className='ambient nocto-subpage-ambient' aria-hidden='true' />
      <div className='nocto-subpage-wing' aria-hidden='true'>
        <WingSolid fill='#ffffff' />
      </div>
      <NoctoAnnouncementBar />
      <NoctoHeader forceSolid />
      <main className='nocto-subpage-main'>{props.children}</main>
      <NoctoFooter />
    </div>
  )
}

function publicSeoForPath(
  pathname: string,
  search: string,
  t: (key: string) => string
) {
  if (pathname.startsWith('/docs')) {
    const capability = new URLSearchParams(search.replace(/^\?/, '')).get('capability')
    return {
      title: capability ? `${capability} — Nocto` : `${t('API Docs')} — Nocto`,
      description: t('Nocto API documentation for published capabilities.'),
      jsonLd: (origin: string) => ({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Nocto', item: origin || '/' },
          { '@type': 'ListItem', position: 2, name: t('API Docs'), item: `${origin}/docs` },
        ],
      }),
    }
  }
  if (pathname.startsWith('/capabilities')) {
    return {
      title: `${t('Capabilities')} — Nocto`,
      description: t('Browse published Nocto capabilities.'),
      jsonLd: () => undefined,
    }
  }
  if (pathname.startsWith('/pricing')) {
    return {
      title: `${t('Pricing')} — Nocto`,
      description: t('Public unit prices for Nocto capabilities.'),
      jsonLd: () => undefined,
    }
  }
  if (pathname.startsWith('/contact')) {
    return {
      title: `${t('Contact')} — Nocto`,
      description: t('Contact Nocto.'),
      jsonLd: () => undefined,
    }
  }
  if (pathname.startsWith('/privacy') || pathname.startsWith('/terms')) {
    return {
      title: `${pathname.startsWith('/privacy') ? t('Privacy') : t('Terms')} — Nocto`,
      description: t('Nocto legal information.'),
      jsonLd: () => undefined,
    }
  }
  return {
    title: 'Nocto',
    description: t('Unified AI capability gateway.'),
    jsonLd: () => undefined,
  }
}
