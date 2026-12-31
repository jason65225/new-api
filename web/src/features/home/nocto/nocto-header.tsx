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
import { Link, useRouterState } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  buildLocaleSwitchHref,
  i18nToUrlLocale,
  parsePublicLocalePath,
  persistPreferredLanguage,
} from '@/lib/public-locale'

import {
  interfaceLanguageOptionsForRole,
  publicInterfaceLanguage,
} from '@/i18n/languages'
import { useAuthStore } from '@/stores/auth-store'

import { NoctoBrandLockup } from './nocto-brand-lockup'
import { NoctoContainer } from './nocto-container'
import { useNoctoCopy } from './nocto-copy'

type NoctoHeaderProps = {
  forceSolid?: boolean
}

export function NoctoHeader(props: NoctoHeaderProps) {
  const { i18n } = useTranslation()
  const copy = useNoctoCopy()
  const user = useAuthStore((s) => s.auth.user)
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const [scrolled, setScrolled] = useState(false)
  const headerSolid = Boolean(props.forceSolid) || scrolled
  const [langOpen, setLangOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const languages = interfaceLanguageOptionsForRole(user?.role)
  const current = publicInterfaceLanguage(i18n.language, user?.role)
  const startHref = user ? '/dashboard' : '/sign-up'
  const loginHref = '/sign-in'
  const consoleLabel = copy.ui.consoleCta

  useEffect(() => {
    if (props.forceSolid) return
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [props.forceSolid])

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 40,
        background: headerSolid ? 'rgba(11, 13, 15, 0.78)' : 'transparent',
        backdropFilter: headerSolid ? 'blur(18px)' : 'none',
        borderBottom: '1px solid transparent',
      }}
    >
      <div
        aria-hidden='true'
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 1,
          opacity: headerSolid ? 1 : 0,
          background:
            'linear-gradient(90deg, transparent, rgba(255,164,91,0.55), rgba(255,255,255,0.18), transparent)',
        }}
      />
      <NoctoContainer
        className='nocto-header-bar'
        style={{
          paddingTop: 14,
          paddingBottom: 14,
          display: 'flex',
          alignItems: 'center',
          gap: 0,
        }}
      >
        <Link
          to='/'
          style={{
            display: 'flex',
            alignItems: 'center',
            textDecoration: 'none',
            color: '#FFFFFF',
            lineHeight: 1,
            justifySelf: 'start',
          }}
        >
          <NoctoBrandLockup height={34} />
        </Link>
        <nav
          className='nocto-desktop-nav'
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-start',
            gap: 28,
            marginLeft: 26,
            fontSize: 13.5,
            lineHeight: 1,
            color: 'rgba(255,255,255,0.72)',
          }}
        >
          <Link
            to='/capabilities'
            style={navLinkStyle(pathname.startsWith('/capabilities'))}
          >
            {copy.ui.navCaps}
          </Link>
          <Link to='/docs' style={navLinkStyle(pathname.startsWith('/docs'))}>
            {copy.ui.navDocs}
          </Link>
          <Link
            to='/pricing'
            style={navLinkStyle(pathname.startsWith('/pricing'))}
          >
            {copy.ui.navPricing}
          </Link>
        </nav>
        <div
          className='nocto-header-lang'
          style={{
            display: 'flex',
            alignItems: 'center',
            position: 'relative',
            marginLeft: 'auto',
          }}
        >
          <button
            type='button'
            className='nocto-lang-switcher'
            onClick={() => setLangOpen((open) => !open)}
            aria-haspopup='listbox'
            aria-expanded={langOpen}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: 'transparent',
              border: '1px solid transparent',
              borderRadius: 999,
              color: '#D5DCE6',
              padding: '7px 6px',
              fontSize: 13.5,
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
            <span style={{ whiteSpace: 'nowrap' }}>
              {languages.find((item) => item.code === current)?.label ??
                '繁體中文'}
            </span>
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
            <div
              role='listbox'
              style={{
                position: 'absolute',
                top: 42,
                right: 0,
                minWidth: 148,
                padding: 6,
                borderRadius: 14,
                background: 'rgba(15,18,24,0.94)',
                border: '1px solid rgba(255,255,255,0.10)',
                zIndex: 5,
              }}
            >
              {languages.map((item) => (
                <button
                  key={item.code}
                  type='button'
                  onClick={() => {
                    persistPreferredLanguage(item.code)
                    setLangOpen(false)
                    if (
                      typeof window !== 'undefined' &&
                      parsePublicLocalePath(window.location.pathname).isPublic
                    ) {
                      window.location.assign(
                        buildLocaleSwitchHref(i18nToUrlLocale(item.code))
                      )
                      return
                    }
                    void i18n.changeLanguage(item.code)
                  }}
                  style={{
                    display: 'block',
                    width: '100%',
                    textAlign: 'left',
                    background:
                      current === item.code
                        ? 'rgba(255,107,26,0.14)'
                        : 'transparent',
                    color: current === item.code ? '#FFB27A' : '#D5DCE6',
                    border: 'none',
                    borderRadius: 10,
                    padding: '8px 10px',
                    cursor: 'pointer',
                    fontSize: 13,
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div
          className='nocto-desktop-actions'
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 10,
            marginLeft: 10,
          }}
        >
          {user ? null : (
            <Link
              to={loginHref}
              style={{
                color: 'inherit',
                textDecoration: 'none',
                padding: '7px 8px',
                fontSize: 13.5,
                whiteSpace: 'nowrap',
              }}
            >
              {copy.ui.login}
            </Link>
          )}
          <span
            style={{
              padding: 1,
              borderRadius: 999,
              background:
                'linear-gradient(135deg, rgba(255,176,120,0.95), rgba(255,107,26,0.35), rgba(255,255,255,0.25))',
              display: 'inline-flex',
            }}
          >
            <Link
              to={startHref}
              style={{
                textDecoration: 'none',
                borderRadius: 999,
                padding: '8px 16px',
                background: 'rgba(16,18,22,0.92)',
                color: '#FFE6D4',
                fontSize: 13.5,
                fontWeight: 600,
                whiteSpace: 'nowrap',
              }}
            >
              {user ? consoleLabel : copy.ui.start}
            </Link>
          </span>
        </div>
        <button
          type='button'
          className='nocto-mobile-toggle'
          aria-label={copy.t('Toggle navigation menu')}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
          style={{
            display: 'none',
            background: 'transparent',
            border: 'none',
            color: '#FFFFFF',
            cursor: 'pointer',
            marginLeft: 8,
          }}
        >
          {menuOpen ? (
            <svg
              width='20'
              height='20'
              viewBox='0 0 20 20'
              fill='none'
              aria-hidden='true'
            >
              <path
                d='M5 5l10 10M15 5 5 15'
                stroke='currentColor'
                strokeWidth='1.6'
                strokeLinecap='round'
              />
            </svg>
          ) : (
            <svg
              width='20'
              height='20'
              viewBox='0 0 20 20'
              fill='none'
              aria-hidden='true'
            >
              <path
                d='M3.5 6h13M3.5 10h13M3.5 14h13'
                stroke='currentColor'
                strokeWidth='1.6'
                strokeLinecap='round'
              />
            </svg>
          )}
        </button>
      </NoctoContainer>
      {menuOpen ? (
        <div
          className='nocto-mobile-menu'
          style={{
            display: 'none',
            padding: '8px 20px 20px',
            flexDirection: 'column',
            gap: 12,
            background: 'rgba(11, 13, 15, 0.96)',
            borderTop: '1px solid rgba(255,255,255,0.06)',
            color: '#D5DCE6',
          }}
        >
          <div className='nocto-mobile-nav'>
            <Link
              to='/capabilities'
              className='nocto-mobile-nav-row'
              onClick={() => setMenuOpen(false)}
              style={navLinkStyle(pathname.startsWith('/capabilities'))}
            >
              {copy.ui.navCaps}
            </Link>
            <Link
              to='/docs'
              className='nocto-mobile-nav-row'
              onClick={() => setMenuOpen(false)}
              style={navLinkStyle(pathname.startsWith('/docs'))}
            >
              {copy.ui.navDocs}
            </Link>
            <Link
              to='/pricing'
              className='nocto-mobile-nav-row'
              onClick={() => setMenuOpen(false)}
              style={navLinkStyle(pathname.startsWith('/pricing'))}
            >
              {copy.ui.navPricing}
            </Link>
          </div>
          <div className='nocto-mobile-langs'>
            {languages.map((item) => (
              <button
                key={item.code}
                type='button'
                className={
                  current === item.code
                    ? 'nocto-mobile-lang is-active'
                    : 'nocto-mobile-lang'
                }
                onClick={() => {
                  persistPreferredLanguage(item.code)
                  if (
                    typeof window !== 'undefined' &&
                    parsePublicLocalePath(window.location.pathname).isPublic
                  ) {
                    window.location.assign(
                      buildLocaleSwitchHref(i18nToUrlLocale(item.code))
                    )
                    return
                  }
                  void i18n.changeLanguage(item.code)
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className='nocto-mobile-actions'>
            {user ? null : (
              <Link
                to={loginHref}
                onClick={() => setMenuOpen(false)}
                style={{ color: 'inherit', textDecoration: 'none' }}
              >
                {copy.ui.login}
              </Link>
            )}
            <Link
              to={startHref}
              className='nocto-mobile-start'
              onClick={() => setMenuOpen(false)}
            >
              {user ? consoleLabel : copy.ui.start}
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  )
}

function navLinkStyle(active: boolean) {
  return {
    color: active ? '#FF6B1A' : 'inherit',
    textDecoration: 'none',
    whiteSpace: 'nowrap',
  }
}
