import { Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { SectionPageLayout } from '@/components/layout'
import { handleServerError } from '@/lib/handle-server-error'

import { adminListDisputes, type AdminDispute } from '@/features/nocto-console/api/statements'

function disputeTypeLabel(type: string, t: (key: string) => string): string {
  if (type === 'amount') return t('Amount mismatch')
  if (type === 'refund') return t('Refund not received')
  if (type === 'calls') return t('Call count mismatch')
  if (type === 'other') return t('Other')
  return type
}

export function StatementDisputesPage() {
  const { t } = useTranslation()
  const [rows, setRows] = useState<AdminDispute[]>([])
  const [status, setStatus] = useState('')
  const [month, setMonth] = useState('')
  const [username, setUsername] = useState('')
  const [ticket, setTicket] = useState('')

  useEffect(() => {
    let cancelled = false
    void adminListDisputes({
      p: 1,
      page_size: 50,
      status: status || undefined,
      month: month || undefined,
      username: username || undefined,
      ticket_no: ticket || undefined,
    }).then((res) => {
      if (cancelled) return
      if (!res.success) {
        handleServerError({ ...res, message: res.message ? t(res.message) : res.message }, t('Failed to load disputes'))
        return
      }
      setRows(res.data?.items || [])
    })
    return () => {
      cancelled = true
    }
  }, [status, month, username, ticket, t])

  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>{t('Statement disputes')}</SectionPageLayout.Title>
      <SectionPageLayout.Content>
        <div className='mb-4 flex flex-wrap gap-2'>
          <select className='h-9 rounded-md border px-2' value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value=''>{t('All statuses')}</option>
            <option value='open'>{t('Open')}</option>
            <option value='resolved'>{t('Resolved')}</option>
          </select>
          <input className='h-9 rounded-md border px-2' placeholder={t('Month')} value={month} onChange={(e) => setMonth(e.target.value)} />
          <input className='h-9 rounded-md border px-2' placeholder={t('Username')} value={username} onChange={(e) => setUsername(e.target.value)} />
          <input className='h-9 rounded-md border px-2' placeholder={t('Ticket no.')} value={ticket} onChange={(e) => setTicket(e.target.value)} />
        </div>
        <div className='overflow-x-auto rounded-md border'>
          <table className='w-full text-sm'>
            <thead>
              <tr className='border-b text-left'>
                <th className='p-2'>{t('Ticket no.')}</th>
                <th className='p-2'>{t('Month')}</th>
                <th className='p-2'>{t('User')}</th>
                <th className='p-2'>{t('Type')}</th>
                <th className='p-2'>{t('Status')}</th>
                <th className='p-2'>{t('Created')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td className='p-4 text-center' colSpan={6}>{t('No statement disputes')}</td>
                </tr>
              ) : rows.map((row) => (
                <tr key={row.id} className='border-b'>
                  <td className='p-2'>
                    <Link to='/statement-disputes/$id' params={{ id: String(row.id) }}>
                      {row.ticket_no}
                    </Link>
                  </td>
                  <td className='p-2'>{row.month}</td>
                  <td className='p-2'>{row.username || row.user_id}</td>
                  <td className='p-2'>{disputeTypeLabel(row.type, t)}</td>
                  <td className='p-2'>{row.status === 'resolved' ? t('Resolved') : t('Open')}</td>
                  <td className='p-2'>{new Date(row.created_at * 1000).toISOString().slice(0, 19).replace('T', ' ')} UTC</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}
