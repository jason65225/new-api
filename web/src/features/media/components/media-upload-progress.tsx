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

import { Progress } from '@/components/ui/progress'

type MediaUploadProgressProps = {
  filename: string
  percent: number
}

export function MediaUploadProgress(props: MediaUploadProgressProps) {
  const { t } = useTranslation()
  return (
    <div className='grid gap-1' aria-live='polite'>
      <div className='flex items-center justify-between gap-2 text-sm'>
        <span className='truncate'>{props.filename}</span>
        <span className='tabular-nums'>{`${props.percent}%`}</span>
      </div>
      <Progress
        value={props.percent}
        aria-label={t('Upload progress')}
        className='w-full'
      />
    </div>
  )
}
