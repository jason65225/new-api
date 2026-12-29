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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Dialog } from '@/components/dialog'
import type { PublicCapability } from '@/features/capabilities/types'

import { categoryLabelKey } from '../lib/catalog'
import { isVideoMediaUrl } from '../lib/sanitize'
import { CategoryGlyph } from './category-glyph'

type CapabilityCoverProps = {
  capability: PublicCapability
  title: string
}

export function CapabilityCover(props: CapabilityCoverProps) {
  const { t } = useTranslation()
  const [previewOpen, setPreviewOpen] = useState(false)
  const [broken, setBroken] = useState(false)
  const mediaUrl = props.capability.cover_url || props.capability.icon_url
  const video = Boolean(
    mediaUrl && isVideoMediaUrl(mediaUrl, props.capability.cover_type)
  )

  if (!mediaUrl || broken) {
    return (
      <div
        className='nocto-cap-cover nocto-cap-cover-fallback'
        aria-hidden='true'
      >
        <CategoryGlyph category={props.capability.category || 'other'} />
        <span className='nocto-cap-cover-pill'>
          {t(categoryLabelKey(props.capability.category || 'other'))}
        </span>
      </div>
    )
  }

  if (video) {
    return (
      <>
        <button
          type='button'
          className='nocto-cap-cover nocto-cap-cover-video'
          onClick={() => setPreviewOpen(true)}
          aria-label={t('Preview demo')}
        >
          <video src={mediaUrl} muted playsInline preload='metadata' />
          <span className='nocto-cap-cover-pill'>
            {t(categoryLabelKey(props.capability.category || 'video'))}
          </span>
          <span className='nocto-cap-play'>{t('Play')}</span>
        </button>
        <Dialog
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          title={props.title}
          contentClassName='bg-[#0B0D0F] text-white sm:max-w-3xl'
        >
          <video
            src={mediaUrl}
            controls
            autoPlay
            className='w-full rounded-xl bg-black'
          />
        </Dialog>
      </>
    )
  }

  return (
    <div className='nocto-cap-cover'>
      <img src={mediaUrl} alt={props.title} onError={() => setBroken(true)} />
      <span className='nocto-cap-cover-pill'>
        {t(categoryLabelKey(props.capability.category || 'image'))}
      </span>
    </div>
  )
}
