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
import { useState } from 'react'

import {
  buildLocaleSwitchHref,
  detectBrowserSuggestedLocale,
  LANGUAGE_BANNER_COPY,
  parsePublicLocalePath,
  persistPreferredLanguage,
  urlLocaleToI18n,
} from '@/lib/public-locale'

const DISMISS_KEY = 'nocto:lang-banner:dismissed:v1'

function readDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

function writeDismissed() {
  try {
    localStorage.setItem(DISMISS_KEY, '1')
  } catch {
    // Ignore storage failures.
  }
}

export function LanguageSuggestionBanner() {
  const publicHref = useRouterState({
    select: (state) => state.location.publicHref || state.location.pathname,
  })
  const [dismissed, setDismissed] = useState(() => readDismissed())

  if (dismissed) return null
  const suggested = detectBrowserSuggestedLocale()
  if (!suggested) return null

  const rawPath = publicHref.split(/[?#]/)[0] || '/'
  const parsed = parsePublicLocalePath(rawPath)
  if (!parsed.isPublic || parsed.locale === suggested) return null

  const copy = LANGUAGE_BANNER_COPY[suggested]
  const targetHref = buildLocaleSwitchHref(suggested)

  return (
    <div
      role='region'
      aria-label={copy.switchLabel}
      style={{
        position: 'relative',
        zIndex: 45,
        background: 'rgba(20, 24, 30, 0.96)',
        borderBottom: '1px solid rgba(255, 107, 26, 0.28)',
        color: '#F5F7FA',
        fontSize: 13,
        lineHeight: 1.45,
      }}
    >
      <div
        style={{
          maxWidth: 1200,
          margin: '0 auto',
          padding: '8px 16px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px 12px',
        }}
      >
        <span style={{ color: '#D7DEE8', textAlign: 'center' }}>
          {copy.message}
        </span>
        <a
          href={targetHref}
          onClick={() => {
            persistPreferredLanguage(urlLocaleToI18n(suggested))
            writeDismissed()
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '4px 12px',
            borderRadius: 999,
            background: '#FF6B1A',
            color: '#0B0D0F',
            fontWeight: 600,
            textDecoration: 'none',
            whiteSpace: 'normal',
            textAlign: 'center',
          }}
        >
          {copy.switchLabel}
        </a>
        <button
          type='button'
          aria-label={copy.dismissLabel}
          onClick={() => {
            writeDismissed()
            setDismissed(true)
          }}
          style={{
            background: 'transparent',
            border: '1px solid rgba(255, 255, 255, 0.16)',
            borderRadius: 999,
            color: '#A7B1C2',
            width: 26,
            height: 26,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            flexShrink: 0,
            fontSize: 15,
            lineHeight: 1,
          }}
        >
          ×
        </button>
      </div>
    </div>
  )
}
