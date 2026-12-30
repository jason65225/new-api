import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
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

import type { Capability } from '../types'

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
}

export function CapabilityShowcaseAdmin(props: { capability: Capability }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [enabled, setEnabled] = useState(Boolean(props.capability.showcase_enabled))
  const [pattern, setPattern] = useState(props.capability.display_pattern || 'P1')
  const [editing, setEditing] = useState<Sample | null>(null)
  const [previewLang, setPreviewLang] = useState('zh-TW')
  const [rights, setRights] = useState(false)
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
            {samples.map((sample) => (
              <div key={sample.id} style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                <span>{sample.status}</span>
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
              rights={rights}
              onRights={setRights}
              previewLang={previewLang}
              onPreviewLang={setPreviewLang}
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
  rights: boolean
  onRights: (value: boolean) => void
  previewLang: string
  onPreviewLang: (value: string) => void
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const [form, setForm] = useState(props.sample)
  const [picker, setPicker] = useState(false)
  const [logRef, setLogRef] = useState('')
  const save = async (status: string) => {
    if (status === 'published' && !props.rights) {
      toast.error(t('Confirm the media is cleared for public use'))
      return
    }
    try {
      const payload = { ...form, status }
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
  return (
    <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
      <Label>{t('Title')} (JSON i18n, English required)</Label>
      <Textarea value={form.title_i18n} onChange={(e) => setForm({ ...form, title_i18n: e.target.value })} />
      <Label>{t('Caption')}</Label>
      <Textarea value={form.caption_i18n} onChange={(e) => setForm({ ...form, caption_i18n: e.target.value })} />
      <Label>{t('Inputs JSON')}</Label>
      <Textarea value={form.inputs} onChange={(e) => setForm({ ...form, inputs: e.target.value })} />
      <Label>{t('Outputs JSON')}</Label>
      <Textarea value={form.outputs} onChange={(e) => setForm({ ...form, outputs: e.target.value })} />
      <Button type='button' variant='outline' onClick={() => setPicker(true)}>
        {t('Choose from Media Library')}
      </Button>
      <Label>{t('Subtitle tracks JSON')}</Label>
      <Textarea
        value={form.subtitle_tracks}
        onChange={(e) => setForm({ ...form, subtitle_tracks: e.target.value })}
      />
      <Label>{t('Request parameters')}</Label>
      <Textarea
        value={form.request_params}
        onChange={(e) => setForm({ ...form, request_params: e.target.value })}
      />
      <Label>{t('Response snapshot')}</Label>
      <Textarea
        value={form.response_snapshot}
        onChange={(e) => setForm({ ...form, response_snapshot: e.target.value })}
      />
      <Label>{t('Highlight paths')}</Label>
      <Input
        value={form.highlight_paths}
        onChange={(e) => setForm({ ...form, highlight_paths: e.target.value })}
      />
      <Label>{t('Example charge')}</Label>
      <Input
        type='number'
        value={form.charge_usd}
        disabled={Boolean(form.source_log_ref)}
        onChange={(e) => setForm({ ...form, charge_usd: Number(e.target.value) || 0 })}
      />
      <div style={{ display: 'flex', gap: 8 }}>
        <Input value={logRef} onChange={(e) => setLogRef(e.target.value)} placeholder={t('Log ID or request ID')} />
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
        <input type='checkbox' checked={props.rights} onChange={(e) => props.onRights(e.target.checked)} />
        {t('Media confirmed for public use')}
      </label>
      <div>
        {(['zh-TW', 'en', 'ru'] as const).map((lang) => (
          <Button key={lang} type='button' variant='outline' onClick={() => props.onPreviewLang(lang)}>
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
        previewLocale={props.previewLang}
        pattern={props.capability.display_pattern}
        samples={[
          {
            id: form.id || 0,
            title: form.title_i18n,
            caption: form.caption_i18n,
            inputs: [],
            outputs: [],
            charge_usd: form.charge_usd,
            request_params: {},
          },
        ]}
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
      <MediaPickerModal
        open={picker}
        onOpenChange={setPicker}
        kinds={['image', 'video', 'audio']}
        onPick={(pick) => {
          const id = Number(String(pick.url).split('/').pop())
          setForm({
            ...form,
            inputs: JSON.stringify([{ role: 'before', type: pick.media_kind === 'audio' ? 'audio' : pick.media_kind, media_id: id }]),
          })
          setPicker(false)
        }}
      />
    </div>
  )
}
