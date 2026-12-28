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

import { Button } from '@/components/ui/button'

type CapabilityMediaPreviewProps = {
  url: string
  variant: 'icon' | 'cover'
  coverType?: string
  onChange: () => void
  onClear: () => void
}

function isVideoCover(coverType: string | undefined, url: string): boolean {
  if (coverType === 'video') return true
  if (coverType === 'image') return false
  return /\.(mp4|webm|mov)(\?|#|$)/i.test(url)
}

export function CapabilityMediaPreview(props: CapabilityMediaPreviewProps) {
  const { t } = useTranslation()
  const video =
    props.variant === 'cover' && isVideoCover(props.coverType, props.url)
  return (
    <div className='flex items-center gap-3'>
      {video ? (
        <video
          src={props.url}
          controls
          muted
          playsInline
          aria-label={t('Cover preview')}
          className='h-24 w-40 rounded-md border object-contain'
        />
      ) : (
        <img
          src={props.url}
          alt={
            props.variant === 'icon' ? t('Icon preview') : t('Cover preview')
          }
          className={
            props.variant === 'icon'
              ? 'h-12 w-12 rounded-md border object-contain'
              : 'h-24 w-40 rounded-md border object-contain'
          }
        />
      )}
      <div className='flex gap-2'>
        <Button type='button' variant='outline' onClick={props.onChange}>
          {t('Change')}
        </Button>
        <Button type='button' variant='outline' onClick={props.onClear}>
          {t('Clear')}
        </Button>
      </div>
    </div>
  )
}
