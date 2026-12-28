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

import { categoryLabelKey } from '../lib/catalog'

type CatalogToolbarProps = {
  categories: string[]
  category: string
  query: string
  searchPlaceholder: string
  onCategoryChange: (category: string) => void
  onQueryChange: (query: string) => void
}

export function CatalogToolbar(props: CatalogToolbarProps) {
  const { t } = useTranslation()
  const pills = ['all', ...props.categories]

  return (
    <div className='nocto-catalog-toolbar'>
      <div className='nocto-catalog-pills' role='tablist' aria-label={t('All')}>
        {pills.map((category) => {
          const active = props.category === category
          const label =
            category === 'all' ? t('All') : t(categoryLabelKey(category))
          return (
            <button
              key={category}
              type='button'
              role='tab'
              aria-selected={active}
              className={active ? 'nocto-pill is-active' : 'nocto-pill'}
              onClick={() => props.onCategoryChange(category)}
            >
              {label}
            </button>
          )
        })}
      </div>
      <label className='nocto-catalog-search'>
        <span className='sr-only'>{props.searchPlaceholder}</span>
        <svg
          viewBox='0 0 24 24'
          width='15'
          height='15'
          fill='none'
          aria-hidden='true'
        >
          <circle
            cx='11'
            cy='11'
            r='6.25'
            stroke='currentColor'
            strokeWidth='1.7'
          />
          <path
            d='M16.2 16.2 20 20'
            stroke='currentColor'
            strokeWidth='1.7'
            strokeLinecap='round'
          />
        </svg>
        <input
          value={props.query}
          onChange={(event) => props.onQueryChange(event.target.value)}
          placeholder={props.searchPlaceholder}
        />
      </label>
    </div>
  )
}
