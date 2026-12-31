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
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Combobox } from '@/components/ui/combobox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/native-select'
import { Switch } from '@/components/ui/switch'
import { getChannels } from '@/features/channels/api'
import { CHANNEL_TYPES } from '@/features/channels/constants'
import { MediaPickerModal } from '@/features/media/components/media-picker-modal'
import { handleServerError } from '@/lib/handle-server-error'

import {
  createCapability,
  getCapabilityProtocols,
  updateCapability,
} from '../api'
import {
  capabilityDisplayName,
  parseI18nField,
  stringifyI18nField,
} from '../lib/i18n-fields'
import { parseDocSchema, stringifyDocSchema } from '../lib/doc-schema'
import { parseSkuPrices, stringifySkuPrices } from '../lib/sku-prices'
import type { Capability, CapabilityI18n, CapabilitySkuPrice } from '../types'
import { CapabilityDocSchemaEditor } from './capability-doc-schema-editor'
import {
  CapabilityDocsGate,
  checkCapabilityDocsGate,
} from './capability-docs-gate'
import { CapabilityI18nModal } from './capability-i18n-modal'
import { CapabilityMediaPreview } from './capability-media-preview'
import { CapabilityShowcaseAdmin } from './capability-showcase-admin'
import { CapabilitySkuTable } from './capability-sku-table'
import '../nocto-admin.css'

type CapabilityMutateDrawerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: Capability
  onSaved: () => void
}

type BillMode = 'free' | 'uniform' | 'sku'

function billModeFromCapability(row?: Capability): BillMode {
  if (!row) return 'uniform'
  if (row.is_free) return 'free'
  const skus = parseSkuPrices(row.sku_prices, row.pricing_tiers)
  if (skus.length > 0 || row.sku_match_key) return 'sku'
  return 'uniform'
}

function formFromCapability(row?: Capability) {
  if (!row) return emptyForm
  return {
    public_id: row.public_id,
    upstream_model: row.upstream_model,
    channel_id: row.channel_id,
    protocol_type: row.protocol_type,
    category: row.category,
    endpoint_path: row.endpoint_path,
    http_method: row.http_method,
    is_async: row.is_async,
    names: parseI18nField(row.name_i18n),
    descriptions: parseI18nField(row.description_i18n),
    icon_url: row.icon_url,
    cover_type: row.cover_type,
    cover_url: row.cover_url,
    billing_mode: row.billing_mode,
    price_unit: row.price_unit,
    price_per_unit: row.price_per_unit,
    input_price: row.input_price,
    output_price: row.output_price,
    sku_match_key: row.sku_match_key || (row.pricing_tiers ? 'resolution' : ''),
    sku_prices: parseSkuPrices(row.sku_prices, row.pricing_tiers),
    is_free: row.is_free,
    protocol_config: row.protocol_config,
    doc_schema: row.doc_schema,
    docs_layout: row.docs_layout || '',
    enabled: row.enabled,
    sort_order: row.sort_order,
  }
}

const emptyForm = {
  public_id: '',
  upstream_model: '',
  channel_id: 0,
  protocol_type: 'openai_standard',
  category: 'llm',
  endpoint_path: '',
  http_method: 'POST',
  is_async: false,
  names: {} as CapabilityI18n,
  descriptions: {} as CapabilityI18n,
  icon_url: '',
  cover_type: '',
  cover_url: '',
  billing_mode: 'per_call',
  price_unit: 'call',
  price_per_unit: 0,
  input_price: 0,
  output_price: 0,
  sku_match_key: '',
  sku_prices: [] as CapabilitySkuPrice[],
  is_free: false,
  protocol_config: '',
  doc_schema: '',
  docs_layout: '',
  enabled: false,
  sort_order: 0,
}

function publicIdHasUpstreamPrefix(value: string): boolean {
  const pid = value.trim()
  return /\//.test(pid)
}

