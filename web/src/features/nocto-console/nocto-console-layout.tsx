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
import {
  i18nToUrlLocale,
  localizePublicPath,
  persistPreferredLanguage,
} from '@/lib/public-locale'
import { ROLE } from '@/lib/roles'
import { accountDisplayName } from '@/lib/sync-auth-user'
import { useAuthStore } from '@/stores/auth-store'

import { adminGroupsForRole, longestMatchingNavPath, USER_NAV } from './nocto-nav'
import './nocto-console.css'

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
  '/security',
])

function crumbForPath(pathname: string, t: (key: string) => string): string {
  if (pathname.startsWith('/keys')) return t('API Keys')
  if (pathname.startsWith('/wallet')) return t('Wallet & Recharge')
  if (pathname.startsWith('/usage-logs')) return t('Usage Logs')
  if (pathname.startsWith('/statements')) return t('Statements')
  if (pathname.startsWith('/profile')) return t('Settings')
  if (pathname.startsWith('/dashboard/models')) {
    return t('Capability Call Analytics')
  }
  if (pathname.startsWith('/dashboard')) {
    return t('Overview')
  }
  if (pathname.startsWith('/security')) return t('Security')
  if (pathname.startsWith('/home-featured')) return t('Home Featured')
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
  const publicLocale = i18nToUrlLocale(currentLanguage)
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
    () => adminGroupsForRole(user?.role ?? 0),
    [user?.role]
  )
  const activeNavTo = longestMatchingNavPath(pathname, [
    ...USER_NAV.map((item) => item.to),
    ...adminGroups.flatMap((group) => group.items.map((item) => item.to)),
  ])

  if (!signedIn) return null

  async function changeLanguage(code: string) {
    persistPreferredLanguage(code)
    if (i18n.language !== code) await i18n.changeLanguage(code)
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
          <NoctoBrandLockup height={34} />
        </Link>
      </div>
      <div className='nav-label'>{t('Workspace')}</div>
      <nav className='nav-list'>
        {USER_NAV.map((item) => {
          const Icon = item.icon
          const active = item.to === activeNavTo
          return (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: true }}
              activeProps={{ className: '' }}
              className={`nav-item${active ? ' active' : ''}`}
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
                  const className = `nav-item${item.to === activeNavTo ? ' active' : ''}`
                  if (item.to === '/dashboard/models') {
                    return (
                      <Link
                        key={item.to}
                        to='/dashboard/$section'
                        params={{ section: 'models' }}
                        activeOptions={{ exact: true }}
                        activeProps={{ className: '' }}
                        className={className}
                      >
                        <Icon />
                        <span>{t(item.label)}</span>
                      </Link>
                    )
                  }
                  if (item.to === '/usage-logs/common' || item.to === '/usage-logs/task') {
                    return (
                      <Link
                        key={item.to}
                        to='/usage-logs/$section'
                        params={{ section: item.to === '/usage-logs/common' ? 'common' : 'task' }}
                        activeOptions={{ exact: true }}
                        activeProps={{ className: '' }}
                        className={className}
                      >
                        <Icon />
                        <span>{t(item.label)}</span>
                      </Link>
                    )
                  }
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      activeOptions={{ exact: true }}
                      activeProps={{ className: '' }}
                      className={className}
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
              <a className='ghost-link home-link' href={localizePublicPath('/', publicLocale)}>
                {t('Home')} ↗
              </a>
              <a className='ghost-link' href={localizePublicPath('/capabilities', publicLocale)}>
                {t('Capability Center')} ↗
              </a>
              <a className='ghost-link' href={localizePublicPath('/docs', publicLocale)}>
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
                    gap: 6,
                    cursor: 'pointer',
                  }}
                >
                  <svg
                    viewBox='0 0 24 24'
                    width='14'
                    height='14'
                    fill='none'
                    aria-hidden='true'
                  >
                    <circle
                      cx='12'
                      cy='12'
                      r='8.25'
                      stroke='currentColor'
                      strokeWidth='1.6'
                    />
                    <path
                      d='M3.8 12h16.4M12 3.75c2.3 2.4 3.5 5.2 3.5 8.25S14.3 17.85 12 20.25C9.7 17.85 8.5 15.05 8.5 12S9.7 6.15 12 3.75Z'
                      stroke='currentColor'
                      strokeWidth='1.6'
                    />
                  </svg>
                  <span style={{ whiteSpace: 'nowrap' }}>{currentLabel}</span>
                  <svg
                    viewBox='0 0 12 12'
                    width='9'
                    height='9'
                    fill='none'
                    aria-hidden='true'
                  >
                    <path
                      d='M2.4 4.3 6 7.8l3.6-3.5'
                      stroke='currentColor'
                      strokeWidth='1.5'
                      strokeLinecap='round'
                      strokeLinejoin='round'
                    />
                  </svg>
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
                  aria-label={accountDisplayName(user) || t('Profile')}
                  onClick={() => {
                    setLangMenuPath(null)
                    setUserMenuPath((value) =>
                      value === pathname ? null : pathname
                    )
                  }}
                >
                  <span className='avatar'>
                    {(accountDisplayName(user) || 'U').slice(0, 1).toUpperCase()}
                  </span>
                  <span>{accountDisplayName(user)}</span>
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
          {routePending ? <div className='route-progress' aria-hidden='true' /> : null}
          {isUserPage ? (
            <main className='content'>{props.children}</main>
          ) : (
            <div className='admin-outlet'>{props.children}</div>
          )}
        </div>
      </div>
      <SignOutDialog open={signOutOpen} onOpenChange={setSignOutOpen} />
    </div>
  )
}
