import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { api } from '@/lib/api'
import { handleServerError } from '@/lib/handle-server-error'

import type { Capability } from '../types'

type FeaturedRow = { capability_id: number; sample_id: number }

export function HomeFeaturedAdmin(props: { capabilities: Capability[] }) {
  const { t } = useTranslation()
  const query = useQuery({
    queryKey: ['home-featured-admin'],
    queryFn: async () => {
      const res = await api.get('/api/capability/home-featured')
      return (res.data?.data || []) as FeaturedRow[]
    },
  })
  const [rows, setRows] = useState<FeaturedRow[] | null>(null)
  const items = rows ?? query.data ?? []

  return (
    <div className='form-sec' style={{ marginBottom: 16 }}>
      <div className='sec-head'>
        <span className='sec-title'>{t('Homepage featured capabilities')}</span>
      </div>
      <p>{t('Choose up to 6 published capabilities and one published sample each.')}</p>
      {items.map((row, index) => (
        <div key={`featured-${row.capability_id}`} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
          <NativeSelect
            value={String(row.capability_id)}
            onChange={(event) => {
              const next = [...items]
              next[index] = { ...row, capability_id: Number(event.target.value) }
              setRows(next)
            }}
          >
            {props.capabilities.map((capability) => (
              <option key={capability.id} value={capability.id}>
                {capability.public_id}
              </option>
            ))}
          </NativeSelect>
          <Button
            type='button'
            variant='outline'
            onClick={() => setRows(items.filter((_, i) => i !== index))}
          >
            {t('Remove')}
          </Button>
        </div>
      ))}
      {items.length < 6 ? (
        <Button
          type='button'
          variant='outline'
          onClick={() =>
            setRows([
              ...items,
              { capability_id: props.capabilities[0]?.id || 0, sample_id: 0 },
            ])
          }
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
