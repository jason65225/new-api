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
import { Link, useLocation, useNavigate, useRouterState } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { SignOutDialog } from '@/components/sign-out-dialog'
import { NoctoAnnouncementBar } from '@/features/home/nocto/nocto-announcement'
import { NoctoBrandLockup } from '@/features/home/nocto/nocto-brand-lockup'
import { getApiKeys } from '@/features/keys/api'
import {
  interfaceLanguageOptionsForRole,
  publicInterfaceLanguage,
} from '@/i18n/languages'
import { api, getSelf } from '@/lib/api'
import { formatQuota } from '@/lib/format'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

import {
  IconAdmin,
  IconCapabilities,
  IconChannels,
  IconDashboard,
  IconKeys,
  IconLogs,
  IconStatement,
  IconMedia,
  IconOverview,
  IconPlugins,
  IconRedeem,
  IconSettings,
  IconSubscriptions,
  IconSystem,
  IconUsers,
  IconWallet,
} from './icons'
import './nocto-console.css'

const USER_NAV = [
  { to: '/dashboard', label: 'Overview', icon: IconOverview },
  { to: '/keys', label: 'API Keys', icon: IconKeys },
  { to: '/wallet', label: 'Wallet & Recharge', icon: IconWallet },
  { to: '/usage-logs', label: 'Usage Logs', icon: IconLogs },
  { to: '/statements', label: 'Statements', icon: IconStatement },
  { to: '/profile', label: 'Settings', icon: IconSettings },
] as const

const ADMIN_GROUPS = [
  {
    label: 'Capability & supply',
    items: [
      { to: '/capability-management', label: 'Capability Management', icon: IconCapabilities },
      { to: '/channels', label: 'Upstream channels', icon: IconChannels },
      { to: '/media', label: 'Media Library', icon: IconMedia },
      { to: '/task-plugins', label: 'Plugin management', icon: IconPlugins, minRole: ROLE.SUPER_ADMIN },
    ],
  },
  {
    label: 'Users & finance',
    items: [
      { to: '/users', label: 'User management', icon: IconUsers },
      { to: '/redemption-codes', label: 'Redemption Codes', icon: IconRedeem },
      { to: '/subscriptions', label: 'Subscription management', icon: IconSubscriptions },
      { to: '/statement-disputes', label: 'Statement disputes', icon: IconStatement },
    ],
  },
  {
    label: 'Monitoring & logs',
    items: [
      { to: '/dashboard/models', label: 'Dashboard', icon: IconDashboard },
      { to: '/usage-logs/common', label: 'Common Logs', icon: IconLogs },
      { to: '/usage-logs/task', label: 'Task Logs', icon: IconLogs },
      { to: '/usage-logs/audit', label: 'Audit Logs', icon: IconLogs },
    ],
  },
  {
    label: 'System & security',
    items: [
      { to: '/system-settings/nocto', label: 'System Settings', icon: IconSettings, minRole: ROLE.SUPER_ADMIN },
      { to: '/security', label: 'Security & Access', icon: IconAdmin },
      { to: '/request-processing', label: 'Request processing', icon: IconSystem, minRole: ROLE.SUPER_ADMIN },
      { to: '/system-info', label: 'System Info', icon: IconSystem, minRole: ROLE.SUPER_ADMIN },
    ],
  },
] as const

const USER_PATHS = new Set([
  '/dashboard',
  '/dashboard/',
  '/dashboard/overview',
  '/keys',
  '/wallet',
  '/usage-logs',
  '/usage-logs/',
  '/usage-logs/task',
  '/usage-logs/audit',
  '/dashboard/models',
  '/statements',
  '/statements/',
  '/profile',
])

function crumbForPath(pathname: string, t: (key: string) => string): string {
  if (pathname.startsWith('/keys')) return t('API Keys')
  if (pathname.startsWith('/wallet')) return t('Wallet & Recharge')
  if (pathname.startsWith('/usage-logs')) return t('Usage Logs')
  if (pathname.startsWith('/statements')) return t('Statements')
  if (pathname.startsWith('/profile')) return t('Settings')
  if (pathname.startsWith('/dashboard')) {
    return t('Overview')
  }
  return t('Admin')
}

type NoctoConsoleLayoutProps = {
  children?: React.ReactNode
}

