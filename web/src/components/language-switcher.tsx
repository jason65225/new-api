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
import { Languages, Check } from 'lucide-react'
import { useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  interfaceLanguageOptionsForRole,
  normalizeInterfaceLanguage,
  publicInterfaceLanguage,
} from '@/i18n/languages'
import { api } from '@/lib/api'
import {
  buildLocaleSwitchHref,
  i18nToUrlLocale,
  parsePublicLocalePath,
  persistPreferredLanguage,
} from '@/lib/public-locale'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'

export function LanguageSwitcher() {
  const { i18n, t } = useTranslation()
  const user = useAuthStore((s) => s.auth.user)
  const currentLanguage = publicInterfaceLanguage(i18n.language, user?.role)
  const languageOptions = interfaceLanguageOptionsForRole(user?.role)
  useEffect(() => {
    const next = publicInterfaceLanguage(i18n.language, user?.role)
    if (
      normalizeInterfaceLanguage(i18n.language) !== next ||
      (next === 'zhTW' && i18n.language !== 'zhTW')
    ) {
      void i18n.changeLanguage(next)
    }
  }, [i18n, user?.role])
  const handleChangeLanguage = useCallback(
    async (code: string) => {
      persistPreferredLanguage(code)
      if (
        typeof window !== 'undefined' &&
        parsePublicLocalePath(window.location.pathname).isPublic
      ) {
        window.location.assign(buildLocaleSwitchHref(i18nToUrlLocale(code)))
        return
      }
      await i18n.changeLanguage(code)
      if (user) {
        try {
          await api.put('/api/user/self', { language: code })
        } catch {
          // Best-effort persistence; don't block the UI on failure
        }
      }
    },
    [i18n, user]
  )

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        render={<Button variant='ghost' size='icon' className='h-9 w-9' />}
      >
        <Languages className='size-[1.2rem]' />
        <span className='sr-only'>{t('Change language')}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        {languageOptions.map((lang) => (
          <DropdownMenuItem
            key={lang.code}
            onClick={() => handleChangeLanguage(lang.code)}
          >
            {lang.label}
            <Check
              size={14}
              className={cn(
                'ms-auto',
                currentLanguage !== lang.code && 'hidden'
              )}
            />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
