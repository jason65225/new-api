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

import {
  sideDrawerContentClassName,
  sideDrawerFooterClassName,
  sideDrawerFormClassName,
  sideDrawerHeaderClassName,
} from '@/components/drawer-layout'
import { Button } from '@/components/ui/button'
import { Combobox } from '@/components/ui/combobox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/native-select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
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
import { parseSkuPrices, stringifySkuPrices } from '../lib/sku-prices'
import type { Capability, CapabilityI18n, CapabilitySkuPrice } from '../types'
import { CapabilityI18nModal } from './capability-i18n-modal'
import { CapabilityMediaPreview } from './capability-media-preview'
import { CapabilitySkuTable } from './capability-sku-table'

type CapabilityMutateDrawerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: Capability
  onSaved: () => void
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
  enabled: true,
  sort_order: 0,
}

export function CapabilityMutateDrawer(props: CapabilityMutateDrawerProps) {
  const { t, i18n } = useTranslation()
  const [form, setForm] = useState(() => formFromCapability(props.currentRow))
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

  const handleSave = async () => {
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
        sku_match_key: form.sku_prices.length ? form.sku_match_key : '',
        sku_prices: stringifySkuPrices(form.sku_prices),
        pricing_tiers: '',
        is_free: form.is_free,
        protocol_config: form.protocol_config,
        doc_schema: form.doc_schema,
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

  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent className={sideDrawerContentClassName()}>
        <SheetHeader className={sideDrawerHeaderClassName()}>
          <SheetTitle>
            {props.currentRow ? t('Edit capability') : t('Create capability')}
          </SheetTitle>
          <SheetDescription>
            {t('Configure a white-label capability without code changes')}
          </SheetDescription>
        </SheetHeader>
        <div className={sideDrawerFormClassName()}>
          <div className='grid gap-3'>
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
            <Label>{t('Public ID')}</Label>
            <Input
              value={form.public_id}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, public_id: event.target.value }))
              }
            />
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
            <Label>{t('Category')}</Label>
            <NativeSelect
              className='w-full'
              value={form.category}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, category: event.target.value }))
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
            <div className='rounded-md border p-3'>
              <div className='text-sm font-medium'>
                {capabilityDisplayName(form.names, i18n.language) ||
                  t('No multilingual name yet')}
              </div>
              <p className='text-muted-foreground mt-1 text-sm'>
                {capabilityDisplayName(form.descriptions, i18n.language) ||
                  t('No multilingual description yet')}
              </p>
              <Button
                type='button'
                variant='outline'
                className='mt-3'
                onClick={() => setI18nOpen(true)}
              >
                {t('Multilingual Config (6 languages)')}
              </Button>
            </div>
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
            <Label>{t('HTTP method')}</Label>
            <Input
              value={form.http_method}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  http_method: event.target.value,
                }))
              }
            />
            <div className='flex items-center justify-between'>
              <Label>{t('Async task')}</Label>
              <Switch
                checked={form.is_async}
                onCheckedChange={(checked) =>
                  setForm((prev) => ({ ...prev, is_async: checked }))
                }
              />
            </div>
            <Label>{t('Icon URL')}</Label>
            <div className='flex gap-2'>
              <Input
                value={form.icon_url}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, icon_url: event.target.value }))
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
                onClear={() => setForm((prev) => ({ ...prev, icon_url: '' }))}
              />
            ) : null}
            <Label>{t('Cover type')}</Label>
            <NativeSelect
              className='w-full'
              value={form.cover_type}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, cover_type: event.target.value }))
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
            <div className='flex items-center justify-between'>
              <Label>{t('Free capability')}</Label>
              <Switch
                checked={form.is_free}
                onCheckedChange={(checked) =>
                  setForm((prev) => ({ ...prev, is_free: checked }))
                }
              />
            </div>
            {form.billing_mode !== 'per_token' && (
              <>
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
              </>
            )}
            {form.billing_mode === 'per_token' && (
              <>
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
              </>
            )}
            <Label>{t('Doc schema')}</Label>
            <Textarea
              value={form.doc_schema}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, doc_schema: event.target.value }))
              }
            />
            <div className='flex items-center justify-between'>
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
        <SheetFooter className={sideDrawerFooterClassName()}>
          <Button variant='outline' onClick={() => props.onOpenChange(false)}>
            {t('Cancel')}
          </Button>
          <Button onClick={() => void handleSave()} disabled={saving}>
            {t('Save')}
          </Button>
        </SheetFooter>
      </SheetContent>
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
    </Sheet>
  )
}