export function NoctoConsoleLayout(props: NoctoConsoleLayoutProps) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const pathname = useLocation({ select: (location) => location.pathname })
  const routePending = useRouterState({ select: (state) => state.status === 'pending' })
  const user = useAuthStore((s) => s.auth.user)
  const signedIn = Boolean(user)
  const [drawerPath, setDrawerPath] = useState<string | null>(null)
  const [langMenuPath, setLangMenuPath] = useState<string | null>(null)
  const [userMenuPath, setUserMenuPath] = useState<string | null>(null)
  const [signOutOpen, setSignOutOpen] = useState(false)
  const drawerOpen = drawerPath === pathname
  const langOpen = langMenuPath === pathname
  const userMenuOpen = userMenuPath === pathname
  const [balance, setBalance] = useState(user?.quota ?? 0)
  const [keyCount, setKeyCount] = useState(0)
  const langChipRef = useRef<HTMLDivElement>(null)
  const userChipRef = useRef<HTMLDivElement>(null)
  const isAdmin = (user?.role ?? 0) >= ROLE.ADMIN
  const isUserPage = USER_PATHS.has(pathname)
  const languageOptions = interfaceLanguageOptionsForRole(user?.role)
  const currentLanguage = publicInterfaceLanguage(i18n.language, user?.role)
  const currentLabel =
    languageOptions.find((item) => item.code === currentLanguage)?.label ??
    'English'

  useEffect(() => {
    if (!langOpen && !userMenuOpen) return
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node
      if (langOpen && !langChipRef.current?.contains(target)) {
        setLangMenuPath(null)
      }
      if (userMenuOpen && !userChipRef.current?.contains(target)) {
        setUserMenuPath(null)
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setLangMenuPath(null)
        setUserMenuPath(null)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [langOpen, userMenuOpen])

  useEffect(() => {
    function refreshBalance() {
      void getSelf()
        .then((response) => {
          if (response?.success && response.data?.quota != null) {
            setBalance(Number(response.data.quota) || 0)
          }
        })
        .catch(() => undefined)
    }
    window.addEventListener('nocto-balance-changed', refreshBalance)
    return () => window.removeEventListener('nocto-balance-changed', refreshBalance)
  }, [])

  useEffect(() => {
    if (!signedIn) return
    void getSelf()
      .then((response) => {
        if (response?.success && response.data?.quota != null) {
          setBalance(Number(response.data.quota) || 0)
        }
      })
      .catch(() => undefined)
    void getApiKeys({ p: 1, size: 1 })
      .then((response) => {
        if (response.success && response.data) {
          setKeyCount(response.data.total || 0)
        }
      })
      .catch(() => undefined)
  }, [signedIn, pathname])

  const adminGroups = useMemo(
    () =>
      ADMIN_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter(
          (item) => !('minRole' in item) || (user?.role ?? 0) >= item.minRole
        ),
      })).filter((group) => group.items.length > 0),
    [user?.role]
  )

  if (!signedIn) return null

  async function changeLanguage(code: string) {
    await i18n.changeLanguage(code)
    setLangMenuPath(null)
    try {
      await api.put('/api/user/self', { language: code })
    } catch {
      // Keep the local language even if persistence fails.
    }
  }

  const sidebar = (
    <aside className={`sidebar${drawerOpen ? ' open' : ''}`}>
      <div className='brand-bar'>
        <Link to='/dashboard'>
          <NoctoBrandLockup height={24} />
        </Link>
      </div>
      <div className='nav-label'>{t('Workspace')}</div>
      <nav className='nav-list'>
        {USER_NAV.map((item) => {
          const Icon = item.icon
          const active =
            item.to === '/dashboard'
              ? pathname === '/dashboard' ||
                pathname === '/dashboard/' ||
                pathname === '/dashboard/overview'
              : pathname === item.to || pathname.startsWith(`${item.to}/`)
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`nav-item${active && (item.to !== '/usage-logs' || pathname === '/usage-logs' || pathname === '/usage-logs/') ? ' active' : ''}`}
            >
              <Icon />
              <span>{t(item.label)}</span>
              {item.to === '/keys' ? (
                <span className='nav-pill'>{keyCount}</span>
              ) : null}
            </Link>
          )
        })}
      </nav>
      {isAdmin
        ? adminGroups.map((group) => (
            <div key={group.label}>
              <div className='nav-label' style={{ marginTop: 18 }}>
                {t(group.label)}
              </div>
              <nav className='nav-list'>
                {group.items.map((item) => {
                  const Icon = item.icon
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={`nav-item${pathname === item.to || pathname.startsWith(`${item.to}/`) ? ' active' : ''}`}
                    >
                      <Icon />
                      <span>{t(item.label)}</span>
                    </Link>
                  )
                })}
              </nav>
            </div>
          ))
        : null}
      <div className='sidebar-foot'>
        <div className='balance-mini'>
          <div className='balance-mini-top'>
            <span>{t('Available balance')}</span>
            <span className='badge b-green' style={{ padding: '1px 6px', fontSize: 10 }}>
              {t('Normal')}
            </span>
          </div>
          <div className='balance-mini-val'>{formatQuota(balance)}</div>
          <Link to='/wallet' className='balance-mini-btn'>
            {t('Top up now')}
          </Link>
        </div>
      </div>
    </aside>
  )

  return (
    <div className='nocto-console'>
      <NoctoAnnouncementBar />
      <div className='shell'>
        {sidebar}
        <div
          className={`drawer-backdrop${drawerOpen ? ' open' : ''}`}
          onClick={() => setDrawerPath(null)}
        />
        <div className='main'>
          <header className='topbar'>
            <div className='crumb'>
              <button
                className='menu-btn'
                type='button'
                aria-label={t('Open menu')}
                onClick={() => setDrawerPath(pathname)}
              >
                <svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
                  <path d='M4 7h16M4 12h16M4 17h16' />
                </svg>
              </button>
              <span className='crumb-muted'>{t('Nocto Console')}</span>
              <span className='crumb-muted'>/</span>
              <span className='crumb-cur'>{crumbForPath(pathname, t)}</span>
            </div>
            <div className='topbar-right'>
              <a className='ghost-link home-link' href='/'>
                {t('Home')} ↗
              </a>
              <a className='ghost-link' href='/capabilities'>
                {t('Capability Center')} ↗
              </a>
              <a className='ghost-link' href='/docs'>
                {t('API Docs')} ↗
              </a>
              <div
                className='lang-chip'
                ref={langChipRef}
                style={{ cursor: 'pointer' }}
              >
                <button
                  type='button'
                  aria-haspopup='menu'
                  aria-expanded={langOpen}
                  onClick={() => {
                    setUserMenuPath(null)
                    setLangMenuPath((value) =>
                      value === pathname ? null : pathname
                    )
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'inherit',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    cursor: 'pointer',
                  }}
                >
                  <span>{currentLabel}</span>
                </button>
                {langOpen ? (
                  <div className='lang-menu' role='menu'>
                    {languageOptions.map((item) => (
                      <button
                        key={item.code}
                        type='button'
                        role='menuitem'
                        onClick={() => void changeLanguage(item.code)}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              <div className='user-chip' ref={userChipRef}>
                <button
                  type='button'
                  className='user-chip-btn'
                  aria-haspopup='menu'
                  aria-expanded={userMenuOpen}
                  aria-label={user?.username || t('Profile')}
                  onClick={() => {
                    setLangMenuPath(null)
                    setUserMenuPath((value) =>
                      value === pathname ? null : pathname
                    )
                  }}
                >
                  <span className='avatar'>
                    {(user?.username || 'U').slice(0, 1).toUpperCase()}
                  </span>
                  <span>{user?.username}</span>
                </button>
                {userMenuOpen ? (
                  <div className='lang-menu user-menu' role='menu'>
                    <button
                      type='button'
                      role='menuitem'
                      onClick={() => {
                        setUserMenuPath(null)
                        void navigate({ to: '/profile' })
                      }}
                    >
                      {t('Profile')} / {t('Settings')}
                    </button>
                    <button
                      type='button'
                      role='menuitem'
                      className='danger'
                      onClick={() => {
                        setUserMenuPath(null)
                        setSignOutOpen(true)
                      }}
                    >
                      {t('Sign out')}
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </header>
          {routePending ? (
            <main className='content route-loading'>{t('Loading...')}</main>
          ) : null}
          {!routePending && isUserPage ? (
            <main className='content'>{props.children}</main>
          ) : null}
          {!routePending && !isUserPage ? (
            <div className='admin-outlet'>{props.children}</div>
          ) : null}
        </div>
      </div>
      <SignOutDialog open={signOutOpen} onOpenChange={setSignOutOpen} />
    </div>
  )
}
