import { useParams } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { SectionPageLayout } from '@/components/layout'
import { adminGetDispute, adminResolveDispute } from '@/features/nocto-console/api/statements'
import { handleServerError } from '@/lib/handle-server-error'

export function StatementDisputeDetailPage() {
  const { t } = useTranslation()
  const params = useParams({ strict: false }) as { id?: string }
  const [data, setData] = useState<Record<string, unknown> | null>(null)
  const [note, setNote] = useState('')

  useEffect(() => {
    const id = Number(params.id)
    if (!id) return
    void adminGetDispute(id).then((res) => {
      if (!res.success) {
        handleServerError({ ...res, message: res.message ? t(res.message) : res.message }, t('Failed to load dispute'))
        return
      }
      setData(res.data)
    })
  }, [params.id, t])

  async function resolve() {
    const id = Number(params.id)
    const res = await adminResolveDispute(id, note)
    if (!res.success) {
      handleServerError({ ...res, message: res.message ? t(res.message) : res.message }, t('Failed to resolve dispute'))
      return
    }
    toast.success(t('Dispute resolved'))
    const refreshed = await adminGetDispute(id)
    if (refreshed.success) setData(refreshed.data)
  }

  const dispute = (data?.dispute || {}) as Record<string, unknown>
  const attachments = (data?.attachments || []) as { id: number; filename: string }[]
  const requests = (data?.requests || []) as Record<string, unknown>[]

  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>{t('Statement dispute')}</SectionPageLayout.Title>
      <SectionPageLayout.Content>
        {!data ? (
          <p>{t('Loading...')}</p>
        ) : (
          <div className='space-y-4'>
            <p>
              {String(dispute.ticket_no || '')} · {String(dispute.month || '')} · {dispute.status === 'resolved' ? t('Resolved') : t('Open')}
            </p>
            <p>{String(data.username || '')} · {String(data.email || '')}</p>
            <p>{String(dispute.description || '')}</p>
            <div>
              <h3 className='font-medium'>{t('Attachments')}</h3>
              {attachments.map((att) => (
                <div key={att.id}>
                  <a href={`/api/admin/billing/statements/attachments/${att.id}`} target='_blank' rel='noreferrer'>
                    {att.filename}
                  </a>
                </div>
              ))}
            </div>
            <div>
              <h3 className='font-medium'>{t('Referenced requests')}</h3>
              <pre className='overflow-auto rounded-md border p-2 text-xs'>{JSON.stringify(requests, null, 2)}</pre>
            </div>
            <div>
              <h3 className='font-medium'>{t('Statement snapshot')}</h3>
              <pre className='overflow-auto rounded-md border p-2 text-xs'>{JSON.stringify(data.statement, null, 2)}</pre>
            </div>
            {dispute.status === 'open' ? (
              <div className='space-y-2'>
                <textarea className='min-h-24 w-full rounded-md border p-2' value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('Resolution note')} />
                <button className='rounded-md border px-3 py-1' type='button' onClick={() => void resolve()}>
                  {t('Resolve dispute')}
                </button>
              </div>
            ) : (
              <p>{String(dispute.resolution_note || '')}</p>
            )}
          </div>
        )}
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}
