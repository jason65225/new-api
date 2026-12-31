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
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  interfaceLanguageOptionsForRole,
  publicInterfaceLanguage,
} from '@/i18n/languages'
import { api } from '@/lib/api'
import { persistPreferredLanguage } from '@/lib/public-locale'
import { useAuthStore } from '@/stores/auth-store'

export function NoctoLangPill() {
  const { i18n } = useTranslation()
  const user = useAuthStore((s) => s.auth.user)
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const options = interfaceLanguageOptionsForRole(user?.role)
  const current = publicInterfaceLanguage(i18n.language, user?.role)
  const currentLabel =
    options.find((item) => item.code === current)?.label ?? 'English'

  useEffect(() => {
    function onDocClick(event: MouseEvent) {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  async function changeLanguage(code: string) {
    persistPreferredLanguage(code)
    await i18n.changeLanguage(code)
    setOpen(false)
    if (user) {
      try {
        await api.put('/api/user/self', { language: code })
      } catch {
        // Language still applies locally if persistence fails.
      }
    }
  }

  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      <button
        className='lang-pill'
        type='button'
        onClick={() => setOpen((value) => !value)}
      >
        <svg width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
          <circle cx='12' cy='12' r='10' />
          <path d='M2 12h20' />
          <path d='M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z' />
        </svg>
        {currentLabel}
      </button>
      {open ? (
        <div className='lang-menu'>
          {options.map((item) => (
            <button
              key={item.code}
              type='button'
              className={item.code === current ? 'active' : undefined}
              onClick={() => void changeLanguage(item.code)}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
