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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useStatus } from '@/hooks/use-status'
import { i18nToUrlLocale, localizePublicPath } from '@/lib/public-locale'

function statusValue(status: unknown, key: string): unknown {
  const root = status as { data?: Record<string, unknown> } | Record<string, unknown> | null
  const data: Record<string, unknown> | null =
    root && typeof root === 'object' && 'data' in root && root.data
      ? (root.data as Record<string, unknown>)
      : (root as Record<string, unknown> | null)
  return data?.[key]
}

export function NoctoAnnouncementBar() {
  const { t, i18n } = useTranslation()
  const { status } = useStatus()
  const [dismissed, setDismissed] = useState(false)
  const enabled = statusValue(status, 'nocto_announcement_enabled') === true
  const text = String(statusValue(status, 'nocto_announcement_text') || '').trim()
  const link = String(statusValue(status, 'nocto_announcement_link') || '').trim()
  if (!enabled || !text || dismissed) return null
  return (
    <div
      style={{
        position: 'relative',
        zIndex: 45,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        padding: '8px 16px',
        background: 'rgba(255,107,26,.1)',
        borderBottom: '1px solid rgba(255,107,26,.22)',
        color: '#FFD2B8',
        fontSize: 13,
      }}
    >
      {link ? (
        <a
          href={
            link.startsWith('/') && !link.startsWith('//')
              ? localizePublicPath(
                  link,
                  i18nToUrlLocale(i18n.resolvedLanguage || i18n.language)
                )
              : link
          }
          style={{ color: 'inherit' }}
        >
          {text}
        </a>
      ) : (
        <span>{text}</span>
      )}
      <button
        type='button'
        onClick={() => setDismissed(true)}
        aria-label={t('Dismiss announcement')}
        style={{
          background: 'transparent',
          border: 0,
          color: 'inherit',
          cursor: 'pointer',
        }}
      >
        ×
      </button>
    </div>
  )
}
