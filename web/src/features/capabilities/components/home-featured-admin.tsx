import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { api } from '@/lib/api'
import { handleServerError } from '@/lib/handle-server-error'

import { parseI18nField } from '../lib/i18n-fields'
import type { Capability } from '../types'

type FeaturedRow = { capability_id: number; sample_id: number }
type SampleOption = { id: number; status: string; title_i18n: string }

export function HomeFeaturedAdmin(props: { capabilities: Capability[] }) {
  const { t } = useTranslation()
  const query = useQuery({
    queryKey: ['home-featured-admin'],
    queryFn: async () => {
      const res = await api.get('/api/capability/home-featured')
      return (res.data?.data || []) as FeaturedRow[]
    },
  })
  const samplesQuery = useQuery({
    queryKey: ['home-featured-samples', props.capabilities.map((item) => item.id).join(',')],
    queryFn: async () => {
      const entries = await Promise.all(
        props.capabilities.map(async (capability) => {
          const res = await api.get(`/api/capability/${capability.id}/showcase`)
          return [capability.id, (res.data?.data?.samples || []) as SampleOption[]] as const
        })
      )
      return Object.fromEntries(entries) as Record<number, SampleOption[]>
    },
  })
  const [rows, setRows] = useState<FeaturedRow[] | null>(null)
  const items = rows ?? query.data ?? []
  const samplesByCap = samplesQuery.data || {}

  const move = (index: number, delta: number) => {
    const next = [...items]
    const target = index + delta
    if (target < 0 || target >= next.length) return
    const swap = next[index]
    next[index] = next[target]
    next[target] = swap
    setRows(next)
  }

  return (
    <div className='form-sec' style={{ marginBottom: 16 }}>
      <div className='sec-head'>
        <span className='sec-title'>{t('Homepage featured capabilities')}</span>
      </div>
      <p>{t('Choose up to 6 published capabilities and one published sample each.')}</p>
      {items.map((row, index) => {
        const published = (samplesByCap[row.capability_id] || []).filter(
          (sample) => sample.status === 'published'
        )
        return (
          <div key={`featured-${row.capability_id}-${row.sample_id}`} style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
            <NativeSelect
              value={String(row.capability_id)}
              onChange={(event) => {
                const capabilityId = Number(event.target.value)
                const first = (samplesByCap[capabilityId] || []).find((sample) => sample.status === 'published')
                const next = [...items]
                next[index] = { capability_id: capabilityId, sample_id: first?.id || 0 }
                setRows(next)
              }}
            >
              {props.capabilities.map((capability) => (
                <option key={capability.id} value={capability.id}>
                  {capability.public_id}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              value={String(row.sample_id || published[0]?.id || 0)}
              onChange={(event) => {
                const next = [...items]
                next[index] = { ...row, sample_id: Number(event.target.value) }
                setRows(next)
              }}
            >
              <option value='0'>{t('Choose a published sample')}</option>
              {published.map((sample) => (
                <option key={sample.id} value={sample.id}>
                  {parseI18nField(sample.title_i18n).en || `#${sample.id}`}
                </option>
              ))}
            </NativeSelect>
            <Button type='button' variant='outline' onClick={() => move(index, -1)}>
              {t('Move up')}
            </Button>
            <Button type='button' variant='outline' onClick={() => move(index, 1)}>
              {t('Move down')}
            </Button>
            <Button
              type='button'
              variant='outline'
              onClick={() => setRows(items.filter((_, i) => i !== index))}
            >
              {t('Remove')}
            </Button>
          </div>
        )
      })}
      {items.length < 6 ? (
        <Button
          type='button'
          variant='outline'
          onClick={() => {
            const capability = props.capabilities[0]
            const first = (samplesByCap[capability?.id || 0] || []).find((sample) => sample.status === 'published')
            setRows([
              ...items,
              { capability_id: capability?.id || 0, sample_id: first?.id || 0 },
            ])
          }}
        >
          {t('Add featured capability')}
        </Button>
      ) : null}
      <Button
        type='button'
        onClick={() => {
          void api
            .put('/api/capability/home-featured', items)
            .then(() => {
              toast.success(t('Saved'))
              setRows(null)
              void query.refetch()
            })
            .catch(handleServerError)
        }}
      >
        {t('Save')}
      </Button>
    </div>
  )
}