function docsLayoutError(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed) as unknown
  } catch {
    return 'docs_layout must be a JSON object'
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return 'docs_layout must be a JSON object'
  }
  const payload = parsed as Record<string, unknown>
  const allowed = new Set([
    'variant_group',
    'variant_order',
    'variant_label_i18n',
    'group_compare_rows',
    'compare_cells',
    'limits',
    'faq',
  ])
  for (const key of Object.keys(payload)) {
    if (!allowed.has(key)) return `docs_layout.${key} is not a supported field`
  }
  const banned = [
    'xj/',
    'xingjian',
    '星鉴',
    '星鑑',
    'nova',
    'titan',
    'miaojiang',
    '妙匠',
    'sku',
    '閘道',
    '网关',
    '網關',
    'gateway',
    '上游',
    'upstream',
    '128 mb',
  ]
  const scan = (value: unknown, path: string): string => {
    if (typeof value === 'string') {
      const lower = value.toLowerCase()
      if (banned.some((item) => lower.includes(item) || value.includes(item))) {
        return `${path} contains a banned term`
      }
      return ''
    }
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++) {
        const hit = scan(value[i], `${path}[${i}]`)
        if (hit) return hit
      }
    } else if (value && typeof value === 'object') {
      for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
        const hit = scan(item, `${path}.${key}`)
        if (hit) return hit
      }
    }
    return ''
  }
  return scan(payload, 'docs_layout')
}

