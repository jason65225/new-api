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
import { useTranslation } from 'react-i18next'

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

const NOCTO_TABS: SettingsTab[] = [
  {
    label: 'API Base URL',
    match: '/system-settings/nocto/api-base-url',
    link: {
      to: '/system-settings/nocto/$section',
      params: { section: 'api-base-url' },
    },
  },
  {
    label: 'Contact',
    match: '/system-settings/nocto/contact',
    link: {
      to: '/system-settings/nocto/$section',
      params: { section: 'contact' },
    },
  },
  {
    label: 'Wallet recharge',
    match: '/system-settings/nocto/wallet',
    link: {
      to: '/system-settings/nocto/$section',
      params: { section: 'wallet' },
    },
  },
  {
    label: 'Brand and notices',
    match: '/system-settings/nocto/brand',
    link: {
      to: '/system-settings/nocto/$section',
      params: { section: 'brand' },
    },
  },
]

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

export function SettingsTabBar() {
  const { t } = useTranslation()
  const pathname = useLocation({ select: (location) => location.pathname })

  return (
    <div className='border-b border-white/10 bg-[#0b0d0f] px-4 pt-3 pb-2'>
      <div className='flex flex-col gap-2'>
        <TabRow tabs={NOCTO_TABS} pathname={pathname} t={t} />
        <TabRow tabs={NATIVE_TABS} pathname={pathname} t={t} />
      </div>
    </div>
  )
}

function TabRow(props: {
  tabs: SettingsTab[]
  pathname: string
  t: (key: string) => string
}) {
  return (
    <div className='flex flex-wrap gap-1.5'>
      {props.tabs.map((tab) => {
        const active = tabIsActive(props.pathname, tab)
        return (
          <Link
            key={tab.label}
            to={tab.link.to}
            params={tab.link.params}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors',
              active
                ? 'border-[rgba(255,107,26,0.45)] bg-[rgba(255,107,26,0.16)] text-[#ffb084]'
                : 'border-white/10 bg-white/[0.03] text-[#9ca3af] hover:border-white/20 hover:text-white'
            )}
          >
            {props.t(tab.label)}
          </Link>
        )
      })}
    </div>
  )
}
