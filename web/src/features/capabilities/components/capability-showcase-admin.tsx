import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/native-select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { MediaPickerModal } from '@/features/media/components/media-picker-modal'
import { CapabilityShowcase } from '@/features/public-catalog/components/capability-showcase'
import { api } from '@/lib/api'
import { handleServerError } from '@/lib/handle-server-error'

import { CAPABILITY_PUBLIC_LOCALES, parseI18nField, stringifyI18nField } from '../lib/i18n-fields'
import type { Capability, CapabilityI18n, PublicShowcaseSample } from '../types'
import { CapabilityI18nModal } from './capability-i18n-modal'

type MediaSlot = { role: string; type: string; media_id?: number; text?: string }
type Sample = {
  id?: number
  capability_id?: number
  sort_order?: number
  status: string
  title_i18n: string
  caption_i18n: string
  inputs: string
  outputs: string
  poster_media_id: number
  subtitle_tracks: string
  response_snapshot: string
  highlight_paths: string
  request_params: string
  charge_usd: number
  elapsed_ms?: number | null
  source_log_ref?: string
  rights_confirmed?: boolean
}

export function CapabilityShowcaseAdmin(props: { capability: Capability }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [enabled, setEnabled] = useState(Boolean(props.capability.showcase_enabled))
  const [pattern, setPattern] = useState(props.capability.display_pattern || 'P1')
  const [editing, setEditing] = useState<Sample | null>(null)
  const query = useQuery({
    queryKey: ['capability-showcase', props.capability.id],
    queryFn: async () => {
      const res = await api.get(`/api/capability/${props.capability.id}/showcase`)
      return res.data?.data as {
        samples: Sample[]
        suggested_pattern: string
        locked_pattern: boolean
      }
    },
  })
  const locked = Boolean(query.data?.locked_pattern)
  const samples = query.data?.samples || []

  const saveSettings = async () => {
    try {
      await api.put(`/api/capability/${props.capability.id}/showcase`, {
        showcase_enabled: enabled,
        display_pattern: locked ? 'P1' : pattern,
      })
      toast.success(t('Saved'))
      void query.refetch()
    } catch (error) {
      handleServerError(error)
    }
  }

  const move = async (index: number, delta: number) => {
    const next = [...samples]
    const target = index + delta
    if (target < 0 || target >= next.length) return
    const swap = next[index]
    next[index] = next[target]
    next[target] = swap
    await api.put(`/api/capability/${props.capability.id}/showcase/reorder`, {
      ids: next.map((sample) => sample.id),
    })
    void query.refetch()
  }

  return (
    <div className='form-sec'>
      <button type='button' className='sec-head' onClick={() => setOpen((value) => !value)}>
        <span className='sec-title'>{t('Showcase')}</span>
      </button>
      {open ? (
        <div>
          <div className='toggle-row'>
            <Label>{t('Enable showcase')}</Label>
            <Switch checked={enabled} onCheckedChange={setEnabled} />
          </div>
          <Label>{t('Display pattern')}</Label>
          <NativeSelect
            value={locked ? 'P1' : pattern}
            disabled={locked}
            onChange={(event) => setPattern(event.target.value)}
          >
            <option value='P1'>P1</option>
            <option value='P2'>P2</option>
            <option value='P3'>P3</option>
            <option value='P4'>P4</option>
            <option value='P5'>P5</option>
          </NativeSelect>
          <Button type='button' onClick={() => void saveSettings()}>
            {t('Save')}
          </Button>
          <div style={{ marginTop: 12 }}>
            {samples.map((sample, index) => (
              <div key={sample.id} style={{ display: 'flex', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                <span>{parseI18nField(sample.title_i18n).en || t('Untitled sample')}</span>
                <span>{sample.status}</span>
                <Button type='button' variant='outline' onClick={() => void move(index, -1)}>
                  {t('Move up')}
                </Button>
                <Button type='button' variant='outline' onClick={() => void move(index, 1)}>
                  {t('Move down')}
                </Button>
                <Button type='button' variant='outline' onClick={() => setEditing(sample)}>
                  {t('Edit')}
                </Button>
                <Button
                  type='button'
                  variant='outline'
                  onClick={() => {
                    void api.delete(`/api/capability/showcase/${sample.id}`).then(() => query.refetch())
                  }}
                >
                  {t('Delete')}
                </Button>
              </div>
            ))}
            <Button
              type='button'
              onClick={() =>
                setEditing({
                  status: 'draft',
                  title_i18n: '{"en":""}',
                  caption_i18n: '{"en":""}',
                  inputs: '[]',
                  outputs: '[]',
                  poster_media_id: 0,
                  subtitle_tracks: '[]',
                  response_snapshot: '{}',
                  highlight_paths: '[]',
                  request_params: `{"model":"${props.capability.public_id}"}`,
                  charge_usd: 0,
                  rights_confirmed: false,
                })
              }
            >
              {t('Add sample')}
            </Button>
          </div>
          {editing ? (
            <SampleEditor
              capability={props.capability}
              sample={editing}
              onClose={() => setEditing(null)}
              onSaved={() => {
                setEditing(null)
                void query.refetch()
              }}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

function SampleEditor(props: {
  capability: Capability
  sample: Sample
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const [form, setForm] = useState(props.sample)
  const [picker, setPicker] = useState<'before' | 'after' | 'poster' | null>(null)
  const [logRef, setLogRef] = useState('')
  const [i18nOpen, setI18nOpen] = useState(false)
  const [previewLang, setPreviewLang] = useState('zh-TW')
  const [paramsMode, setParamsMode] = useState<'form' | 'json'>('form')
  const titles = parseI18nField(form.title_i18n)
  const captions = parseI18nField(form.caption_i18n)
  const missing = CAPABILITY_PUBLIC_LOCALES.filter((locale) => !titles[locale] || !captions[locale])
  const inputs = parseSlots(form.inputs)
  const outputs = parseSlots(form.outputs)
  const params = parseObject(form.request_params)
  const priceMismatch = samplePriceMismatch(props.capability, form, inputs)

  const save = async (status: string) => {
    if (status === 'published' && !form.rights_confirmed) {
      toast.error(t('Confirm the media is cleared for public use'))
      return
    }
    if (!form.source_log_ref && form.charge_usd > 0) {
      const ok = window.confirm(t('Save this manually entered example charge?'))
      if (!ok) return
    }
    try {
      const payload = { ...form, status, rights_confirmed: Boolean(form.rights_confirmed) }
      if (form.id) {
        await api.put(`/api/capability/showcase/${form.id}`, payload)
      } else {
        await api.post(`/api/capability/${props.capability.id}/showcase`, payload)
      }
      toast.success(t('Saved'))
      props.onSaved()
    } catch (error) {
      handleServerError(error)
    }
  }

  const previewSample = useMemo<PublicShowcaseSample>(
    () => ({
      id: form.id || 0,
      title: titles.en || '',
      caption: captions.en || '',
      title_i18n: titles,
      caption_i18n: captions,
      inputs: inputs.map((slot) => ({
        role: slot.role,
        type: slot.type,
        url: slot.media_id ? `/api/media/${slot.media_id}` : undefined,
        text: slot.text,
      })),
      outputs: outputs.map((slot) => ({
        role: slot.role,
        type: slot.type,
        url: slot.media_id ? `/api/media/${slot.media_id}` : undefined,
        text: slot.text,
      })),
      charge_usd: form.charge_usd,
      request_params: params,
      response_snapshot: parseUnknown(form.response_snapshot),
      highlight_paths: parseUnknown(form.highlight_paths) as string[],
      subtitle_tracks: parseUnknown(form.subtitle_tracks) as Array<{ language: string; text: string }>,
      elapsed_ms: form.elapsed_ms,
    }),
    [captions, form, inputs, outputs, params, titles]
  )

  return (
    <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
      <Button type='button' variant='outline' onClick={() => setI18nOpen(true)}>
        {t('Edit multilingual title and caption')}
      </Button>
      {missing.length > 0 ? (
        <p>{t('Missing translations: {{langs}}', { langs: missing.join(', ') })}</p>
      ) : null}
      <Label>{t('Before media')}</Label>
      <Button type='button' variant='outline' onClick={() => setPicker('before')}>
        {inputs[0]?.media_id ? `#${inputs[0].media_id}` : t('Choose from Media Library')}
      </Button>
      <Label>{t('After media')}</Label>
      <Button type='button' variant='outline' onClick={() => setPicker('after')}>
        {outputs[0]?.media_id ? `#${outputs[0].media_id}` : t('Choose from Media Library')}
      </Button>
      <Label>{t('Poster')}</Label>
      <Button type='button' variant='outline' onClick={() => setPicker('poster')}>
        {form.poster_media_id ? `#${form.poster_media_id}` : t('Choose from Media Library')}
      </Button>
      <Label>{t('Subtitle tracks')}</Label>
      {parseTracks(form.subtitle_tracks).map((track, index) => (
        <div key={track.language} style={{ display: 'grid', gap: 6 }}>
          <NativeSelect
            value={track.language}
            onChange={(event) => {
              const next = parseTracks(form.subtitle_tracks)
              next[index] = { ...track, language: event.target.value }
              setForm({ ...form, subtitle_tracks: JSON.stringify(next) })
            }}
          >
            {['zh-TW', 'en', 'es', 'fr', 'ru', 'ja', 'vi'].map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </NativeSelect>
          <Textarea
            value={track.text}
            placeholder={t('Paste SRT or WebVTT')}
            onChange={(event) => {
              const next = parseTracks(form.subtitle_tracks)
              next[index] = { ...track, text: event.target.value }
              setForm({ ...form, subtitle_tracks: JSON.stringify(next) })
            }}
          />
        </div>
      ))}
      <Button
        type='button'
        variant='outline'
        onClick={() =>
          setForm({
            ...form,
            subtitle_tracks: JSON.stringify([
              ...parseTracks(form.subtitle_tracks),
              { language: 'en', text: '' },
            ]),
          })
        }
      >
        {t('Add subtitle track')}
      </Button>
      <div style={{ display: 'flex', gap: 8 }}>
        <Button type='button' variant='outline' onClick={() => setParamsMode('form')}>
          {t('Form')}
        </Button>
        <Button type='button' variant='outline' onClick={() => setParamsMode('json')}>
          JSON
        </Button>
      </div>
      {paramsMode === 'form' ? (
        Object.entries(params).map(([key, value]) => (
          <div key={key}>
            <Label>{key}</Label>
            <Input
              value={typeof value === 'string' ? value : JSON.stringify(value)}
              onChange={(event) => {
                const next = { ...params, [key]: event.target.value }
                setForm({ ...form, request_params: JSON.stringify(next, null, 2) })
              }}
            />
          </div>
        ))
      ) : (
        <Textarea
          value={form.request_params}
          onChange={(event) => setForm({ ...form, request_params: event.target.value })}
        />
      )}
      <Label>{t('Response snapshot')}</Label>
      <Textarea
        value={form.response_snapshot}
        onChange={(event) => setForm({ ...form, response_snapshot: event.target.value })}
      />
      <Label>{t('Highlight paths')}</Label>
      <Input
        value={form.highlight_paths}
        onChange={(event) => setForm({ ...form, highlight_paths: event.target.value })}
      />
      <Label>{t('Example charge')}</Label>
      <Input
        type='number'
        value={form.charge_usd}
        disabled={Boolean(form.source_log_ref)}
        onChange={(event) => setForm({ ...form, charge_usd: Number(event.target.value) || 0 })}
      />
      {priceMismatch ? <p>{t('Current price differs from this sample snapshot.')}</p> : null}
      <div style={{ display: 'flex', gap: 8 }}>
        <Input value={logRef} onChange={(event) => setLogRef(event.target.value)} placeholder={t('Log ID or request ID')} />
        <Button
          type='button'
          variant='outline'
          onClick={() => {
            void api
              .post('/api/capability/showcase/import-log', { ref: logRef })
              .then((res) => {
                const data = res.data?.data || {}
                setForm({
                  ...form,
                  request_params: JSON.stringify(data.request_params || {}, null, 2),
                  response_snapshot: JSON.stringify(data.response_snapshot || {}, null, 2),
                  charge_usd: Number(data.charge_usd) || 0,
                  elapsed_ms: data.elapsed_ms,
                  source_log_ref: data.source_log_ref,
                })
              })
              .catch(handleServerError)
          }}
        >
          {t('Import from API call log')}
        </Button>
      </div>
      <label>
        <input
          type='checkbox'
          checked={Boolean(form.rights_confirmed)}
          onChange={(event) => setForm({ ...form, rights_confirmed: event.target.checked })}
        />
        {t('Media confirmed for public use')}
      </label>
      <div>
        {(['zh-TW', 'en', 'ru'] as const).map((lang) => (
          <Button key={lang} type='button' variant='outline' onClick={() => setPreviewLang(lang)}>
            {lang}
          </Button>
        ))}
      </div>
      <CapabilityShowcase
        capability={{
          public_id: props.capability.public_id,
          name: props.capability.public_id,
          description: '',
          name_i18n: {},
          description_i18n: {},
          category: props.capability.category,
          icon_url: props.capability.icon_url,
          cover_type: props.capability.cover_type,
          cover_url: props.capability.cover_url,
          endpoint_path: props.capability.endpoint_path,
          http_method: props.capability.http_method,
          is_async: props.capability.is_async,
          billing_mode: props.capability.billing_mode,
          price_unit: props.capability.price_unit,
          price_per_unit: props.capability.price_per_unit,
          input_price: props.capability.input_price,
          output_price: props.capability.output_price,
          pricing_tiers: props.capability.pricing_tiers,
          is_free: props.capability.is_free,
          doc_schema: {},
          protocol_type: props.capability.protocol_type,
          showcase_enabled: true,
          display_pattern: props.capability.display_pattern,
        }}
        apiBaseUrl=''
        previewLocale={previewLang}
        pattern={props.capability.display_pattern}
        samples={[previewSample]}
      />
      <div style={{ display: 'flex', gap: 8 }}>
        <Button type='button' variant='outline' onClick={props.onClose}>
          {t('Cancel')}
        </Button>
        <Button type='button' onClick={() => void save('draft')}>
          {t('Save draft')}
        </Button>
        <Button type='button' onClick={() => void save('published')}>
          {t('Publish')}
        </Button>
      </div>
      <CapabilityI18nModal
        open={i18nOpen}
        onOpenChange={setI18nOpen}
        names={titles}
        descriptions={captions}
        onSave={(next: { names: CapabilityI18n; descriptions: CapabilityI18n }) => {
          setForm({
            ...form,
            title_i18n: stringifyI18nField(next.names),
            caption_i18n: stringifyI18nField(next.descriptions),
          })
        }}
      />
      <MediaPickerModal
        open={picker !== null}
        onOpenChange={(open) => {
          if (!open) setPicker(null)
        }}
        kinds={['image', 'video', 'audio']}
        onPick={(pick) => {
          const id = Number(String(pick.url).split('/').pop())
          let type = 'image'
          if (pick.media_kind === 'audio') type = 'audio'
          if (pick.media_kind === 'video') type = 'video'
          if (picker === 'before') {
            setForm({ ...form, inputs: JSON.stringify([{ role: 'before', type, media_id: id }]) })
          } else if (picker === 'after') {
            setForm({ ...form, outputs: JSON.stringify([{ role: 'after', type, media_id: id }]) })
          } else if (picker === 'poster') {
            setForm({ ...form, poster_media_id: id })
          }
          setPicker(null)
        }}
      />
    </div>
  )
}

function parseSlots(raw: string): MediaSlot[] {
  try {
    const parsed = JSON.parse(raw) as MediaSlot[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function parseObject(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function parseUnknown(raw: string): unknown {
  try {
    return JSON.parse(raw)
  } catch {
    return undefined
  }
}

function parseTracks(raw: string): Array<{ language: string; text: string; speaker?: string }> {
  const parsed = parseUnknown(raw)
  if (!Array.isArray(parsed)) return [{ language: 'en', text: '' }]
  return parsed.map((item) => {
    const row = item as { language?: string; text?: string; speaker?: string }
    return { language: row.language || 'en', text: row.text || '', speaker: row.speaker }
  })
}

function samplePriceMismatch(
  capability: Capability,
  form: Sample,
  inputs: MediaSlot[]
): boolean {
  if (form.charge_usd <= 0) return false
  const prices = capabilityTierPrices(capability)
  if (prices.length === 0) return false
  if (capability.billing_mode === 'per_second') {
    const params = parseObject(form.request_params)
    const seconds = Number(params.duration ?? params.seconds ?? 0)
    if (seconds > 0) {
      return !prices.some((price) => Math.abs(form.charge_usd - price * seconds) <= 0.02)
    }
    return !prices.some((price) => {
      const ratio = form.charge_usd / price
      return ratio >= 1 && Math.abs(ratio - Math.round(ratio)) <= 0.02
    })
  }
  void inputs
  return !prices.some((price) => Math.abs(form.charge_usd - price) <= 0.0001)
}

function capabilityTierPrices(capability: Capability): number[] {
  const raw = capability.sku_prices
  if (Array.isArray(raw)) {
    return raw.map((item) => Number(item.price_per_unit) || 0).filter((price) => price > 0)
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw) as Array<{ price_per_unit?: number }>
      return parsed.map((item) => Number(item.price_per_unit) || 0).filter((price) => price > 0)
    } catch {
      return capability.price_per_unit > 0 ? [capability.price_per_unit] : []
    }
  }
  return capability.price_per_unit > 0 ? [capability.price_per_unit] : []
}
