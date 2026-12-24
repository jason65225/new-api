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

import { ConfirmDialog } from '@/components/confirm-dialog'
import { CopyButton } from '@/components/copy-button'
import { EmptyState } from '@/components/empty-state'
import { SectionPageLayout } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { handleServerError } from '@/lib/handle-server-error'

import {
  deleteMediaAsset,
  getMediaAssets,
  mediaPublicUrl,
  uploadMediaAsset,
} from './api'
import type { MediaAsset, MediaKind, MediaReference } from './types'

export function MediaLibrary() {
  const { t } = useTranslation()
  const fileRef = useRef<HTMLInputElement>(null)
  const [kind, setKind] = useState('')
  const [keyword, setKeyword] = useState('')
  const [uploadKind, setUploadKind] = useState<MediaKind>('image')
  const [deleteRow, setDeleteRow] = useState<MediaAsset | undefined>()
  const [references, setReferences] = useState<MediaReference[]>([])
  const [deleting, setDeleting] = useState(false)

  const query = useQuery({
    queryKey: ['admin-media', kind, keyword],
    queryFn: async () => {
      const result = await getMediaAssets({
        p: 1,
        page_size: 100,
        kind: kind || undefined,
        keyword: keyword || undefined,
      })
      return result.data?.items || []
    },
  })

  const handleUpload = async (file: File | undefined) => {
    if (!file) return
    try {
      const result = await uploadMediaAsset(file, uploadKind)
      if (!result.success) {
        toast.error(result.message || t('Upload failed'))
        return
      }
      toast.success(t('Uploaded successfully'))
      void query.refetch()
    } catch (error) {
      handleServerError(error)
    }
  }

  const confirmDelete = async (force: boolean) => {
    if (!deleteRow) return
    setDeleting(true)
    try {
      const result = await deleteMediaAsset(deleteRow.id, force)
      if (!result.success) {
        setReferences(result.references || [])
        toast.error(result.message || t('Delete failed'))
        return
      }
      toast.success(t('Media deleted'))
      setDeleteRow(undefined)
      setReferences([])
      void query.refetch()
    } catch (error) {
      handleServerError(error)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <SectionPageLayout>
        <SectionPageLayout.Title>{t('Media Library')}</SectionPageLayout.Title>
        <SectionPageLayout.Actions>
          <NativeSelect
            value={uploadKind}
            onChange={(event) => setUploadKind(event.target.value as MediaKind)}
          >
            <option value='icon'>{t('Icon')}</option>
            <option value='image'>{t('Image')}</option>
            <option value='video'>{t('Video')}</option>
          </NativeSelect>
          <Button size='sm' onClick={() => fileRef.current?.click()}>
            {t('Upload')}
          </Button>
          <input
            ref={fileRef}
            type='file'
            className='hidden'
            onChange={(event) => {
              void handleUpload(event.target.files?.[0])
              event.target.value = ''
            }}
          />
        </SectionPageLayout.Actions>
        <SectionPageLayout.Content>
          <div className='mb-4 flex flex-wrap gap-2'>
            <NativeSelect
              value={kind}
              onChange={(event) => setKind(event.target.value)}
            >
              <option value=''>{t('All types')}</option>
              <option value='icon'>{t('Icon')}</option>
              <option value='image'>{t('Image')}</option>
              <option value='video'>{t('Video')}</option>
            </NativeSelect>
            <Input
              value={keyword}
              placeholder={t('Search media')}
              onChange={(event) => setKeyword(event.target.value)}
            />
          </div>
          {query.data && query.data.length === 0 ? (
            <EmptyState title={t('No media files yet')} />
          ) : (
            <div className='grid grid-cols-2 gap-4 md:grid-cols-4'>
              {(query.data || []).map((item) => {
                const url = item.url || mediaPublicUrl(item.id)
                return (
                  <div key={item.id} className='rounded-md border p-3'>
                    {item.media_kind === 'video' ? (
                      <video src={url} controls className='h-28 w-full' />
                    ) : (
                      <img
                        src={url}
                        alt={item.original_name}
                        className='h-28 w-full object-contain'
                      />
                    )}
                    <div className='mt-2 truncate text-sm'>
                      {item.original_name}
                    </div>
                    <div className='mt-2 flex gap-2'>
                      <CopyButton value={url} />
                      <Button
                        size='sm'
                        variant='destructive'
                        onClick={() => {
                          setReferences([])
                          setDeleteRow(item)
                        }}
                      >
                        {t('Delete')}
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </SectionPageLayout.Content>
      </SectionPageLayout>
      <ConfirmDialog
        destructive
        open={!!deleteRow}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteRow(undefined)
            setReferences([])
          }
        }}
        title={t('Delete media')}
        desc={
          references.length > 0
            ? t('This file is used by {{names}}. Delete it anyway?', {
                names: references.map((item) => item.public_id).join(', '),
              })
            : t('This file will be removed from the media library.')
        }
        confirmText={references.length > 0 ? t('Force delete') : t('Delete')}
        isLoading={deleting}
        handleConfirm={() => {
          void confirmDelete(references.length > 0)
        }}
      />
    </>
  )
}
