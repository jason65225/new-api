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
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { getAuthSectionNavItems } from '@/features/system-settings/auth/section-registry.tsx'
import { getBillingSectionNavItems } from '@/features/system-settings/billing/section-registry.tsx'
import { getContentSectionNavItems } from '@/features/system-settings/content/section-registry.tsx'
import { getModelsSectionNavItems } from '@/features/system-settings/models/section-registry.tsx'
import { getOperationsSectionNavItems } from '@/features/system-settings/operations/section-registry.tsx'
import { getPolicySectionNavItems } from '@/features/system-settings/request-policies/section-registry'
import { getSecuritySectionNavItems } from '@/features/system-settings/security/section-registry.tsx'
import { getSiteSectionNavItems } from '@/features/system-settings/site/section-registry.tsx'

import './settings-tab-bar.css'

type SettingsTab = {
  label: string
  match: string
  exclude?: string[]
  link:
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

function revealActive(container: HTMLElement | null) {
  if (!container) return
  const active = container.querySelector('[aria-current="page"]')
  if (!(active instanceof HTMLElement)) return
  const containerRect = container.getBoundingClientRect()
  const activeRect = active.getBoundingClientRect()
  if (activeRect.left < containerRect.left) {
    container.scrollLeft -= containerRect.left - activeRect.left + 12
  } else if (activeRect.right > containerRect.right) {
    container.scrollLeft += activeRect.right - containerRect.right + 12
  }
}

export function SettingsTabBar() {
  const { t, i18n } = useTranslation()
  const pathname = useLocation({ select: (location) => location.pathname })
  const activeNative = NATIVE_TABS.find((tab) => tabIsActive(pathname, tab))
  const sectionItems = activeNative ? nativeSectionItems(activeNative, t) : []
  const primaryRef = useRef<HTMLElement | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const [fade, setFade] = useState({ left: false, right: false })
  const [overflow, setOverflow] = useState(false)

  useEffect(() => {
    const nav = primaryRef.current
    const wrap = wrapRef.current
    if (!nav || !wrap) return

    const updateFade = () => {
      const hasOverflow = nav.scrollWidth > nav.clientWidth + 1
      setOverflow(hasOverflow)
      setFade({
        left: hasOverflow && nav.scrollLeft > 1,
        right:
          hasOverflow && nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 1,
      })
    }

    const onWheel = (event: WheelEvent) => {
      if (nav.scrollWidth <= nav.clientWidth + 1) return
      const delta =
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
          ? event.deltaX
          : event.deltaY
      const before = nav.scrollLeft
      nav.scrollLeft += delta
      if (nav.scrollLeft !== before) event.preventDefault()
    }

    revealActive(nav)
    updateFade()
    nav.addEventListener('scroll', updateFade, { passive: true })
    nav.addEventListener('wheel', onWheel, { passive: false })
    const observer = new ResizeObserver(updateFade)
    observer.observe(nav)
    observer.observe(wrap)
    window.addEventListener('resize', updateFade)
    return () => {
      nav.removeEventListener('scroll', updateFade)
      nav.removeEventListener('wheel', onWheel)
      observer.disconnect()
      window.removeEventListener('resize', updateFade)
    }
  }, [pathname, i18n.language])

  return (
    <div className='bg-[#0b0d0f] px-4 pt-3'>
      <div ref={wrapRef} className='settings-primary-wrap'>
        <div
          className='settings-primary-scroll'
          data-fade-left={fade.left ? 'true' : 'false'}
          data-fade-right={fade.right ? 'true' : 'false'}
        >
        <nav
          ref={primaryRef}
          aria-label={t('System Settings')}
          className='settings-primary-nav'
        >
          {NATIVE_TABS.map((tab) => {
            const active = tabIsActive(pathname, tab)
            return (
              <Link
                key={tab.match}
                to={tab.link.to}
                params={tab.link.params}
                aria-current={active ? 'page' : undefined}
                className='settings-primary-tab'
              >
                {t(tab.label)}
              </Link>
            )
          })}
        </nav>
        </div>
        {overflow ? (
          <div className='settings-primary-arrows'>
            <button
              type='button'
              className='settings-primary-arrow'
              aria-label={t('Previous categories')}
              disabled={!fade.left}
              onClick={() => {
                const nav = primaryRef.current
                if (!nav) return
                nav.scrollBy({ left: -nav.clientWidth, behavior: 'smooth' })
              }}
            >
              <svg viewBox='0 0 24 24' aria-hidden='true'>
                <path d='m15 18-6-6 6-6' />
              </svg>
            </button>
            <button
              type='button'
              className='settings-primary-arrow'
              aria-label={t('Next categories')}
              disabled={!fade.right}
              onClick={() => {
                const nav = primaryRef.current
                if (!nav) return
                nav.scrollBy({ left: nav.clientWidth, behavior: 'smooth' })
              }}
            >
              <svg viewBox='0 0 24 24' aria-hidden='true'>
                <path d='m9 18 6-6-6-6' />
              </svg>
            </button>
          </div>
        ) : null}
      </div>
      {sectionItems.length > 0 ? (
        <div className='settings-secondary-row'>
          <nav
            aria-label={t('Settings sections')}
            className='settings-secondary-nav'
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
                  className='settings-secondary-tab'
                >
                  {item.title}
                </Link>
              )
            })}
          </nav>
        </div>
      ) : null}
    </div>
  )
}
