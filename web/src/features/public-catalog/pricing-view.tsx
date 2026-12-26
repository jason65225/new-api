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
import { Link } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { PublicCapability } from '@/features/capabilities/types'
import { NoctoContainer } from '@/features/home/nocto/nocto-container'
import { useAuthStore } from '@/stores/auth-store'

import { CatalogHero } from './components/catalog-hero'
import { CatalogToolbar } from './components/catalog-toolbar'
import { usePublicCapabilities } from './hooks/use-public-capabilities'
import { capabilityPriceSummary } from './lib/billing'
import {
  capabilityDisplayName,
  categoryLabelKey,
  filterPublicCapabilities,
  groupCapabilitiesByCategory,
  uniqueCapabilityCategories,
} from './lib/catalog'

const EMPTY_CAPABILITIES: PublicCapability[] = []

export function PricingView() {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((s) => s.auth.user)
  const queryResult = usePublicCapabilities()
  const capabilities = queryResult.data ?? EMPTY_CAPABILITIES
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const language = i18n.resolvedLanguage || i18n.language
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
  const groups = useMemo(() => groupCapabilitiesByCategory(visible), [visible])
  const startHref = user ? '/keys' : '/sign-up'

  return (
    <NoctoContainer className='nocto-catalog-page'>
      <CatalogHero
        eyebrow={t('Pricing')}
        title={t('Transparent capability')}
        accent={t('pricing')}
        description={t(
          'Published unit prices for enabled capabilities. Amounts are shown in billing currency, never as internal quota.'
        )}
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
      {!queryResult.isLoading && groups.length === 0 ? (
        <div className='nocto-catalog-empty'>
          <h2>{t('No capabilities found')}</h2>
          <p>{t('Try another category or search term.')}</p>
        </div>
      ) : null}
      {groups.map((group) => (
        <section key={group.category} className='nocto-pricing-group'>
          <h2>{t(categoryLabelKey(group.category))}</h2>
          <div className='nocto-pricing-table-wrap'>
            <table className='nocto-pricing-table'>
              <thead>
                <tr>
                  <th>{t('Capability name')}</th>
                  <th>{t('Category')}</th>
                  <th>{t('Billing unit')}</th>
                  <th>{t('Price')}</th>
                  <th>{t('Docs')}</th>
                </tr>
              </thead>
              <tbody>
                {group.items.map((capability) => {
                  const price = capabilityPriceSummary(capability)
                  return (
                    <tr key={capability.public_id}>
                      <td>
                        <Link
                          to='/docs'
                          search={{ capability: capability.public_id }}
                          hash={capability.public_id}
                        >
                          {capabilityDisplayName(capability, language)}
                        </Link>
                        {price.skuLines.length > 0 ? (
                          <ul className='nocto-pricing-sku'>
                            {price.skuLines.map((sku) => (
                              <li key={sku.label}>
                                {sku.label}: {sku.priceLabel}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </td>
                      <td>{t(categoryLabelKey(capability.category))}</td>
                      <td>
                        <span className='nocto-cap-badge'>
                          {t(price.billingKey)}
                        </span>
                      </td>
                      <td className='nocto-pricing-amount'>
                        {pricingCell(capability, price, t)}
                      </td>
                      <td>
                        <Link
                          to='/docs'
                          search={{ capability: capability.public_id }}
                          hash={capability.public_id}
                        >
                          {t('Docs')}
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <section className='nocto-pricing-cta'>
        <div>
          <h2>{t('Ready to integrate?')}</h2>
          <p>
            {t('Create an API key and call capabilities with the public ID.')}
          </p>
        </div>
        <Link to={startHref} className='nocto-cap-primary'>
          {user ? t('Create API key') : t('Sign up')}
        </Link>
      </section>
    </NoctoContainer>
  )
}

function pricingCell(
  capability: { is_free: boolean; billing_mode: string },
  price: ReturnType<typeof capabilityPriceSummary>,
  t: (key: string) => string
): string {
  if (capability.is_free || capability.billing_mode === 'per_token') {
    return price.priceLabel
  }
  return `${price.priceLabel} / ${t(price.unitKey)}`
}
