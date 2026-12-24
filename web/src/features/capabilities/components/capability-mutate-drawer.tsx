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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import {
  sideDrawerContentClassName,
  sideDrawerFooterClassName,
  sideDrawerFormClassName,
  sideDrawerHeaderClassName,
} from '@/components/drawer-layout'
import { Button } from '@/components/ui/button'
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
import { handleServerError } from '@/lib/handle-server-error'

import {
  createCapability,
  getCapabilityProtocols,
  updateCapability,
} from '../api'
import { parseI18nField, stringifyI18nField } from '../lib/i18n-fields'
import type { Capability } from '../types'

type CapabilityMutateDrawerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: Capability
  onSaved: () => void
}

function formFromCapability(row?: Capability) {
  if (!row) return emptyForm
  const names = parseI18nField(row.name_i18n)
  const descriptions = parseI18nField(row.description_i18n)
  return {
    public_id: row.public_id,
    upstream_model: row.upstream_model,
    channel_id: row.channel_id,
    protocol_type: row.protocol_type,
    category: row.category,
    endpoint_path: row.endpoint_path,
    http_method: row.http_method,
    is_async: row.is_async,
    name_zh_cn: names['zh-CN'] || '',
    name_zh_tw: names['zh-TW'] || '',
    name_en: names.en || '',
    description_zh_cn: descriptions['zh-CN'] || '',
    description_zh_tw: descriptions['zh-TW'] || '',
    description_en: descriptions.en || '',
    icon_url: row.icon_url,
    cover_type: row.cover_type,
    cover_url: row.cover_url,
    billing_mode: row.billing_mode,
    price_unit: row.price_unit,
    price_per_unit: row.price_per_unit,
    input_price: row.input_price,
    output_price: row.output_price,
    pricing_tiers: parsePricingTiers(row.pricing_tiers),
    is_free: row.is_free,
    protocol_config: row.protocol_config,
    doc_schema: row.doc_schema,
    enabled: row.enabled,
    sort_order: row.sort_order,
  }
}

function parsePricingTiers(raw: string | undefined) {
  const defaults = { '480p': 0, '720p': 0, '1080p': 0 }
  if (!raw?.trim()) return defaults
  try {
    const parsed = JSON.parse(raw) as Record<string, number>
    return {
      '480p': Number(parsed['480p']) || 0,
      '720p': Number(parsed['720p']) || 0,
      '1080p': Number(parsed['1080p']) || 0,
    }
  } catch {
    return defaults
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
  name_zh_cn: '',
  name_zh_tw: '',
  name_en: '',
  description_zh_cn: '',
  description_zh_tw: '',
  description_en: '',
  icon_url: '',
  cover_type: '',
  cover_url: '',
  billing_mode: 'per_call',
  price_unit: 'call',
  price_per_unit: 0,
  input_price: 0,
  output_price: 0,
  pricing_tiers: { '480p': 0, '720p': 0, '1080p': 0 },
  is_free: false,
  protocol_config: '',
  doc_schema: '',
  enabled: true,
  sort_order: 0,
}

export function CapabilityMutateDrawer(props: CapabilityMutateDrawerProps) {
  const { t } = useTranslation()
  const [form, setForm] = useState(() => formFromCapability(props.currentRow))
  const [saving, setSaving] = useState(false)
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
  const channels = channelsQuery.data || []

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
        name_i18n: stringifyI18nField({
          'zh-CN': form.name_zh_cn,
          'zh-TW': form.name_zh_tw,
          en: form.name_en,
        }),
        description_i18n: stringifyI18nField({
          'zh-CN': form.description_zh_cn,
          'zh-TW': form.description_zh_tw,
          en: form.description_en,
        }),
        icon_url: form.icon_url,
        cover_type: form.cover_type,
        cover_url: form.cover_url,
        billing_mode: form.billing_mode,
        price_unit: form.price_unit,
        price_per_unit: Number(form.price_per_unit) || 0,
        input_price: Number(form.input_price) || 0,
        output_price: Number(form.output_price) || 0,
        pricing_tiers: JSON.stringify({
          '480p': Number(form.pricing_tiers['480p']) || 0,
          '720p': Number(form.pricing_tiers['720p']) || 0,
          '1080p': Number(form.pricing_tiers['1080p']) || 0,
        }),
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
            <Label>{t('Upstream model')}</Label>
            <Input
              value={form.upstream_model}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  upstream_model: event.target.value,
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
              {channels.map((channel) => (
                <option key={channel.id} value={String(channel.id)}>
                  {`#${channel.id} ${channel.name}`}
                  {CHANNEL_TYPES[channel.type as keyof typeof CHANNEL_TYPES]
                    ? ` · ${CHANNEL_TYPES[channel.type as keyof typeof CHANNEL_TYPES]}`
                    : ''}
                </option>
              ))}
            </NativeSelect>
            <Label>{t('Name (zh-CN)')}</Label>
            <Input
              value={form.name_zh_cn}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, name_zh_cn: event.target.value }))
              }
            />
            <Label>{t('Name (zh-TW)')}</Label>
            <Input
              value={form.name_zh_tw}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, name_zh_tw: event.target.value }))
              }
            />
            <Label>{t('Name (en)')}</Label>
            <Input
              value={form.name_en}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, name_en: event.target.value }))
              }
            />
            <Label>{t('Description (zh-CN)')}</Label>
            <Input
              value={form.description_zh_cn}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  description_zh_cn: event.target.value,
                }))
              }
            />
            <Label>{t('Description (zh-TW)')}</Label>
            <Input
              value={form.description_zh_tw}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  description_zh_tw: event.target.value,
                }))
              }
            />
            <Label>{t('Description (en)')}</Label>
            <Input
              value={form.description_en}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  description_en: event.target.value,
                }))
              }
            />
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
            <Input
              value={form.icon_url}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, icon_url: event.target.value }))
              }
            />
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
            <Input
              value={form.cover_url}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, cover_url: event.target.value }))
              }
            />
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
              </>
            )}
            {form.billing_mode === 'per_second' && (
              <>
                <Label>{t('480p price (USD / second)')}</Label>
                <Input
                  type='number'
                  value={form.pricing_tiers['480p']}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      pricing_tiers: {
                        ...prev.pricing_tiers,
                        '480p': Number(event.target.value) || 0,
                      },
                    }))
                  }
                />
                <Label>{t('720p price (USD / second)')}</Label>
                <Input
                  type='number'
                  value={form.pricing_tiers['720p']}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      pricing_tiers: {
                        ...prev.pricing_tiers,
                        '720p': Number(event.target.value) || 0,
                      },
                    }))
                  }
                />
                <Label>{t('1080p price (USD / second)')}</Label>
                <Input
                  type='number'
                  value={form.pricing_tiers['1080p']}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      pricing_tiers: {
                        ...prev.pricing_tiers,
                        '1080p': Number(event.target.value) || 0,
                      },
                    }))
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
    </Sheet>
  )
}
