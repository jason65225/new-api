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
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { EmptyState } from '@/components/empty-state'
import { SectionPageLayout } from '@/components/layout'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { handleServerError } from '@/lib/handle-server-error'
import { createServerError } from '@/lib/server-error-message'

import { deleteCapability, getAdminCapabilities, updateCapability } from './api'
import { CapabilityMutateDrawer } from './components/capability-mutate-drawer'
import {
  checkCapabilityDocsGate,
  docsGateFromCapability,
} from './components/capability-docs-gate'
import { capabilityDisplayName } from './lib/i18n-fields'
import { parseSkuPrices } from './lib/sku-prices'
import type { Capability } from './types'
import './nocto-admin.css'

function capabilityCategoryLabel(category: string, t: (key: string) => string): string {
  if (category === 'video') return t('Video')
  if (category === 'image') return t('Image')
  if (category === 'audio') return t('Audio')
  if (category === 'moderation') return t('Moderation')
  if (category === 'llm') return t('LLM')
  return category
}

function capabilityUnitLabel(mode: string, t: (key: string) => string): string {
  if (mode === 'per_call') return t('per call')
  if (mode === 'per_second') return t('per second')
  if (mode === 'per_token') return t('per token')
  return mode
}


function isVideoCover(item: Capability): boolean {
  if (item.cover_type === 'video') return true
  if (item.cover_type === 'image') return false
  return /\.(mp4|webm|mov)(\?|#|$)/i.test(item.cover_url || '')
}

function isLlmCapability(item: Capability): boolean {
  return (
    item.category === 'llm' ||
    item.protocol_type.includes('openai') ||
    item.billing_mode === 'per_token'
  )
}

export function Capabilities() {
  const { t, i18n } = useTranslation()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [currentRow, setCurrentRow] = useState<Capability | undefined>()
  const [deleteRow, setDeleteRow] = useState<Capability | undefined>()
  const [preview, setPreview] = useState<Capability | undefined>()
  const [togglingId, setTogglingId] = useState<number | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')

  const query = useQuery({
    queryKey: ['admin-capabilities'],
    queryFn: async () => {
      const result = await getAdminCapabilities({ p: 1, page_size: 100 })
      if (!result.success) {
        throw createServerError(result, t('Failed to load capabilities'))
      }
      return result.data?.items || []
    },
  })

  const refresh = () => {
    void query.refetch()
  }

  // Read the deep-link parameter without a router hook so the page also
  // renders in isolation.
  const editFromSearch = useMemo(() => {
    if (typeof window === 'undefined') return undefined
    const edit = Number(new URLSearchParams(window.location.search).get('edit'))
    return Number.isInteger(edit) && edit > 0 ? edit : undefined
  }, [])
  useEffect(() => {
    if (!editFromSearch || !query.data) return
    const target = query.data.find((item) => item.id === editFromSearch)
    if (!target) return
    setCurrentRow(target)
    setDrawerOpen(true)
  }, [editFromSearch, query.data])

  const rows = useMemo(() => {
    const q = keyword.trim().toLowerCase()
    return (query.data || []).filter((item) => {
      const name = capabilityDisplayName(item.name_i18n, i18n.language)
      const matchesQuery =
        !q ||
        name.toLowerCase().includes(q) ||
        item.public_id.toLowerCase().includes(q)
      const matchesCategory = !category || item.category === category
      const matchesStatus =
        !status || (status === 'on' ? item.enabled : !item.enabled)
      return matchesQuery && matchesCategory && matchesStatus
    })
  }, [category, i18n.language, keyword, query.data, status])

  const toggleEnabled = async (item: Capability) => {
    if (!item.enabled) {
      const gate = checkCapabilityDocsGate(docsGateFromCapability(item))
      if (!gate.complete) {
        toast.error(t('Capability docs are incomplete'))
        return
      }
    }
    setTogglingId(item.id)
    try {
      const res = await updateCapability(item.id, {
        ...item,
        enabled: !item.enabled,
      })
      if (!res.success) {
        toast.error(res.message || t('Save failed'))
        return
      }
      toast.success(
        item.enabled ? t('Capability disabled') : t('Capability enabled')
      )
      refresh()
    } catch (error) {
      handleServerError(error)
    } finally {
      setTogglingId(null)
    }
  }

  const enabledCount = (query.data || []).filter((item) => item.enabled).length

  return (
    <>
      <SectionPageLayout>
        <SectionPageLayout.Content>
          <div className='nocto-admin-page'>
            <div className='page-head'>
              <div>
                <h1 className='page-title'>{t('Capability Management')}</h1>
                <p className='page-sub'>
                  {t(
                    'Configure public capabilities, visual assets, upstream mapping, and billing without code changes'
                  )}
                </p>
              </div>
            </div>
            <div className='card toolbar-card'>
              <div className='toolbar'>
                <div className='search-wrap'>
                  <svg
                    viewBox='0 0 24 24'
                    fill='none'
                    stroke='currentColor'
                    strokeWidth='1.9'
                    strokeLinecap='round'
                  >
                    <circle cx='11' cy='11' r='7' />
                    <path d='M20 20l-3.5-3.5' />
                  </svg>
                  <input
                    className='input'
                    value={keyword}
                    placeholder={t('Search capability name or public ID')}
                    onChange={(event) => setKeyword(event.target.value)}
                  />
                </div>
                <select
                  className='select'
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                >
                  <option value=''>{t('All categories')}</option>
                  <option value='video'>{t('Video')}</option>
                  <option value='image'>{t('Image')}</option>
                  <option value='audio'>{t('Audio')}</option>
                  <option value='llm'>{t('LLM')}</option>
                  <option value='moderation'>{t('Moderation')}</option>
                </select>
                <select
                  className='select'
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                >
                  <option value=''>{t('All statuses')}</option>
                  <option value='on'>{t('Enabled')}</option>
                  <option value='off'>{t('Disabled')}</option>
                </select>
                <span className='result-count'>
                  {t('{{count}} items', { count: rows.length })}
                </span>
                <div className='toolbar-spacer' />
                <button
                  className='btn btn-primary'
                  type='button'
                  onClick={() => {
                    setCurrentRow(undefined)
                    setDrawerOpen(true)
                  }}
                >
                  {t('Create capability')}
                </button>
              </div>
            </div>
            {query.data && query.data.length === 0 ? (
              <EmptyState title={t('No capabilities yet')} />
            ) : (
              <>
                <div className='table-wrap'>
                  <table className='cap-table'>
                    <thead>
                      <tr>
                        <th>{t('Capability')}</th>
                        <th>{t('Cover preview')}</th>
                        <th>{t('Category / protocol')}</th>
                        <th>{t('Billing mode and pricing')}</th>
                        <th>{t('Status')}</th>
                        <th className='ta-r'>{t('Actions')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((item) => {
                        const name = capabilityDisplayName(
                          item.name_i18n,
                          i18n.language
                        )
                        const skus = parseSkuPrices(
                          item.sku_prices,
                          item.pricing_tiers
                        )
                        let toggleLabel = t('Enable')
                        if (item.enabled) toggleLabel = t('Disable')
                        if (togglingId === item.id) toggleLabel = t('Saving...')
                        return (
                          <tr
                            key={item.id}
                            className={item.enabled ? '' : 'row-disabled'}
                          >
                            <td>
                              <div className='cap-info'>
                                <div className='cap-icon'>
                                  {item.icon_url ? (
                                    <img src={item.icon_url} alt='' />
                                  ) : (
                                    <span>{name.slice(0, 1) || 'N'}</span>
                                  )}
                                </div>
                                <div>
                                  <div className='cap-name'>{name}</div>
                                  <div className='cap-pid'>{item.public_id}</div>
                                </div>
                              </div>
                            </td>
                            <td>
                              {item.cover_url ? (
                                <button
                                  className='cover-thumb'
                                  type='button'
                                  title={t('View cover preview')}
                                  onClick={() => setPreview(item)}
                                >
                                  {isVideoCover(item) ? (
                                    <video src={item.cover_url} muted />
                                  ) : (
                                    <img src={item.cover_url} alt='' />
                                  )}
                                  <span className='media-badge'>
                                    {isVideoCover(item) ? '▶' : '▣'}
                                  </span>
                                </button>
                              ) : (
                                <span className='cap-pid'>—</span>
                              )}
                            </td>
                            <td>
                              <div className='cat-cell'>
                                <span>{capabilityCategoryLabel(item.category, t)}</span>
                                <span
                                  className={`proto-pill ${isLlmCapability(item) ? 'llm' : 'tool'}`}
                                >
                                  {isLlmCapability(item)
                                    ? t('LLM Chat')
                                    : t('AI tool')}
                                </span>
                              </div>
                            </td>
                            <td>
                              {item.is_free ? (
                                <span className='bill-free'>
                                  {t('Free capability')}
                                </span>
                              ) : skus.length > 0 ? (
                                <div className='bill-cell'>
                                  <span className='bill-mode'>
                                    {t('Tiered unit price')}
                                  </span>
                                  {skus.map((sku) => (
                                    <span className='bill-line' key={sku.value}>
                                      {sku.value} · ${sku.price_per_unit}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <div className='bill-cell'>
                                  <span className='bill-mode'>
                                    {t('Uniform unit price')}
                                  </span>
                                  <span className='bill-line'>
                                    $
                                    {item.billing_mode === 'per_token'
                                      ? `${item.input_price} / ${item.output_price}`
                                      : item.price_per_unit}{' '}
                                    / {capabilityUnitLabel(item.billing_mode, t)}
                                  </span>
                                </div>
                              )}
                            </td>
                            <td>
                              {item.enabled ? (
                                <span className='badge b-green'>
                                  <span className='badge-dot' />
                                  {t('Enabled')}
                                </span>
                              ) : (
                                <span className='badge b-red'>
                                  <span className='badge-dot' />
                                  {t('Disabled')}
                                </span>
                              )}
                            </td>
                            <td className='ta-r'>
                              <div className='row-actions'>
                                <button
                                  className='btn btn-sm'
                                  type='button'
                                  onClick={() => {
                                    setCurrentRow(item)
                                    setDrawerOpen(true)
                                  }}
                                >
                                  {t('Edit')}
                                </button>
                                <button
                                  className='btn btn-sm'
                                  type='button'
                                  disabled={togglingId === item.id}
                                  onClick={() => {
                                    void toggleEnabled(item)
                                  }}
                                >
                                  {toggleLabel}
                                </button>
                                <button
                                  className='btn btn-sm btn-danger'
                                  type='button'
                                  onClick={() => setDeleteRow(item)}
                                >
                                  {t('Delete')}
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                <div className='table-foot'>
                  <span>{t('Click a cover thumbnail to preview the image or demo video')}</span>
                  <span>
                    {t('Enabled {{on}} · Disabled {{off}}', {
                      on: enabledCount,
                      off: (query.data || []).length - enabledCount,
                    })}
                  </span>
                </div>
              </>
            )}
          </div>
        </SectionPageLayout.Content>
      </SectionPageLayout>
      <CapabilityMutateDrawer
        key={currentRow?.id ?? 'create'}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        currentRow={currentRow}
        onSaved={refresh}
      />
      <Dialog open={!!preview} onOpenChange={(open) => !open && setPreview(undefined)}>
        <DialogContent className='nocto-admin-modal sm:max-w-[860px]'>
          <DialogHeader className='m-head'>
            <DialogTitle className='m-title'>
              {preview
                ? `${capabilityDisplayName(preview.name_i18n, i18n.language)} · ${t('Cover preview')}`
                : t('Cover preview')}
            </DialogTitle>
            <DialogDescription className='m-sub'>
              {preview && isVideoCover(preview)
                ? t('Demo video')
                : t('Demo image')}
            </DialogDescription>
          </DialogHeader>
          {preview?.cover_url ? (
            <div className='m-body'>
              <div className='nocto-lb-frame'>
                {isVideoCover(preview) ? (
                  <video src={preview.cover_url} controls autoPlay />
                ) : (
                  <img src={preview.cover_url} alt='' />
                )}
              </div>
              <div className='grid-2' style={{ marginTop: 14 }}>
                <div>
                  <div className='help'>{t('Public ID')}</div>
                  <div>{preview.public_id}</div>
                </div>
                <div>
                  <div className='help'>{t('Cover URL')}</div>
                  <div>{preview.cover_url}</div>
                </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        destructive
        open={!!deleteRow}
        onOpenChange={(open) => {
          if (!open) setDeleteRow(undefined)
        }}
        title={t('Delete capability')}
        desc={t('This capability will be removed from the catalog.')}
        isLoading={deleting}
        handleConfirm={() => {
          if (!deleteRow) return
          setDeleting(true)
          void deleteCapability(deleteRow.id)
            .then((res) => {
              if (!res.success) {
                toast.error(res.message || t('Delete failed'))
                return
              }
              toast.success(t('Capability deleted'))
              setDeleteRow(undefined)
              refresh()
            })
            .catch(handleServerError)
            .finally(() => setDeleting(false))
        }}
      />
    </>
  )
}
