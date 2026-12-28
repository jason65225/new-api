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
import { useTranslation } from 'react-i18next'

import { publicInterfaceLanguage } from '@/i18n/languages'
import { useAuthStore } from '@/stores/auth-store'

import {
  CTRL_T,
  EP_T,
  SLIDES,
  UI,
  V11,
  V19_T,
  type NoctoLocaleId,
} from './nocto-copy-data'

export type { NoctoLocaleId }

export function noctoLocaleFromLanguage(
  language?: string | null
): NoctoLocaleId {
  const value = (language || 'en').trim()
  const lower = value.replaceAll('_', '-').toLowerCase()
  if (
    value === 'zhTW' ||
    lower === 'zh-tw' ||
    lower === 'zh-hant' ||
    lower.startsWith('zh-hant')
  ) {
    return 'zh-Hant'
  }
  if (
    value === 'zhCN' ||
    lower === 'zh-cn' ||
    lower === 'zh-hans' ||
    lower.startsWith('zh-hans')
  ) {
    return 'zh-Hans'
  }
  // Bare `zh` follows the public Traditional Chinese default.
  if (lower === 'zh') return 'zh-Hant'
  if (value === 'es' || lower === 'es' || lower.startsWith('es-')) return 'es'
  if (value === 'fr' || value.startsWith('fr')) return 'fr'
  if (value === 'ru' || value.startsWith('ru')) return 'ru'
  if (value === 'ja' || value.startsWith('ja')) return 'ja'
  if (value === 'vi' || value.startsWith('vi')) return 'vi'
  return 'en'
}

export function brandLocaleSuffix(language?: string | null): string | null {
  const locale = noctoLocaleFromLanguage(language)
  if (locale === 'zh-Hans') return '灵枭'
  if (locale === 'zh-Hant') return '靈梟'
  if (locale === 'ja') return '霊梟'
  return null
}

export function useNoctoCopy() {
  const { t, i18n } = useTranslation()
  const role = useAuthStore((s) => s.auth.user?.role)
  const language = publicInterfaceLanguage(
    i18n.resolvedLanguage || i18n.language,
    role
  )
  const locale = noctoLocaleFromLanguage(language)
  const ui = UI[locale] || UI.en
  const slides = SLIDES[locale] || SLIDES.en
  const page = V11[locale] || V11['zh-Hant']
  const families = V19_T[locale] || V19_T['zh-Hant']
  const controls = CTRL_T[locale] || CTRL_T.en

  return {
    t,
    locale,
    ui,
    slides,
    page,
    families,
    controls,
    endpointLabel: (id: keyof typeof EP_T) =>
      (EP_T[id][locale] || EP_T[id].en) as string,
  }
}
