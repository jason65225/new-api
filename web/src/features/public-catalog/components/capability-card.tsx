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
import { useTranslation } from 'react-i18next'

import { CopyButton } from '@/components/copy-button'
import type { PublicCapability } from '@/features/capabilities/types'
import { useAuthStore } from '@/stores/auth-store'

import { capabilityPriceSummary } from '../lib/billing'
import {
  capabilityDisplayDescription,
  capabilityDisplayName,
} from '../lib/catalog'
import { CapabilityCover } from './capability-cover'

type CapabilityCardProps = {
  capability: PublicCapability
}

export function CapabilityCard(props: CapabilityCardProps) {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((s) => s.auth.user)
  const language = i18n.resolvedLanguage || i18n.language
  const name = capabilityDisplayName(props.capability, language)
  const description = capabilityDisplayDescription(props.capability, language)
  const price = capabilityPriceSummary(props.capability)
  const integrateHref = user ? '/keys' : '/sign-up'

  return (
    <article className='nocto-cap-card'>
      <CapabilityCover capability={props.capability} title={name} />
      <div className='nocto-cap-card-body'>
        <div className='nocto-cap-card-heading'>
          <h2>{name}</h2>
          <span className='nocto-cap-badge'>{priceBadge(props, price, t)}</span>
        </div>
        <p>{description}</p>
        <div className='nocto-cap-id'>
          <code>{props.capability.public_id}</code>
          <CopyButton
            value={props.capability.public_id}
            size='sm'
            variant='outline'
            className='nocto-copy-btn'
            aria-label={t('Copy ID')}
          >
            {t('Copy ID')}
          </CopyButton>
        </div>
        <div className='nocto-cap-actions'>
          <Link
            to='/docs'
            search={{ capability: props.capability.public_id }}
            hash={props.capability.public_id}
            className='nocto-cap-secondary'
          >
            {t('View Docs')}
          </Link>
          <Link to={integrateHref} className='nocto-cap-primary'>
            {t('Start Integrating')}
          </Link>
        </div>
      </div>
    </article>
  )
}

function priceBadge(
  props: CapabilityCardProps,
  price: ReturnType<typeof capabilityPriceSummary>,
  t: (key: string) => string
): string {
  if (props.capability.is_free) return t(price.billingKey)
  if (props.capability.billing_mode === 'per_token') {
    return `${t(price.billingKey)} · ${price.priceLabel}`
  }
  return `${t(price.billingKey)} · ${price.priceLabel} / ${t(price.unitKey)}`
}
