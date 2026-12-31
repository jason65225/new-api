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
import { useNavigate } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { SectionPageLayout } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { api } from '@/lib/api'
import { handleServerError } from '@/lib/handle-server-error'

import { getAdminCapabilities } from './api'
import { capabilityDisplayName, parseI18nField } from './lib/i18n-fields'
import './nocto-admin.css'
import type { Capability } from './types'

type FeaturedItem = { capability_id: number; sample_id: number }
type ShowcaseSample = {
  id: number
  title_i18n?: string
  status?: string
}

const FEATURED_WARN_ABOVE = 8
const MIN_FEATURED_VISIBLE = 3

export function HomeFeaturedPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const [rows, setRows] = useState<FeaturedItem[] | null>(null)
  const [selectedAddId, setSelectedAddId] = useState<string>('')
  const [saving, setSaving] = useState(false)

  const capabilitiesQuery = useQuery({
    queryKey: ['capabilities-admin-all'],
    queryFn: async () => {
      const res = await getAdminCapabilities({ p: 1, page_size: 200 })
      return (res.data?.items || []) as Capability[]
    },
  })

  const capabilities = capabilitiesQuery.data || []

  const featuredQuery = useQuery({
    queryKey: ['home-featured-admin'],
    queryFn: async () => {
      const res = await api.get('/api/capability/home-featured')
      return (res.data?.data || []) as FeaturedItem[]
    },
  })

  const samplesQuery = useQuery({
    queryKey: [
      'home-featured-samples',
      capabilities.map((item) => item.id).join(','),
    ],
    enabled: capabilities.length > 0,
    queryFn: async () => {
      const out: Record<number, ShowcaseSample[]> = {}
      await Promise.all(
        capabilities.map(async (capability) => {
          const res = await api.get(
            `/api/capability/${capability.id}/showcase`
          )
          out[capability.id] = (res.data?.data?.samples || []) as ShowcaseSample[]
        })
      )
      return out
    },
  })

  const items = rows ?? featuredQuery.data ?? []
  const samplesByCap = samplesQuery.data || {}
  const capabilityMap = useMemo(
    () => new Map(capabilities.map((item) => [item.id, item])),
    [capabilities]
  )
  const selectedIds = useMemo(
    () => new Set(items.map((item) => item.capability_id)),
    [items]
  )
  const availableToAdd = useMemo(
    () =>
      capabilities.filter(
        (cap) => cap.enabled && !selectedIds.has(cap.id)
      ),
    [capabilities, selectedIds]
  )

  function move(index: number, delta: number) {
    const nextIndex = index + delta
    if (nextIndex < 0 || nextIndex >= items.length) return
    const next = [...items]
    const [picked] = next.splice(index, 1)
    next.splice(nextIndex, 0, picked)
    setRows(next)
  }

  function handleAdd() {
    const capId = Number(selectedAddId)
    if (!capId || selectedIds.has(capId)) return
    const published = (samplesByCap[capId] || []).filter(
      (sample) => sample.status === 'published'
    )
    setRows([
      ...items,
      { capability_id: capId, sample_id: published[0]?.id || 0 },
    ])
    setSelectedAddId('')
  }

  async function handleSave() {
    setSaving(true)
    try {
      await api.put('/api/capability/home-featured', items)
      toast.success(t('Saved'))
      setRows(null)
      await featuredQuery.refetch()
    } catch (error) {
      handleServerError(error)
    } finally {
      setSaving(false)
    }
  }

  const language = i18n.resolvedLanguage || i18n.language

  return (
    <SectionPageLayout>
      <SectionPageLayout.Content>
        <div className='nocto-admin-page'>
          <div className='page-head'>
            <div>
              <h1 className='page-title'>{t('Home Featured')}</h1>
              <p className='page-sub'>
                {t(
                  'Choose enabled capabilities and their published showcase samples for the homepage featured section.'
                )}
              </p>
            </div>
            <div className='flex items-center gap-3'>
              <span className='text-muted-foreground text-sm font-medium'>
                {t('Featured selected: {{count}}', { count: items.length })}
              </span>
              <Button
                type='button'
                disabled={saving}
                onClick={() => void handleSave()}
              >
                {saving ? t('Saving...') : t('Save')}
              </Button>
            </div>
          </div>

          {items.length > FEATURED_WARN_ABOVE ? (
            <div
              className='card mb-4 border-amber-500/40 bg-amber-500/10 p-3.5 text-sm text-amber-200'
              role='status'
            >
              {t(
                'More than 8 capabilities are selected. The homepage featured section may become crowded; consider keeping 8 or fewer.'
              )}
            </div>
          ) : null}

          {items.length < MIN_FEATURED_VISIBLE ? (
            <div
              className='card mb-4 border-amber-500/40 bg-amber-500/10 p-3.5 text-sm text-amber-200'
              role='status'
            >
              {t(
                'The homepage hides the featured section when fewer than 3 capabilities are selected.'
              )}
            </div>
          ) : null}

          <div className='card mb-4 p-4'>
            <div className='flex flex-wrap items-center gap-3'>
              <NativeSelect
                aria-label={t('Add featured capability')}
                value={selectedAddId}
                disabled={availableToAdd.length === 0}
                onChange={(event) => setSelectedAddId(event.target.value)}
                className='min-w-[260px] flex-1'
              >
                <option value=''>
                  {availableToAdd.length === 0
                    ? t('No more enabled capabilities available')
                    : t('Select an enabled capability to add')}
                </option>
                {availableToAdd.map((cap) => (
                  <option key={cap.id} value={cap.id}>
                    {capabilityDisplayName(cap.name_i18n, language)} ({cap.public_id})
                  </option>
                ))}
              </NativeSelect>
              <Button
                type='button'
                variant='outline'
                disabled={!selectedAddId}
                onClick={handleAdd}
              >
                {t('Add featured capability')}
              </Button>
            </div>
          </div>

          <div className='card p-4'>
            {items.length === 0 ? (
              <p className='text-muted-foreground py-6 text-center text-sm'>
                {t('No featured capabilities selected yet.')}
              </p>
            ) : (
              <div className='space-y-3'>
                {items.map((row, index) => {
                  const cap = capabilityMap.get(row.capability_id)
                  const published = (samplesByCap[row.capability_id] || []).filter(
                    (sample) => sample.status === 'published'
                  )
                  const displayName = cap
                    ? capabilityDisplayName(cap.name_i18n, language)
                    : `#${row.capability_id}`
                  return (
                    <div
                      key={`${row.capability_id}-${index}`}
                      className='border-border/60 flex flex-wrap items-center gap-3 rounded-lg border p-3'
                    >
                      <span className='text-muted-foreground w-6 text-center font-mono text-xs'>
                        {index + 1}
                      </span>
                      <div className='min-w-[200px] flex-1'>
                        <div className='font-medium'>{displayName}</div>
                        <div className='text-muted-foreground font-mono text-xs'>
                          {cap?.public_id || `#${row.capability_id}`}
                        </div>
                      </div>
                      <NativeSelect
                        aria-label={t('Choose a published sample')}
                        value={row.sample_id}
                        disabled={published.length === 0}
                        onChange={(event) => {
                          const next = [...items]
                          next[index] = {
                            ...row,
                            sample_id: Number(event.target.value),
                          }
                          setRows(next)
                        }}
                        className='min-w-[200px]'
                      >
                        <option
                          value={published.length === 0 ? row.sample_id : 0}
                        >
                          {published.length > 0
                            ? t('Choose a published sample')
                            : samplesQuery.isPending
                              ? t('Loading...')
                              : samplesQuery.isError
                                ? t('Failed to load samples')
                                : t('No published samples yet')}
                        </option>
                        {published.map((sample) => {
                          const titles = parseI18nField(sample.title_i18n) as Record<string, string | undefined>
                          return (
                            <option key={sample.id} value={sample.id}>
                              {titles[language] || titles.en || `#${sample.id}`}
                            </option>
                          )
                        })}
                      </NativeSelect>
                      <div className='flex flex-wrap items-center gap-1.5'>
                        <Button
                          type='button'
                          variant='outline'
                          size='sm'
                          disabled={!cap}
                          onClick={() =>
                            void navigate({
                              to: '/capability-management',
                              search: { edit: row.capability_id },
                            })
                          }
                        >
                          {t('Edit capability')}
                        </Button>
                        <Button
                          type='button'
                          variant='outline'
                          size='sm'
                          disabled={index === 0}
                          aria-label={t('Move up')}
                          onClick={() => move(index, -1)}
                        >
                          ↑
                        </Button>
                        <Button
                          type='button'
                          variant='outline'
                          size='sm'
                          disabled={index === items.length - 1}
                          aria-label={t('Move down')}
                          onClick={() => move(index, 1)}
                        >
                          ↓
                        </Button>
                        <Button
                          type='button'
                          variant='outline'
                          size='sm'
                          onClick={() =>
                            setRows(items.filter((_, i) => i !== index))
                          }
                        >
                          {t('Remove')}
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}
