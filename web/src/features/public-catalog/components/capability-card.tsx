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
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { CopyButton } from '@/components/copy-button'
import type { PublicCapability } from '@/features/capabilities/types'

import { capabilityCardPriceLabel } from '../lib/billing'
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
  const [hovered, setHovered] = useState(false)
  const id = useId()
  const language = i18n.resolvedLanguage || i18n.language
  const name = capabilityDisplayName(props.capability, language)
  const description = capabilityDisplayDescription(props.capability, language)

  return (
    <article
      className='nocto-cap-card'
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse' || event.pointerType === 'pen') {
          setHovered(true)
        }
      }}
      onPointerLeave={() => setHovered(false)}
    >
      <CapabilityCover
        capability={props.capability}
        title={name}
        hovered={hovered}
      />
      <div className='nocto-cap-card-body'>
        <Link
          to='/docs'
          search={{ capability: props.capability.public_id }}
          hash={props.capability.public_id}
          className='nocto-cap-card-link'
          aria-labelledby={[
            `${id}-title`,
            `${id}-description`,
            `${id}-docs`,
          ].join(' ')}
        >
          <h2 id={`${id}-title`}>{name}</h2>
          <p id={`${id}-description`}>{description}</p>
        </Link>
        <div className='nocto-cap-id-row'>
          <code className='nocto-cap-id'>{props.capability.public_id}</code>
          <CopyButton
            value={props.capability.public_id}
            size='sm'
            variant='outline'
            className='nocto-copy-btn nocto-cap-card-copy'
            notify
            successMessage={t('Copied')}
            aria-label={t('Copy')}
          >
            {t('Copy')}
          </CopyButton>
        </div>
        <div className='nocto-cap-actions'>
          <span className='nocto-cap-badge'>
            {capabilityCardPriceLabel(props.capability, t)}
          </span>
          <span id={`${id}-docs`} className='nocto-cap-primary'>
            {t('API Docs')}
          </span>
        </div>
      </div>
    </article>
  )
}
