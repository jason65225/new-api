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
import { useNavigate } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { PublicCapability } from '@/features/capabilities/types'
import { NoctoContainer } from '@/features/home/nocto/nocto-container'
import { useNoctoPageTitle } from '@/features/home/nocto/use-nocto-page-title'

import { CapabilityCard } from './components/capability-card'
import { CatalogHero } from './components/catalog-hero'
import { CatalogToolbar } from './components/catalog-toolbar'
import { usePublicCapabilities } from './hooks/use-public-capabilities'
import {
  filterPublicCapabilities,
  uniqueCapabilityCategories,
} from './lib/catalog'

const EMPTY_CAPABILITIES: PublicCapability[] = []

type CapabilityCenterViewProps = {
  category?: string
}

export function CapabilityCenterView(props: CapabilityCenterViewProps) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const queryResult = usePublicCapabilities()
  const capabilities = queryResult.data ?? EMPTY_CAPABILITIES
  const [query, setQuery] = useState('')
  const category = props.category ?? 'all'
  const language = i18n.resolvedLanguage || i18n.language
  useNoctoPageTitle(t('Capabilities'))
  const categories = useMemo(
    () => uniqueCapabilityCategories(capabilities),
    [capabilities]
  )
  const visible = useMemo(
    () =>
      filterPublicCapabilities(capabilities, {
        category,
        query,
        language,
      }),
    [capabilities, category, query, language]
  )
  const filtersActive = category !== 'all' || query.trim() !== ''

  const setCategory = (next: string) => {
    void navigate({
      to: '.',
      search: (prev: Record<string, unknown>) => ({
        ...prev,
        category: next === 'all' ? undefined : next,
      }),
    })
  }

  const resetFilters = () => {
    setQuery('')
    setCategory('all')
  }

  return (
    <NoctoContainer className='nocto-catalog-page'>
      <CatalogHero
        eyebrow={t('Capability Center')}
        title={t('Explore Nocto')}
        accent={t('Capability keyword')}
        description={t(
          'Browse enabled multimodal AI capabilities, public IDs, billing units, and integration docs. One API key calls them all.'
        )}
        metrics={[
          {
            value: String(capabilities.length),
            label: t('Enabled capabilities'),
          },
          {
            value: String(categories.length),
            label: t('Modality categories'),
          },
          {
            value: t('Per second / per call'),
            label: t('Transparent billing'),
          },
        ]}
      />
      <CatalogToolbar
        categories={categories}
        category={category}
        query={query}
        searchPlaceholder={t('Search capabilities')}
        onCategoryChange={setCategory}
        onQueryChange={setQuery}
      />
      {queryResult.isLoading ? (
        <p className='nocto-catalog-status'>{t('Loading...')}</p>
      ) : null}
      {queryResult.isError ? (
        <p className='nocto-catalog-status'>
          {t('Unable to load capabilities')}
        </p>
      ) : null}
      {!queryResult.isLoading &&
      !queryResult.isError &&
      visible.length === 0 ? (
        <div className='nocto-catalog-empty'>
          <h2>{t('No capabilities found')}</h2>
          <p>
            {capabilities.length === 0
              ? t('No capabilities are enabled yet.')
              : t('Try another category or search term.')}
          </p>
          {filtersActive ? (
            <button
              type='button'
              className='nocto-pill'
              onClick={resetFilters}
            >
              {t('Reset filters')}
            </button>
          ) : null}
        </div>
      ) : null}
      <div className='nocto-catalog-grid'>
        {visible.map((capability) => (
          <CapabilityCard key={capability.public_id} capability={capability} />
        ))}
      </div>
    </NoctoContainer>
  )
}
