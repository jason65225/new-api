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

import { i18nToUrlLocale, localizePublicPath } from '@/lib/public-locale'

import { useStatus } from '@/hooks/use-status'

import { NoctoBrandLockup } from './nocto-brand-lockup'
import { NoctoContainer } from './nocto-container'
import { useNoctoCopy } from './nocto-copy'
import {
  NOCTO_OFFICIAL_SOCIAL,
  resolveNoctoSocial,
} from './nocto-social'

function statusText(status: unknown, key: string): string {
  const root = status as { data?: Record<string, unknown> } | Record<string, unknown> | null
  const data: Record<string, unknown> | null =
    root && typeof root === 'object' && 'data' in root && root.data
      ? (root.data as Record<string, unknown>)
      : (root as Record<string, unknown> | null)
  const value = data?.[key]
  return typeof value === 'string' ? value.trim() : ''
}

function socialHref(kind: 'x' | 'github' | 'discord' | 'telegram', value: string): string {
  if (!value) return ''
  if (/^https?:\/\//i.test(value)) return value
  if (kind === 'x') return `https://x.com/${value.replace(/^@/, '')}`
  if (kind === 'telegram') return `https://t.me/${value.replace(/^@/, '')}`
  return `https://${value.replace(/^\/+/, '')}`
}

type NoctoFooterProps = {
  narrow?: boolean
}

function mapFooterHref(href: string, language: string): string {
  if (!href.startsWith('/')) return href
  return localizePublicPath(href, i18nToUrlLocale(language))
}

export function NoctoFooter(props: NoctoFooterProps) {
  const { t, i18n } = useTranslation()
  const copy = useNoctoCopy()
  const page = copy.page
  const { status } = useStatus()
  const copyright = statusText(status, 'nocto_brand_copyright') || page.rights
  const loaded = Boolean(status)
  const socials = (
    [
      ['X', socialHref('x', loaded ? resolveNoctoSocial('x', statusText(status, 'nocto_contact_x')) : NOCTO_OFFICIAL_SOCIAL.x), 'M13.6 2.5h2.3l-5 5.7 5.9 7.8h-4.6l-3.6-4.7-4.1 4.7H2.2l5.4-6.1L1.9 2.5h4.7l3.3 4.3 3.7-4.3zm-.8 12.1h1.3L5.9 3.8H4.5l8.3 10.8z'],
      ['GitHub', socialHref('github', loaded ? resolveNoctoSocial('github', statusText(status, 'nocto_contact_github')) : NOCTO_OFFICIAL_SOCIAL.github), 'M9 1.6a7.4 7.4 0 0 0-2.3 14.4c.4.1.5-.2.5-.4v-1.4c-2.1.5-2.6-1-2.6-1-.3-.9-.8-1.1-.8-1.1-.7-.5 0-.5 0-.5.8.1 1.2.8 1.2.8.7 1.2 1.8.9 2.3.7 0-.5.3-.9.5-1.1-1.7-.2-3.5-.9-3.5-3.8 0-.8.3-1.5.8-2.1-.1-.2-.3-1 .1-2 0 0 .6-.2 2.1.8a7.3 7.3 0 0 1 3.8 0c1.5-1 2.1-.8 2.1-.8.4 1 .2 1.8.1 2 .5.6.8 1.3.8 2.1 0 2.9-1.8 3.6-3.5 3.8.3.2.5.7.5 1.4v2.1c0 .2.1.5.5.4A7.4 7.4 0 0 0 9 1.6z'],
      ['Discord', socialHref('discord', loaded ? resolveNoctoSocial('discord', statusText(status, 'nocto_contact_discord')) : NOCTO_OFFICIAL_SOCIAL.discord), 'M14.6 3.9A12.3 12.3 0 0 0 11.5 3l-.4.8a11.4 11.4 0 0 0-4.2 0L6.5 3a12.3 12.3 0 0 0-3.1.9C1.4 6.8.9 9.7 1.1 12.5a12.4 12.4 0 0 0 3.8 1.9l.8-1.3a8 8 0 0 1-1.3-.6l.3-.2a8.8 8.8 0 0 0 7.6 0l.3.2a8 8 0 0 1-1.3.6l.8 1.3a12.4 12.4 0 0 0 3.8-1.9c.3-3.3-.5-6.1-2.3-8.6zM6.4 10.8c-.7 0-1.3-.7-1.3-1.5s.6-1.5 1.3-1.5 1.3.7 1.3 1.5-.6 1.5-1.3 1.5zm5.2 0c-.7 0-1.3-.7-1.3-1.5s.6-1.5 1.3-1.5 1.3.7 1.3 1.5-.6 1.5-1.3 1.5z'],
      ['Telegram', socialHref('telegram', loaded ? resolveNoctoSocial('telegram', statusText(status, 'nocto_contact_telegram')) : NOCTO_OFFICIAL_SOCIAL.telegram), 'M16.3 2.6 1.9 8.1c-1 .4-1 1 .1 1.3l3.6 1.1 1.4 4.3c.2.5.1.7.6.7.4 0 .6-.2.8-.4l1.8-1.7 3.6 2.7c.7.4 1.1.2 1.3-.6l2.3-11c.3-1-.4-1.4-1.1-1.1zM6.3 10.2l7.7-4.8c.4-.2.7-.1.4.2l-6.3 5.7-.2 2.6-1.6-3.7z'],
    ] as const
  ).filter((item) => item[1])
  const [viewportNarrow, setViewportNarrow] = useState(() =>
    typeof window === 'undefined' ? false : window.innerWidth <= 768
  )
  const narrow = props.narrow ?? viewportNarrow

  useEffect(() => {
    if (props.narrow !== undefined) return
    const measure = () => setViewportNarrow(window.innerWidth <= 768)
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [props.narrow])

  return (
    <footer
      style={{
        position: 'relative',
        zIndex: 1,
        background: 'rgba(255,255,255,0.025)',
        borderTop: '1px solid rgba(255,255,255,0.06)',
        padding: narrow ? '44px 0 24px' : '60px 0 28px',
      }}
    >
      <NoctoContainer className='nocto-home-footer-grid'>
        <div>
          <NoctoBrandLockup height={30} />
          <p
            style={{
              margin: '16px 0 0',
              color: '#8E9AAB',
              fontSize: 13.5,
              lineHeight: 1.75,
              maxWidth: 300,
            }}
          >
            {page.footDesc}
          </p>
          <div
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: '1px solid rgba(255,255,255,0.05)',
              color: '#6E7A8A',
              fontSize: 12,
              lineHeight: 1.6,
              letterSpacing: '0.01em',
            }}
          >
            {page.footMeta}
          </div>
        </div>
        {page.footCols.map((col) => (
          <div key={col.title}>
            <div
              style={{
                fontSize: 13,
                fontWeight: 650,
                color: '#F2F5F8',
                letterSpacing: '0.04em',
                marginBottom: 14,
              }}
            >
              {col.title}
            </div>
            <ul
              style={{
                listStyle: 'none',
                margin: 0,
                padding: 0,
                display: 'grid',
                gap: 10,
              }}
            >
              {col.links.map((link) => (
                <li key={link.label}>
                  <a
                    href={mapFooterHref(link.href, i18n.resolvedLanguage || i18n.language)}
                    style={{
                      color: '#8E9AAB',
                      textDecoration: 'none',
                      fontSize: 13.5,
                    }}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </NoctoContainer>
      <NoctoContainer
        style={{
          marginTop: 40,
          paddingTop: 20,
          borderTop: '1px solid rgba(255,255,255,0.06)',
          display: 'flex',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          color: '#6E7A8A',
          fontSize: 12.5,
        }}
      >
        <span>{copyright}</span>
        <span>
          {t('IP geolocation by')}{' '}
          <a
            href='https://db-ip.com'
            target='_blank'
            rel='noopener noreferrer'
            className='underline-offset-2 hover:underline'
          >
            DB-IP
          </a>
          {' · '}
          <a
            href='https://creativecommons.org/licenses/by/4.0/'
            target='_blank'
            rel='noopener noreferrer'
            className='underline-offset-2 hover:underline'
          >
            CC BY 4.0
          </a>
        </span>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {socials.map(([name, href, icon]) => (
            <a
              key={name}
              className='nocto-social'
              href={href}
              target='_blank'
              rel='noopener noreferrer'
              aria-label={name}
              title={name}
              style={{
                width: 30,
                height: 30,
                borderRadius: 8,
                display: 'grid',
                placeItems: 'center',
                color: 'rgba(255,255,255,0.52)',
                border: '1px solid rgba(255,255,255,0.06)',
                background: 'rgba(255,255,255,0.02)',
              }}
            >
              <svg
                width='16'
                height='16'
                viewBox='0 0 18 18'
                fill='currentColor'
                aria-hidden='true'
              >
                <path d={icon} />
              </svg>
            </a>
          ))}
        </div>
      </NoctoContainer>
    </footer>
  )
}
