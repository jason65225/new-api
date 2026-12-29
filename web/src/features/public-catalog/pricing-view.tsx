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
import { useNoctoPageTitle } from '@/features/home/nocto/use-nocto-page-title'

import { CatalogHero } from './components/catalog-hero'
import { CatalogToolbar } from './components/catalog-toolbar'
import { usePublicCapabilities } from './hooks/use-public-capabilities'
import { capabilityPriceSummary } from './lib/billing'
import {
  capabilityDisplayDescription,
  capabilityDisplayName,
  categoryLabelKey,
  filterPublicCapabilities,
  groupCapabilitiesByCategory,
  uniqueCapabilityCategories,
} from './lib/catalog'

const EMPTY_CAPABILITIES: PublicCapability[] = []

const VALUE_CARDS = [
  {
    icon: 'clock',
    title: 'Bill by actual usage',
    body: 'Each capability bills per second or per call at the published unit price.',
  },
  {
    icon: 'shield',
    title: 'Reserved on submit, refunded on failure',
    body: 'Usage is reserved when a task is submitted. Failed tasks are refunded.',
  },
  {
    icon: 'card',
    title: 'No subscription lock-in',
    body: 'Pay for the usage you call. There is no subscription binding.',
  },
] as const

export function PricingView() {
  const { t, i18n } = useTranslation()
  useNoctoPageTitle(t('Pricing'))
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
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})

  return (
    <NoctoContainer className='nocto-catalog-page'>
      <CatalogHero
        eyebrow={t('Pricing')}
        title={t('Usage-based transparent')}
        accent={t('Billing keyword')}
        description={t(
          'Each capability bills per second or per call. Unit prices are public, with no subscription lock-in. Usage is reserved when a task is submitted. Failed tasks are refunded.'
        )}
        metrics={[
          {
            value: t('USD'),
            label: t('Settlement currency'),
          },
        ]}
      />
      <div className='nocto-pricing-bento'>
        {VALUE_CARDS.map((card) => (
          <article key={card.title} className='nocto-pricing-bento-card'>
            <span className='nocto-pricing-bento-icon' aria-hidden='true'>
              <PricingValueIcon name={card.icon} />
            </span>
            <div>
              <h3>{t(card.title)}</h3>
              <p>{t(card.body)}</p>
            </div>
          </article>
        ))}
      </div>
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
      {groups.map((group) => {
        const isCollapsed = Boolean(collapsed[group.category])
        return (
          <section key={group.category} className='nocto-pricing-group'>
            <header className='nocto-pricing-group-head'>
              <h2>
                <span className='nocto-pricing-group-dot' aria-hidden='true' />
                {t(categoryLabelKey(group.category))}
              </h2>
              <button
                type='button'
                className='nocto-pricing-group-toggle'
                aria-expanded={!isCollapsed}
                onClick={() =>
                  setCollapsed((current) => ({
                    ...current,
                    [group.category]: !current[group.category],
                  }))
                }
              >
                <span>
                  {t('{{count}} capabilities', { count: group.items.length })}
                </span>
                <svg
                  viewBox='0 0 12 12'
                  width='10'
                  height='10'
                  fill='none'
                  aria-hidden='true'
                  className={isCollapsed ? 'is-collapsed' : ''}
                >
                  <path
                    d='M2.4 4.3 6 7.8l3.6-3.5'
                    stroke='currentColor'
                    strokeWidth='1.5'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                  />
                </svg>
              </button>
            </header>
            {isCollapsed ? null : (
              <div className='nocto-pricing-table-wrap'>
                <table className='nocto-pricing-table'>
                  <thead>
                    <tr>
                      <th className='whitespace-nowrap'>{t('Capability')}</th>
                      <th className='whitespace-nowrap'>{t('Billing unit')}</th>
                      <th className='whitespace-nowrap'>{t('Unit price')}</th>
                      <th className='whitespace-nowrap'>{t('Pricing note')}</th>
                      <th className='nocto-pricing-docs-col whitespace-nowrap'>
                        {t('Docs')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.items.map((capability) => {
                      const price = capabilityPriceSummary(capability)
                      return (
                        <tr key={capability.public_id}>
                          <td>
                            <strong className='nocto-pricing-name'>
                              {capabilityDisplayName(capability, language)}
                            </strong>
                            <code className='nocto-pricing-id'>
                              {capability.public_id}
                            </code>
                          </td>
                          <td>
                            <span className='nocto-cap-badge'>
                              {t(price.billingKey)}
                            </span>
                          </td>
                          <td className='nocto-pricing-amount'>
                            {price.skuLines.length > 0 ? (
                              <div className='nocto-pricing-sku-list'>
                                {price.skuLines.map((sku) => (
                                  <div
                                    key={sku.label}
                                    className='nocto-pricing-sku-row'
                                  >
                                    <span className='nocto-pricing-sku-label'>
                                      {sku.label}
                                    </span>
                                    <span className='nocto-pricing-sku-price'>
                                      {skuPriceLine(
                                        capability,
                                        sku.price,
                                        sku.priceLabel,
                                        price,
                                        t
                                      )}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <span className='nocto-pricing-sku-price'>
                                {pricingCell(capability, price, t)}
                              </span>
                            )}
                          </td>
                          <td className='nocto-pricing-desc'>
                            {capabilityDisplayDescription(capability, language)}
                          </td>
                          <td className='nocto-pricing-docs-col whitespace-nowrap'>
                            <Link
                              to='/docs'
                              search={{ capability: capability.public_id }}
                              hash={capability.public_id}
                              className='nocto-pricing-docs-link'
                            >
                              {t('API Docs')} &gt;
                            </Link>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )
      })}
    </NoctoContainer>
  )
}

function pricingCell(
  capability: { is_free: boolean; billing_mode: string },
  price: ReturnType<typeof capabilityPriceSummary>,
  t: (key: string) => string
): string {
  if (price.status === 'free') return t('Capability free')
  if (price.status === 'tbd') return t('Price TBD')
  if (capability.billing_mode === 'per_token') {
    return price.priceLabel
  }
  return `${price.priceLabel} / ${t(price.unitKey)}`
}

function skuPriceLine(
  capability: { is_free: boolean; billing_mode: string },
  amount: number,
  priceLabel: string,
  price: ReturnType<typeof capabilityPriceSummary>,
  t: (key: string) => string
): string {
  if (price.status === 'free') return t('Capability free')
  if (!(amount > 0)) return t('Price TBD')
  if (capability.billing_mode === 'per_token') {
    return priceLabel
  }
  return `${priceLabel} / ${t(price.unitKey)}`
}

function PricingValueIcon(props: { name: string }) {
  if (props.name === 'shield') {
    return (
      <svg viewBox='0 0 24 24' width='19' height='19' fill='none'>
        <path
          d='M12 3.8 19 6.4v5.3c0 4.1-2.8 6.9-7 8.5-4.2-1.6-7-4.4-7-8.5V6.4L12 3.8Z'
          stroke='currentColor'
          strokeWidth='1.6'
        />
        <path
          d='m8.8 12.1 2.1 2.1 4.3-4.4'
          stroke='currentColor'
          strokeWidth='1.6'
          strokeLinecap='round'
        />
      </svg>
    )
  }
  if (props.name === 'card') {
    return (
      <svg viewBox='0 0 24 24' width='19' height='19' fill='none'>
        <rect
          x='3.6'
          y='6.2'
          width='16.8'
          height='11.6'
          rx='1.8'
          stroke='currentColor'
          strokeWidth='1.6'
        />
        <path d='M3.6 10h16.8' stroke='currentColor' strokeWidth='1.6' />
      </svg>
    )
  }
  return (
    <svg viewBox='0 0 24 24' width='19' height='19' fill='none'>
      <circle cx='12' cy='12' r='7.2' stroke='currentColor' strokeWidth='1.6' />
      <path
        d='M12 8.2V12l2.6 1.8'
        stroke='currentColor'
        strokeWidth='1.6'
        strokeLinecap='round'
      />
    </svg>
  )
}
