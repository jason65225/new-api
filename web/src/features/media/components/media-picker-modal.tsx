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
import { useQuery } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Dialog } from '@/components/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { handleServerError } from '@/lib/handle-server-error'

import { getMediaAssets, mediaPublicUrl, uploadMediaAsset } from '../api'
import type { MediaKind, MediaPickResult } from '../types'
import { MediaUploadProgress } from './media-upload-progress'

type MediaPickerModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  kinds: MediaKind[]
  onPick: (pick: MediaPickResult) => void
}

export function MediaPickerModal(props: MediaPickerModalProps) {
  const { t } = useTranslation()
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadState, setUploadState] = useState<{
    filename: string
    percent: number
  } | null>(null)
  const [uploadError, setUploadError] = useState('')
  const fallbackKind = props.kinds[0] || 'image'
  const query = useQuery({
    queryKey: ['media-picker', props.kinds.join(',')],
    queryFn: async () => {
      const pages = await Promise.all(
        props.kinds.map((item) =>
          getMediaAssets({ p: 1, page_size: 50, kind: item })
        )
      )
      return pages.flatMap((page) => page.data?.items || [])
    },
    enabled: props.open,
  })

  const handleUpload = async (file: File | undefined) => {
    if (!file) return
    setUploading(true)
    setUploadError('')
    setUploadState({ filename: file.name, percent: 0 })
    try {
      let uploadKind = fallbackKind
      const lowerName = file.name.toLowerCase()
      if (
        props.kinds.includes('video') &&
        (file.type.startsWith('video/') ||
          lowerName.endsWith('.mp4') ||
          lowerName.endsWith('.webm') ||
          lowerName.endsWith('.mov'))
      ) {
        uploadKind = 'video'
      } else if (fallbackKind === 'video' && props.kinds.includes('image')) {
        uploadKind = 'image'
      }
      const result = await uploadMediaAsset(file, uploadKind, (percent) => {
        setUploadState({ filename: file.name, percent })
      })
      if (!result.success || !result.data) {
        const message = result.message ? t(result.message) : t('Upload failed')
        setUploadError(message)
        toast.error(message)
        return
      }
      setUploadState({ filename: file.name, percent: 100 })
      props.onPick({
        url: result.data.url || mediaPublicUrl(result.data.id),
        media_kind: result.data.media_kind,
      })
      props.onOpenChange(false)
    } catch (error) {
      const message = t('Upload failed')
      setUploadError(message)
      handleServerError(error, message)
    } finally {
      setUploading(false)
      setUploadState(null)
    }
  }

  return (
    <Dialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={t('Choose from Media Library')}
      description={t('Pick an existing file or upload a new one')}
    >
      <div className='grid gap-3'>
        <div className='flex items-center gap-2'>
          <Button
            type='button'
            variant='outline'
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
          >
            {uploading ? t('Uploading...') : t('Upload')}
          </Button>
          <Input
            ref={fileRef}
            type='file'
            className='hidden'
            onChange={(event) => {
              void handleUpload(event.target.files?.[0])
              event.target.value = ''
            }}
          />
        </div>
        {uploadState ? (
          <MediaUploadProgress
            filename={uploadState.filename}
            percent={uploadState.percent}
          />
        ) : null}
        {uploadError ? (
          <p className='text-destructive text-sm' role='alert'>
            {uploadError}
          </p>
        ) : null}
        <div className='grid grid-cols-2 gap-3 sm:grid-cols-3'>
          {(query.data || []).map((item) => {
            const url = item.url || mediaPublicUrl(item.id)
            return (
              <button
                key={item.id}
                type='button'
                className='hover:border-primary rounded-md border p-2 text-left'
                onClick={() => {
                  props.onPick({ url, media_kind: item.media_kind })
                  props.onOpenChange(false)
                }}
              >
                {item.media_kind === 'video' ? (
                  <video src={url} className='h-20 w-full object-cover' />
                ) : (
                  <img
                    src={url}
                    alt={item.original_name}
                    className='h-20 w-full object-contain'
                  />
                )}
                <div className='mt-1 truncate text-xs'>
                  {item.original_name}
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </Dialog>
  )
}
