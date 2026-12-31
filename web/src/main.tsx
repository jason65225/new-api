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
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { StrictMode } from 'react'
import ReactDOM from 'react-dom/client'

import { NoctoIconSprite } from '@/components/nocto-icon'
import i18n, { ensureI18n } from '@/i18n/config'
import { installBuildMetadata } from '@/lib/build-metadata'
import {
  DEFAULT_FAVICON,
  DEFAULT_SYSTEM_NAME,
  isDefaultBrandLogo,
  localizedSystemName,
} from '@/lib/constants'
import { applyFaviconToDom } from '@/lib/dom-utils'
import '@/lib/dayjs'
import { initializeFrontendCache } from '@/lib/frontend-cache'
import { createAppQueryClient } from '@/lib/query-client'
import { readCachedStatus, statusQueryOptions } from '@/lib/status-query'
import { getNoctoRouteTitle } from '@/features/home/nocto/use-nocto-page-title'
import {
  i18nToUrlLocale,
  parsePublicLocalePath,
  rewritePublicInput,
  rewritePublicOutput,
  setPrivateLocaleProvider,
} from '@/lib/public-locale'

import { DirectionProvider } from './context/direction-provider'
import { FontProvider } from './context/font-provider'
import { ThemeProvider } from './context/theme-provider'
// Generated Routes
import { routeTree } from './routeTree.gen'

// Styles
import './styles/index.css'

// Ensure VChart theme is initialized before any chart mounts (prevents white default theme flash)
// VChart theme is driven by our ThemeProvider (html.light/html.dark) via per-chart `theme` prop.
initializeFrontendCache()
installBuildMetadata()

const queryClient = createAppQueryClient(() => {
  void router.navigate({ to: '/500' })
})

setPrivateLocaleProvider(() =>
  i18nToUrlLocale(i18n.resolvedLanguage || i18n.language)
)

// Create a new router instance
const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: 'intent',
  defaultPreloadStaleTime: 0,
  rewrite: {
    input: ({ url }) => rewritePublicInput(url),
    output: ({ url }) => rewritePublicOutput(url),
  },
})

// Register the router instance for type safety
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

// Render the app
const rootElement = document.querySelector<HTMLElement>('#root')
if (!rootElement) {
  throw new Error('Root element not found')
}
// Set document.title and favicon from cached status, then refresh from network
;(function initSystemBranding() {
  try {
    if (typeof window === 'undefined' || typeof document === 'undefined') return
    let configuredName = DEFAULT_SYSTEM_NAME
    const apply = (name: string) => {
      configuredName = name
      if (parsePublicLocalePath(window.location.pathname).isPublic) return
      const title =
        getNoctoRouteTitle() ||
        localizedSystemName(name, i18n.resolvedLanguage || i18n.language)
      document.title = title
      const metaTitle = document.querySelector(
        'meta[name="title"]'
      ) as HTMLMetaElement | null
      if (metaTitle) metaTitle.setAttribute('content', title)
    }
    i18n.on('languageChanged', () => apply(configuredName))
    // Cache-first
    const cached = readCachedStatus()
    if (cached?.system_name) apply(cached.system_name as string)
    else apply(DEFAULT_SYSTEM_NAME)
    if (cached?.logo && !isDefaultBrandLogo(cached.logo as string)) {
      applyFaviconToDom(cached.logo as string)
    } else {
      applyFaviconToDom(DEFAULT_FAVICON)
    }

    // Background refresh through the shared cache. This primes ['status']
    // before React mounts, so the root guard and every status consumer reuse
    // this one request instead of firing their own. `fetchStatus` owns the
    // localStorage write and the system-config store sync.
    queryClient
      .ensureQueryData(statusQueryOptions)
      .then((s) => {
        if (s?.system_name) apply(s.system_name as string)
        else apply(DEFAULT_SYSTEM_NAME)
        if (s?.logo && !isDefaultBrandLogo(s.logo as string)) {
          applyFaviconToDom(s.logo as string)
        } else {
          applyFaviconToDom(DEFAULT_FAVICON)
        }
      })
      .catch(() => {
        /* empty */
      })
  } catch {
    /* empty */
  }
})()
if (!rootElement.innerHTML) {
  const root = ReactDOM.createRoot(rootElement)
  void ensureI18n().then(() => root.render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <NoctoIconSprite />
        <ThemeProvider>
          <FontProvider>
            <DirectionProvider>
              <RouterProvider router={router} />
            </DirectionProvider>
          </FontProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </StrictMode>
  ))
}
