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

import { LanguageSuggestionBanner } from './language-suggestion'
import { NoctoAnnouncementBar } from './nocto-announcement'
import { NoctoFooter } from './nocto-footer'
import { NoctoHeader } from './nocto-header'
import { WingSolid } from './nocto-visuals'
import { PublicSeo, type PublicSeoPageKey } from './public-seo'

type NoctoPublicLayoutProps = {
  children: ReactNode
}

function pageKeyForPath(pathname: string): PublicSeoPageKey {
  if (pathname === '/docs' || pathname.startsWith('/docs/')) return 'docs'
  if (pathname === '/capabilities' || pathname.startsWith('/capabilities/')) {
    return 'capabilities'
  }
  if (pathname === '/pricing' || pathname.startsWith('/pricing/')) {
    return 'pricing'
  }
  if (pathname === '/contact' || pathname.startsWith('/contact/')) {
    return 'contact'
  }
  if (pathname === '/privacy' || pathname.startsWith('/privacy/')) {
    return 'privacy'
  }
  if (pathname === '/terms' || pathname.startsWith('/terms/')) {
    return 'terms'
  }
  return 'home'
}

export function NoctoPublicLayout(props: NoctoPublicLayoutProps) {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const isConsoleAlias = pathname.startsWith('/console/')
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
        path={pathname}
        pageKey={pageKeyForPath(pathname)}
        noindex={isConsoleAlias}
      />
      <div className='ambient nocto-subpage-ambient' aria-hidden='true' />
      <div className='nocto-subpage-wing' aria-hidden='true'>
        <WingSolid fill='#ffffff' />
      </div>
      <NoctoAnnouncementBar />
      {!isConsoleAlias ? <LanguageSuggestionBanner /> : null}
      <NoctoHeader forceSolid />
      <main className='nocto-subpage-main'>{props.children}</main>
      <NoctoFooter />
    </div>
  )
}
