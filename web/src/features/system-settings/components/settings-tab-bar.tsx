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
import { Link, useLocation } from '@tanstack/react-router'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'

import { getAuthSectionNavItems } from '@/features/system-settings/auth/section-registry.tsx'
import { getBillingSectionNavItems } from '@/features/system-settings/billing/section-registry.tsx'
import { getContentSectionNavItems } from '@/features/system-settings/content/section-registry.tsx'
import { getModelsSectionNavItems } from '@/features/system-settings/models/section-registry.tsx'
import { getNoctoSectionNavItems } from '@/features/system-settings/nocto/section-registry.tsx'
import { getOperationsSectionNavItems } from '@/features/system-settings/operations/section-registry.tsx'
import { getPolicySectionNavItems } from '@/features/system-settings/request-policies/section-registry'
import { getSecuritySectionNavItems } from '@/features/system-settings/security/section-registry.tsx'
import { getSiteSectionNavItems } from '@/features/system-settings/site/section-registry.tsx'
import { cn } from '@/lib/utils'

type SettingsTab = {
  label: string
  match: string
  exclude?: string[]
  link:
    | {
        to: '/system-settings/nocto/$section'
        params: { section: string }
      }
    | {
        to: '/system-settings/site/$section'
        params: { section: string }
      }
    | {
        to: '/system-settings/auth/$section'
        params: { section: string }
      }
    | {
        to: '/system-settings/billing/$section'
        params: { section: string }
      }
    | {
        to: '/system-settings/operations/$section'
        params: { section: string }
      }
    | {
        to: '/system-settings/security/$section'
        params: { section: string }
      }
    | {
        to: '/system-settings/models/$section'
        params: { section: string }
      }
    | {
        to: '/system-settings/request-policies/$section'
        params: { section: string }
      }
    | {
        to: '/system-settings/content/$section'
        params: { section: string }
      }
}

const OPERATIONS_INTEGRATION_SECTIONS = new Set(['email', 'worker'])
const OPERATIONS_MAINTENANCE_SECTIONS = new Set(['update-checker'])

function noctoTabsFromRegistry(t: TFunction): SettingsTab[] {
  return getNoctoSectionNavItems(t).map((item) => {
    const section = item.url.split('/').at(-1) ?? 'api-base-url'
    return {
      label: item.title,
      match: item.url,
      link: {
        to: '/system-settings/nocto/$section',
        params: { section },
      },
    }
  })
}

const NATIVE_TABS: SettingsTab[] = [
  {
    label: 'General settings',
    match: '/system-settings/site',
    link: {
      to: '/system-settings/site/$section',
      params: { section: 'system-info' },
    },
  },
  {
    label: 'Login and authentication',
    match: '/system-settings/auth',
    link: {
      to: '/system-settings/auth/$section',
      params: { section: 'basic-auth' },
    },
  },
  {
    label: 'Payment and billing',
    match: '/system-settings/billing',
    link: {
      to: '/system-settings/billing/$section',
      params: { section: 'payment' },
    },
  },
  {
    label: 'Operations settings',
    match: '/system-settings/operations',
    exclude: [
      '/system-settings/operations/email',
      '/system-settings/operations/worker',
      '/system-settings/operations/update-checker',
    ],
    link: {
      to: '/system-settings/operations/$section',
      params: { section: 'behavior' },
    },
  },
  {
    label: 'Security and rate limits',
    match: '/system-settings/security',
    link: {
      to: '/system-settings/security/$section',
      params: { section: 'rate-limit' },
    },
  },
  {
    label: 'Third-party integrations',
    match: '/system-settings/operations/email',
    link: {
      to: '/system-settings/operations/$section',
      params: { section: 'email' },
    },
  },
  {
    label: 'System maintenance',
    match: '/system-settings/operations/update-checker',
    link: {
      to: '/system-settings/operations/$section',
      params: { section: 'update-checker' },
    },
  },
  {
    label: 'Models',
    match: '/system-settings/models',
    link: {
      to: '/system-settings/models/$section',
      params: { section: 'global' },
    },
  },
  {
    label: 'Request policies',
    match: '/system-settings/request-policies',
    link: {
      to: '/system-settings/request-policies/$section',
      params: { section: 'routing' },
    },
  },
  {
    label: 'Console Content',
    match: '/system-settings/content',
    link: {
      to: '/system-settings/content/$section',
      params: { section: 'dashboard' },
    },
  },
]

function tabIsActive(pathname: string, tab: SettingsTab): boolean {
  if (tab.exclude?.some((prefix) => pathname.startsWith(prefix))) {
    return false
  }
  if (tab.match === '/system-settings/operations/email') {
    return (
      pathname.startsWith('/system-settings/operations/email') ||
      pathname.startsWith('/system-settings/operations/worker')
    )
  }
  return pathname === tab.match || pathname.startsWith(`${tab.match}/`)
}

function sectionIdFromUrl(url: string): string {
  return url.split('/').at(-1) ?? ''
}

