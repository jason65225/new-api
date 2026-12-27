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
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

type CatalogHeroMetric = {
  value: string
  label: string
}

type CatalogHeroProps = {
  eyebrow: string
  title: string
  accent: string
  description: ReactNode
  metrics?: CatalogHeroMetric[]
  aside?: ReactNode
  children?: ReactNode
}

export function CatalogHero(props: CatalogHeroProps) {
  const { i18n } = useTranslation()
  const language = i18n.resolvedLanguage || i18n.language
  const spacer = heroTitleSpacer(language, props.title)

  return (
    <header className='nocto-catalog-hero'>
      <div className='nocto-catalog-hero-copy'>
        <p className='nocto-catalog-kicker'>
          <span className='nocto-catalog-kicker-dot' aria-hidden='true' />
          {props.eyebrow}
        </p>
        <h1>
          {props.title}
          {spacer}
          <span>{props.accent}</span>
        </h1>
        <p>{props.description}</p>
        {props.children}
      </div>
      {props.aside}
      {props.metrics && props.metrics.length > 0 ? (
        <div
          className={
            props.metrics.length === 1
              ? 'nocto-catalog-metrics is-single'
              : 'nocto-catalog-metrics'
          }
        >
          {props.metrics.map((metric) => (
            <div key={metric.label} className='nocto-catalog-metric'>
              <strong>{metric.value}</strong>
              <span>{metric.label}</span>
            </div>
          ))}
        </div>
      ) : null}
    </header>
  )
}

function heroTitleSpacer(language: string, title: string): string {
  const locale = language.trim().toLowerCase()
  const cjk =
    locale.startsWith('zh') ||
    locale.startsWith('ja') ||
    locale === 'zhtw' ||
    locale === 'zhcn'
  if (!cjk) return ' '
  if (/[A-Za-z0-9]$/.test(title.trim())) return ' '
  return ''
}
