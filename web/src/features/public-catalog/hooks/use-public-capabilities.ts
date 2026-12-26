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
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import { getPublicCapabilities } from '@/features/capabilities/api'
import type { PublicCapability } from '@/features/capabilities/types'
import { requireServerSuccess } from '@/lib/server-error-message'

import { capabilityLocaleKey } from '../lib/locale'

export function usePublicCapabilities() {
  const { i18n } = useTranslation()
  const locale = capabilityLocaleKey(i18n.resolvedLanguage || i18n.language)
  return useQuery({
    queryKey: ['public-capabilities', locale],
    queryFn: async () => {
      const result = requireServerSuccess(await getPublicCapabilities(locale))
      return (result.data || []) as PublicCapability[]
    },
  })
}
