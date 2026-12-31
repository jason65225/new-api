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
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

import { parsePublicLocalePath } from '@/lib/public-locale'

let routeTitle: string | null = null

export function getNoctoRouteTitle(): string | null {
  return routeTitle
}

export function setNoctoRouteTitle(title: string | null) {
  routeTitle = title
  if (title) document.title = title
}

export function useNoctoPageTitle(pageTitle: string, exact = false) {
  const { i18n } = useTranslation()
  const language = i18n.resolvedLanguage || i18n.language

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      parsePublicLocalePath(window.location.pathname).isPublic
    ) {
      return
    }
    const next = exact ? pageTitle : `${pageTitle} — Nocto`
    setNoctoRouteTitle(next)
    return () => {
      if (getNoctoRouteTitle() === next) setNoctoRouteTitle(null)
    }
  }, [exact, pageTitle, language])
}
