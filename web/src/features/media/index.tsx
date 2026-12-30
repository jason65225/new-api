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
import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { CopyButton } from '@/components/copy-button'
import { EmptyState } from '@/components/empty-state'
import { SectionPageLayout } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { handleServerError } from '@/lib/handle-server-error'

import {
  deleteMediaAsset,
  getMediaAssets,
  mediaPublicUrl,
  uploadMediaAsset,
} from './api'
import { MediaUploadProgress } from './components/media-upload-progress'
import type { MediaAsset, MediaKind, MediaReference } from './types'
import '@/features/capabilities/nocto-admin.css'

type UsageFilter = 'all' | 'in_use' | 'unused'

export function MediaLibrary() {
  const { t } = useTranslation()
  const fileRef = useRef<HTMLInputElement>(null)
  const [kind, setKind] = useState('')
  const [keyword, setKeyword] = useState('')
  const [usage, setUsage] = useState<UsageFilter>('all')
  const [uploadKind, setUploadKind] = useState<MediaKind>('image')
  const [deleteRow, setDeleteRow] = useState<MediaAsset | undefined>()
  const [references, setReferences] = useState<MediaReference[]>([])
  const [deleting, setDeleting] = useState(false)
  const [selecting, setSelecting] = useState(false)
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [batchOpen, setBatchOpen] = useState(false)
  const [batchProgress, setBatchProgress] = useState('')
  const [uploadState, setUploadState] = useState<{
    filename: string
    percent: number
  } | null>(null)
  const [uploadError, setUploadError] = useState('')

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

  const items = useMemo(() => {
    return (query.data || []).filter((item) => {
      if (usage === 'in_use') return Boolean(item.in_use)
      if (usage === 'unused') return !item.in_use
      return true
    })
  }, [query.data, usage])

  const selectedItems = items.filter((item) => selectedIds.includes(item.id))
  const selectedInUse = selectedItems.filter((item) => item.in_use)
  const selectedUnused = selectedItems.filter((item) => !item.in_use)
  const inUseNames = selectedInUse
    .flatMap((item) =>
      (item.used_by || []).map((ref) => ref.name || ref.public_id)
    )
    .filter(Boolean)
    .join(', ')

  const handleUpload = async (file: File | undefined) => {
    if (!file) return
    setUploadError('')
    setUploadState({ filename: file.name, percent: 0 })
    try {
      const result = await uploadMediaAsset(file, uploadKind, (percent) => {
        setUploadState({ filename: file.name, percent })
      })
      if (!result.success) {
        const message = result.message ? t(result.message) : t('Upload failed')
        setUploadError(message)
        toast.error(message)
        return
      }
      setUploadState({ filename: file.name, percent: 100 })
      toast.success(t('Uploaded successfully'))
      void query.refetch()
    } catch (error) {
      const message = t('Upload failed')
      setUploadError(message)
      handleServerError(error, message)
    } finally {
      setUploadState(null)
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

  const toggleSelected = (id: number, checked: boolean) => {
    setSelectedIds((prev) => {
      if (checked) return prev.includes(id) ? prev : [...prev, id]
      return prev.filter((item) => item !== id)
    })
  }

  const exitSelection = () => {
    setSelecting(false)
    setSelectedIds([])
    setBatchOpen(false)
    setBatchProgress('')
  }

  const deleteSelected = async (mode: 'unused' | 'all') => {
    const targets =
      mode === 'unused'
        ? selectedItems.filter((item) => !item.in_use)
        : selectedItems
    if (targets.length === 0) {
      toast.error(t('No unused media selected'))
      return
    }
    setDeleting(true)
    let failed = 0
    try {
      for (let index = 0; index < targets.length; index++) {
        const item = targets[index]
        setBatchProgress(
          t('Deleting {{current}} / {{total}}', {
            current: index + 1,
            total: targets.length,
          })
        )
        const result = await deleteMediaAsset(
          item.id,
          mode === 'all' && Boolean(item.in_use)
        )
        if (!result.success) failed += 1
      }
      if (failed > 0) {
        toast.error(
          t('Deleted {{ok}} files, {{failed}} failed', {
            ok: targets.length - failed,
            failed,
          })
        )
      } else {
        toast.success(t('Media deleted'))
      }
      exitSelection()
      void query.refetch()
    } catch (error) {
      handleServerError(error)
    } finally {
      setDeleting(false)
      setBatchProgress('')
    }
  }

  const usedNames = (deleteRow?.used_by || references)
    .map((item) => item.name || item.public_id)
    .filter(Boolean)
    .join(', ')
  let deleteDesc = t('This file will be removed from the media library.')
  let deleteConfirm = t('Delete')
  if (deleteRow?.locked) {
    deleteDesc = t('This file is used by showcase samples and cannot be deleted.')
    deleteConfirm = t('Close')
  } else if (deleteRow?.in_use || references.length > 0) {
    deleteDesc = t('This file is used by {{names}}. Delete it anyway?', {
      names: usedNames,
    })
    deleteConfirm = t('Force delete')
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
            <option value='audio'>{t('Audio')}</option>
          </NativeSelect>
          <Button
            size='sm'
            disabled={!!uploadState}
            onClick={() => fileRef.current?.click()}
          >
            {uploadState ? t('Uploading...') : t('Upload')}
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
          {uploadState ? (
            <div className='mb-4'>
              <MediaUploadProgress
                filename={uploadState.filename}
                percent={uploadState.percent}
              />
            </div>
          ) : null}
          {uploadError ? (
            <p className='text-destructive mb-4 text-sm' role='alert'>
              {uploadError}
            </p>
          ) : null}
          <div className='mb-4 flex flex-wrap items-center gap-2'>
            <div className='nocto-filter-pills'>
              {(
                [
                  ['all', t('All')],
                  ['in_use', t('In use')],
                  ['unused', t('Unused')],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type='button'
                  className={`nocto-fpill${usage === value ? ' active' : ''}`}
                  onClick={() => setUsage(value)}
                >
                  {label}
                </button>
              ))}
            </div>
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
            <div className='ml-auto flex flex-wrap items-center gap-2'>
              {selecting ? (
                <>
                  <span className='text-muted-foreground text-sm'>
                    {t('{{count}} selected', { count: selectedItems.length })}
                  </span>
                  <Button
                    size='sm'
                    variant='outline'
                    onClick={() => setSelectedIds(items.map((item) => item.id))}
                  >
                    {t('Select all')}
                  </Button>
                  <Button size='sm' variant='outline' onClick={exitSelection}>
                    {t('Cancel')}
                  </Button>
                  <Button
                    size='sm'
                    variant='destructive'
                    disabled={selectedItems.length === 0 || deleting}
                    onClick={() => setBatchOpen(true)}
                  >
                    {t('Batch delete')}
                  </Button>
                </>
              ) : (
                <Button
                  size='sm'
                  variant='outline'
                  onClick={() => setSelecting(true)}
                >
                  {t('Select')}
                </Button>
              )}
            </div>
          </div>
          {items.length === 0 ? (
            <EmptyState title={t('No media files yet')} />
          ) : (
            <div className='grid grid-cols-2 gap-4 md:grid-cols-4'>
              {items.map((item) => {
                const url = item.url || mediaPublicUrl(item.id)
                const names = (item.used_by || [])
                  .map((ref) => ref.name || ref.public_id)
                  .join(', ')
                const checked = selectedIds.includes(item.id)
                return (
                  <div
                    key={item.id}
                    className='nocto-media-card relative rounded-md border p-3'
                  >
                    {selecting ? (
                      <div className='absolute top-2 left-2 z-10'>
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(value) =>
                            toggleSelected(item.id, value === true)
                          }
                          aria-label={item.original_name}
                        />
                      </div>
                    ) : null}
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <span
                            className={`nocto-media-badge ${item.in_use ? 'in-use' : 'unused'}`}
                          />
                        }
                      >
                        {item.in_use ? t('In use') : t('Unused')}
                      </TooltipTrigger>
                      {item.in_use ? (
                        <TooltipContent>
                          {names || t('Used by capabilities')}
                        </TooltipContent>
                      ) : null}
                    </Tooltip>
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
                          setReferences(item.used_by || [])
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
        desc={deleteDesc}
        confirmText={deleteConfirm}
        isLoading={deleting}
        handleConfirm={() => {
          if (deleteRow?.locked) {
            setDeleteRow(undefined)
            return
          }
          void confirmDelete(Boolean(deleteRow?.in_use) || references.length > 0)
        }}
      />
      <Dialog open={batchOpen} onOpenChange={setBatchOpen}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>{t('Batch delete')}</DialogTitle>
            <DialogDescription>
              {selectedInUse.length > 0
                ? t(
                    '{{count}} selected files are still in use{{names}}. Choose whether to delete only unused files or delete everything.',
                    {
                      count: selectedInUse.length,
                      names: inUseNames ? `: ${inUseNames}` : '',
                    }
                  )
                : t('Delete {{count}} selected media files?', {
                    count: selectedItems.length,
                  })}
            </DialogDescription>
          </DialogHeader>
          {batchProgress ? (
            <p className='text-muted-foreground text-sm'>{batchProgress}</p>
          ) : null}
          <DialogFooter>
            <Button
              variant='outline'
              disabled={deleting}
              onClick={() => setBatchOpen(false)}
            >
              {t('Cancel')}
            </Button>
            {selectedInUse.length > 0 ? (
              <>
                <Button
                  variant='outline'
                  disabled={deleting || selectedUnused.length === 0}
                  onClick={() => void deleteSelected('unused')}
                >
                  {t('Delete unused only')}
                </Button>
                <Button
                  variant='destructive'
                  disabled={deleting}
                  onClick={() => void deleteSelected('all')}
                >
                  {t('Delete all selected')}
                </Button>
              </>
            ) : (
              <Button
                variant='destructive'
                disabled={deleting}
                onClick={() => void deleteSelected('all')}
              >
                {t('Batch delete')}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