export function CapabilityMutateDrawer(props: CapabilityMutateDrawerProps) {
  const { t, i18n } = useTranslation()
  const [form, setForm] = useState(() => formFromCapability(props.currentRow))
  const [billMode, setBillMode] = useState<BillMode>(() =>
    billModeFromCapability(props.currentRow)
  )
  const [saving, setSaving] = useState(false)
  const [i18nOpen, setI18nOpen] = useState(false)
  const [iconPickerOpen, setIconPickerOpen] = useState(false)
  const [coverPickerOpen, setCoverPickerOpen] = useState(false)
  const protocolsQuery = useQuery({
    queryKey: ['capability-protocols'],
    queryFn: getCapabilityProtocols,
    enabled: props.open,
  })
  const protocols = protocolsQuery.data?.data || []
  const channelsQuery = useQuery({
    queryKey: ['capability-channel-options'],
    queryFn: async () => {
      const result = await getChannels({ p: 1, page_size: 100 })
      return result.data?.items || []
    },
    enabled: props.open,
  })
  const channels = channelsQuery.data
  const upstreamOptions = useMemo(() => {
    const ids = new Set<string>()
    for (const channel of channels || []) {
      for (const model of String(channel.models || '').split(',')) {
        const value = model.trim()
        if (value) ids.add(value)
      }
    }
    return [...ids].sort().map((value) => ({ value, label: value }))
  }, [channels])

  const applyProtocol = (key: string) => {
    const template = protocols.find((item) => item.key === key)
    setForm((prev) => ({
      ...prev,
      protocol_type: key,
      endpoint_path: template?.endpoint_path || prev.endpoint_path,
      http_method: template?.http_method || prev.http_method,
      is_async: template?.is_async ?? prev.is_async,
      doc_schema: template?.default_doc_schema || prev.doc_schema,
    }))
  }

  const applyBillMode = (mode: BillMode) => {
    setBillMode(mode)
    setForm((prev) => ({
      ...prev,
      is_free: mode === 'free',
      sku_prices: mode === 'sku' ? prev.sku_prices : [],
      sku_match_key: mode === 'sku' ? prev.sku_match_key || 'resolution' : '',
    }))
  }

  const handleSave = async () => {
    if (!form.public_id.trim()) {
      toast.error(t('Public ID is required'))
      return
    }
    if (publicIdHasUpstreamPrefix(form.public_id)) {
      toast.error(t('Public ID cannot include an upstream provider prefix'))
      return
    }
    if (billMode === 'sku' && form.sku_prices.length === 0) {
      toast.error(t('Add at least one price tier'))
      return
    }
    const layoutError = docsLayoutError(form.docs_layout)
    if (layoutError) {
      toast.error(layoutError)
      return
    }
    if (form.enabled) {
      const gate = checkCapabilityDocsGate({
        names: form.names,
        descriptions: form.descriptions,
        docSchema: form.doc_schema,
        isFree: billMode === 'free',
        pricePerUnit: Number(form.price_per_unit) || 0,
        inputPrice: Number(form.input_price) || 0,
        outputPrice: Number(form.output_price) || 0,
        skuPrices: stringifySkuPrices(form.sku_prices),
      })
      if (!gate.complete) {
        toast.error(t('Capability docs are incomplete'))
        return
      }
    }
    if (billMode !== 'free') {
      const hasPrice =
        Number(form.price_per_unit) > 0 ||
        Number(form.input_price) > 0 ||
        Number(form.output_price) > 0 ||
        form.sku_prices.some((sku) => Number(sku.price_per_unit) > 0)
      if (!hasPrice) {
        toast.error(t('Enter a price greater than 0, or mark the capability as free'))
        return
      }
    }
    setSaving(true)
    try {
      const payload = {
        public_id: form.public_id,
        upstream_model: form.upstream_model,
        channel_id: Number(form.channel_id) || 0,
        protocol_type: form.protocol_type,
        category: form.category,
        endpoint_path: form.endpoint_path,
        http_method: form.http_method,
        is_async: form.is_async,
        name_i18n: stringifyI18nField(form.names),
        description_i18n: stringifyI18nField(form.descriptions),
        icon_url: form.icon_url,
        cover_type: form.cover_type,
        cover_url: form.cover_url,
        billing_mode: form.billing_mode,
        price_unit: form.price_unit,
        price_per_unit: Number(form.price_per_unit) || 0,
        input_price: Number(form.input_price) || 0,
        output_price: Number(form.output_price) || 0,
        sku_match_key: billMode === 'sku' ? form.sku_match_key : '',
        sku_prices: billMode === 'sku' ? stringifySkuPrices(form.sku_prices) : '',
        pricing_tiers: '',
        is_free: billMode === 'free',
        protocol_config: form.protocol_config,
        doc_schema: stringifyDocSchema({
          ...parseDocSchema(form.doc_schema).schema,
          endpoint: form.endpoint_path,
          method: form.http_method || 'POST',
          execution_mode: form.is_async ? 'async' : 'sync',
        }),
        docs_layout: form.docs_layout,
        enabled: form.enabled,
        sort_order: Number(form.sort_order) || 0,
      }
      const res = props.currentRow
        ? await updateCapability(props.currentRow.id, payload)
        : await createCapability(payload)
      if (!res.success) {
        toast.error(res.message || t('Save failed'))
        return
      }
      toast.success(t('Saved successfully'))
      props.onSaved()
      props.onOpenChange(false)
    } catch (error) {
      handleServerError(error)
    } finally {
      setSaving(false)
    }
  }

  const pidInvalid = publicIdHasUpstreamPrefix(form.public_id)

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className='nocto-admin-modal sm:max-w-[780px]'>
        <DialogHeader className='m-head'>
          <DialogTitle className='m-title'>
            {props.currentRow ? t('Edit capability') : t('Create capability')}
          </DialogTitle>
          <DialogDescription className='m-sub'>
            {t('Configure a white-label capability without code changes')}
          </DialogDescription>
        </DialogHeader>
        <div className='m-body'>
          <div className='form-sec'>
            <div className='sec-head'>
              <span className='sec-num'>1</span>
              <span className='sec-title'>{t('Basic information')}</span>
            </div>
            <div className='grid-2'>
              <div className='field'>
                <Label>{t('Protocol template')}</Label>
                <NativeSelect
                  className='w-full'
                  value={form.protocol_type}
                  onChange={(event) => applyProtocol(event.target.value)}
                >
                  {protocols.map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className='field'>
                <Label>{t('Public ID')}</Label>
                <Input
                  value={form.public_id}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      public_id: event.target.value,
                    }))
                  }
                />
                <div className={`help${pidInvalid ? ' warn' : ''}`}>
                  {pidInvalid
                    ? t('Public ID cannot include an upstream provider prefix')
                    : t(
                        'Unique public identifier. Do not include an upstream provider prefix'
                      )}
                </div>
              </div>
              <div className='field'>
                <Label>{t('Category')}</Label>
                <NativeSelect
                  className='w-full'
                  value={form.category}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      category: event.target.value,
                    }))
                  }
                >
                  {[
                    'llm',
                    'moderation',
                    'video',
                    'image',
                    'audio',
                    'digital_human',
                  ].map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className='field'>
                <Label>{t('Display name')}</Label>
                <div className='help'>
                  {capabilityDisplayName(form.names, i18n.language) ||
                    t('No multilingual name yet')}
                </div>
                <Button
                  type='button'
                  variant='outline'
                  className='mt-2'
                  onClick={() => setI18nOpen(true)}
                >
                  {t('Multilingual Config (6 languages)')}
                </Button>
              </div>
            </div>
          </div>

          <div className='form-sec'>
            <div className='sec-head'>
              <span className='sec-num'>2</span>
              <span className='sec-title'>{t('Visual assets')}</span>
            </div>
            <div className='asset-grid'>
              <div className='asset-card'>
                <Label>{t('Icon URL')}</Label>
                <div className='flex gap-2'>
                  <Input
                    value={form.icon_url}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        icon_url: event.target.value,
                      }))
                    }
                  />
                  <Button
                    type='button'
                    variant='outline'
                    onClick={() => setIconPickerOpen(true)}
                  >
                    {t('Choose from Media Library')}
                  </Button>
                </div>
                {form.icon_url ? (
                  <CapabilityMediaPreview
                    url={form.icon_url}
                    variant='icon'
                    onChange={() => setIconPickerOpen(true)}
                    onClear={() =>
                      setForm((prev) => ({ ...prev, icon_url: '' }))
                    }
                  />
                ) : null}
              </div>
              <div className='asset-card'>
                <Label>{t('Cover type')}</Label>
                <NativeSelect
                  className='w-full'
                  value={form.cover_type}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      cover_type: event.target.value,
                    }))
                  }
                >
                  <option value=''>{t('None')}</option>
                  <option value='image'>{t('Image')}</option>
                  <option value='video'>{t('Video')}</option>
                </NativeSelect>
                <Label>{t('Cover URL')}</Label>
                <div className='flex gap-2'>
                  <Input
                    value={form.cover_url}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        cover_url: event.target.value,
                      }))
                    }
                  />
                  <Button
                    type='button'
                    variant='outline'
                    onClick={() => setCoverPickerOpen(true)}
                  >
                    {t('Choose from Media Library')}
                  </Button>
                </div>
                {form.cover_url ? (
                  <CapabilityMediaPreview
                    url={form.cover_url}
                    variant='cover'
                    coverType={form.cover_type}
                    onChange={() => setCoverPickerOpen(true)}
                    onClear={() =>
                      setForm((prev) => ({
                        ...prev,
                        cover_url: '',
                        cover_type: '',
                      }))
                    }
                  />
                ) : null}
              </div>
            </div>
          </div>

          {props.currentRow?.id ? (
            <CapabilityShowcaseAdmin capability={props.currentRow} />
          ) : null}

          <div className='form-sec'>
            <div className='sec-head'>
              <span className='sec-num'>3</span>
              <span className='sec-title'>{t('Upstream mapping')}</span>
            </div>
            <div className='grid-2'>
              <div className='field'>
                <Label>{t('Upstream channel')}</Label>
                <NativeSelect
                  className='w-full'
                  value={String(form.channel_id)}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      channel_id: Number(event.target.value) || 0,
                    }))
                  }
                >
                  <option value='0'>{t('Auto-match by upstream model')}</option>
                  {(channels || []).map((channel) => (
                    <option key={channel.id} value={String(channel.id)}>
                      {`#${channel.id} ${channel.name}`}
                      {CHANNEL_TYPES[channel.type as keyof typeof CHANNEL_TYPES]
                        ? ` · ${CHANNEL_TYPES[channel.type as keyof typeof CHANNEL_TYPES]}`
                        : ''}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className='field'>
                <Label>{t('Upstream capability ID')}</Label>
                <Combobox
                  options={upstreamOptions}
                  value={form.upstream_model}
                  allowCustomValue
                  placeholder={t('Select or type an upstream capability ID')}
                  onValueChange={(value) =>
                    setForm((prev) => ({
                      ...prev,
                      upstream_model: value || '',
                    }))
                  }
                />
                <div className='help'>
                  {t('Used only for internal routing and never returned to clients')}
                </div>
              </div>
              <div className='field'>
                <Label>{t('Endpoint path')}</Label>
                <Input
                  value={form.endpoint_path}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      endpoint_path: event.target.value,
                    }))
                  }
                />
              </div>
              <div className='field'>
                <Label>{t('HTTP method')}</Label>
                <NativeSelect
                  className='w-full'
                  value={form.http_method || 'POST'}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      http_method: event.target.value,
                    }))
                  }
                >
                  <option value='GET'>GET</option>
                  <option value='POST'>POST</option>
                  <option value='PUT'>PUT</option>
                  <option value='PATCH'>PATCH</option>
                  <option value='DELETE'>DELETE</option>
                </NativeSelect>
              </div>
            </div>
            <div className='toggle-row'>
              <Label>{t('Async task')}</Label>
              <Switch
                checked={form.is_async}
                onCheckedChange={(checked) =>
                  setForm((prev) => ({ ...prev, is_async: checked }))
                }
              />
            </div>
          </div>

          <div className='form-sec'>
            <div className='sec-head'>
              <span className='sec-num'>4</span>
              <span className='sec-title'>{t('Billing configuration')}</span>
            </div>
            <div className='bill-seg'>
              <button
                type='button'
                data-mode='free'
                className={billMode === 'free' ? 'active' : ''}
                onClick={() => applyBillMode('free')}
              >
                {t('Free capability')}
                <small>free</small>
              </button>
              <button
                type='button'
                data-mode='uniform'
                className={billMode === 'uniform' ? 'active' : ''}
                onClick={() => applyBillMode('uniform')}
              >
                {t('Uniform unit price')}
                <small>uniform</small>
              </button>
              <button
                type='button'
                data-mode='sku'
                className={billMode === 'sku' ? 'active' : ''}
                onClick={() => applyBillMode('sku')}
              >
                {t('Tiered unit price')}
                <small>tiered</small>
              </button>
            </div>
            {billMode === 'free' ? (
              <div className='free-callout'>
                {t(
                  'This capability is free for every user. Calls do not deduct account balance, and no unit price or tier is required.'
                )}
              </div>
            ) : null}
            {billMode === 'uniform' ? (
                <div className='grid-2'>
                  <div className='field'>
                    <Label>{t('Billing mode')}</Label>
                    <NativeSelect
                      className='w-full'
                      value={form.billing_mode}
                      onChange={(event) => {
                        const billingMode = event.target.value
                        let priceUnit = 'call'
                        if (billingMode === 'per_second') priceUnit = 'second'
                        if (billingMode === 'per_token') priceUnit = 'token'
                        setForm((prev) => ({
                          ...prev,
                          billing_mode: billingMode,
                          price_unit: priceUnit,
                        }))
                      }}
                    >
                      <option value='per_call'>{t('Per call')}</option>
                      <option value='per_second'>{t('Per second')}</option>
                      <option value='per_token'>{t('Per token')}</option>
                    </NativeSelect>
                  </div>
                  {form.billing_mode !== 'per_token' ? (
                    <div className='field'>
                      <Label>
                        {form.billing_mode === 'per_second'
                          ? t('Price (USD / second)')
                          : t('Price (USD / call)')}
                      </Label>
                      <Input
                        type='number'
                        value={form.price_per_unit}
                        onChange={(event) =>
                          setForm((prev) => ({
                            ...prev,
                            price_per_unit: Number(event.target.value) || 0,
                          }))
                        }
                      />
                    </div>
                  ) : (
                    <>
                      <div className='field'>
                        <Label>{t('Input price (USD / 1M tokens)')}</Label>
                        <Input
                          type='number'
                          value={form.input_price}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              input_price: Number(event.target.value) || 0,
                            }))
                          }
                        />
                      </div>
                      <div className='field'>
                        <Label>{t('Output price (USD / 1M tokens)')}</Label>
                        <Input
                          type='number'
                          value={form.output_price}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              output_price: Number(event.target.value) || 0,
                            }))
                          }
                        />
                      </div>
                    </>
                  )}
                </div>
            ) : null}
            {billMode === 'sku' ? (
              <CapabilitySkuTable
                matchKey={form.sku_match_key}
                rows={form.sku_prices}
                onMatchKeyChange={(value) =>
                  setForm((prev) => ({ ...prev, sku_match_key: value }))
                }
                onRowsChange={(rows) =>
                  setForm((prev) => ({ ...prev, sku_prices: rows }))
                }
              />
            ) : null}
          </div>

          <div className='form-sec'>
            <div className='sec-head'>
              <span className='sec-num'>5</span>
              <span className='sec-title'>{t('Publish status')}</span>
            </div>
            <CapabilityDocSchemaEditor
              value={form.doc_schema}
              onChange={(value) =>
                setForm((prev) => ({ ...prev, doc_schema: value }))
              }
            />
            <details style={{ marginTop: 14 }}>
              <summary>{t('Docs layout JSON (advanced)')}</summary>
              <p className='sec-hint'>
                {t(
                  'JSON object with variant_group, variant_order, variant_label_i18n, group_compare_rows, compare_cells, limits, and faq. Locale maps need en. Empty value clears the layout.'
                )}
              </p>
              <textarea
                value={form.docs_layout}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    docs_layout: event.target.value,
                  }))
                }
                spellCheck={false}
                style={{
                  width: '100%',
                  minHeight: 160,
                  fontFamily:
                    'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                  fontSize: 12,
                }}
              />
              {docsLayoutError(form.docs_layout) ? (
                <p style={{ color: '#ff9152', fontSize: 12 }}>
                  {docsLayoutError(form.docs_layout)}
                </p>
              ) : null}
            </details>
            <CapabilityDocsGate
              input={{
                names: form.names,
                descriptions: form.descriptions,
                docSchema: form.doc_schema,
                isFree: billMode === 'free',
                pricePerUnit: Number(form.price_per_unit) || 0,
                inputPrice: Number(form.input_price) || 0,
                outputPrice: Number(form.output_price) || 0,
                skuPrices: stringifySkuPrices(form.sku_prices),
              }}
            />
            <div className='toggle-row' style={{ marginTop: 14 }}>
              <Label>{t('Enabled')}</Label>
              <Switch
                checked={form.enabled}
                onCheckedChange={(checked) =>
                  setForm((prev) => ({ ...prev, enabled: checked }))
                }
              />
            </div>
          </div>
        </div>
        <DialogFooter className='m-foot'>
          <Button variant='outline' onClick={() => props.onOpenChange(false)}>
            {t('Cancel')}
          </Button>
          <Button onClick={() => void handleSave()} disabled={saving}>
            {t('Save')}
          </Button>
        </DialogFooter>
      </DialogContent>
      <CapabilityI18nModal
        open={i18nOpen}
        onOpenChange={setI18nOpen}
        names={form.names}
        descriptions={form.descriptions}
        onSave={(next) =>
          setForm((prev) => ({
            ...prev,
            names: next.names,
            descriptions: next.descriptions,
          }))
        }
      />
      <MediaPickerModal
        open={iconPickerOpen}
        onOpenChange={setIconPickerOpen}
        kinds={['icon', 'image']}
        onPick={(pick) => setForm((prev) => ({ ...prev, icon_url: pick.url }))}
      />
      <MediaPickerModal
        open={coverPickerOpen}
        onOpenChange={setCoverPickerOpen}
        kinds={['image', 'video']}
        onPick={(pick) =>
          setForm((prev) => ({
            ...prev,
            cover_url: pick.url,
            cover_type: pick.media_kind === 'video' ? 'video' : 'image',
          }))
        }
      />
    </Dialog>
  )
}