function nativeSectionItems(
  tab: SettingsTab,
  t: TFunction
): { title: string; url: string }[] {
  if (tab.match.startsWith('/system-settings/site')) {
    return getSiteSectionNavItems(t)
  }
  if (tab.match.startsWith('/system-settings/auth')) {
    return getAuthSectionNavItems(t)
  }
  if (tab.match.startsWith('/system-settings/billing')) {
    return getBillingSectionNavItems(t)
  }
  if (tab.match.startsWith('/system-settings/security')) {
    return getSecuritySectionNavItems(t)
  }
  if (tab.match.startsWith('/system-settings/models')) {
    return getModelsSectionNavItems(t)
  }
  if (tab.match.startsWith('/system-settings/request-policies')) {
    return getPolicySectionNavItems(t)
  }
  if (tab.match.startsWith('/system-settings/content')) {
    return getContentSectionNavItems(t)
  }
  const operations = getOperationsSectionNavItems(t)
  if (tab.label === 'Third-party integrations') {
    return operations.filter((item) =>
      OPERATIONS_INTEGRATION_SECTIONS.has(sectionIdFromUrl(item.url))
    )
  }
  if (tab.label === 'System maintenance') {
    return operations.filter((item) =>
      OPERATIONS_MAINTENANCE_SECTIONS.has(sectionIdFromUrl(item.url))
    )
  }
  if (tab.label === 'Operations settings') {
    return operations.filter((item) => {
      const id = sectionIdFromUrl(item.url)
      return (
        !OPERATIONS_INTEGRATION_SECTIONS.has(id) &&
        !OPERATIONS_MAINTENANCE_SECTIONS.has(id)
      )
    })
  }
  return []
}

function nativeSectionLink(url: string): SettingsTab['link'] | null {
  const parts = url.split('/').filter(Boolean)
  const tab = parts[1]
  const section = parts[2]
  if (!tab || !section) return null
  switch (tab) {
    case 'site':
      return { to: '/system-settings/site/$section', params: { section } }
    case 'auth':
      return { to: '/system-settings/auth/$section', params: { section } }
    case 'billing':
      return { to: '/system-settings/billing/$section', params: { section } }
    case 'operations':
      return {
        to: '/system-settings/operations/$section',
        params: { section },
      }
    case 'security':
      return { to: '/system-settings/security/$section', params: { section } }
    case 'models':
      return { to: '/system-settings/models/$section', params: { section } }
    case 'request-policies':
      return {
        to: '/system-settings/request-policies/$section',
        params: { section },
      }
    case 'content':
      return { to: '/system-settings/content/$section', params: { section } }
    default:
      return null
  }
}

export function SettingsTabBar() {
  const { t } = useTranslation()
  const pathname = useLocation({ select: (location) => location.pathname })
  const noctoTabs = noctoTabsFromRegistry(t)
  const activeNative = NATIVE_TABS.find((tab) => tabIsActive(pathname, tab))
  const sectionItems = activeNative
    ? nativeSectionItems(activeNative, t)
    : []

  return (
    <div className='border-b border-white/10 bg-[#0b0d0f] px-4 pt-3 pb-2'>
      <div className='flex flex-col gap-2'>
        <TabRow tabs={noctoTabs} pathname={pathname} t={t} translate={false} />
        <TabRow tabs={NATIVE_TABS} pathname={pathname} t={t} />
        {sectionItems.length > 1 ? (
          <nav
            aria-label={t('Settings sections')}
            className='flex flex-wrap gap-1.5'
          >
            {sectionItems.map((item) => {
              const link = nativeSectionLink(item.url)
              if (!link) return null
              const active =
                pathname === item.url || pathname.startsWith(`${item.url}/`)
              return (
                <Link
                  key={item.url}
                  to={link.to}
                  params={link.params}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'rounded-full border px-3 py-1 text-xs font-medium whitespace-normal transition-colors',
                    active
                      ? 'border-[rgba(255,107,26,0.45)] bg-[rgba(255,107,26,0.16)] text-[#ffb084]'
                      : 'border-white/10 bg-white/[0.03] text-[#9ca3af] hover:border-white/20 hover:text-white'
                  )}
                >
                  {item.title}
                </Link>
              )
            })}
          </nav>
        ) : null}
      </div>
    </div>
  )
}

function TabRow(props: {
  tabs: SettingsTab[]
  pathname: string
  t: (key: string) => string
  translate?: boolean
}) {
  return (
    <div className='flex flex-wrap gap-1.5'>
      {props.tabs.map((tab) => {
        const active = tabIsActive(props.pathname, tab)
        return (
          <Link
            key={tab.match}
            to={tab.link.to}
            params={tab.link.params}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-medium whitespace-normal transition-colors',
              active
                ? 'border-[rgba(255,107,26,0.45)] bg-[rgba(255,107,26,0.16)] text-[#ffb084]'
                : 'border-white/10 bg-white/[0.03] text-[#9ca3af] hover:border-white/20 hover:text-white'
            )}
          >
            {props.translate === false ? tab.label : props.t(tab.label)}
          </Link>
        )
      })}
    </div>
  )
}
