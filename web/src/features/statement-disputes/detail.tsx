import { Link, useParams } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { SectionPageLayout } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  adminDisputeAttachmentBlob,
  adminGetDispute,
  adminResolveDispute,
} from '@/features/nocto-console/api/statements'
import { handleServerError } from '@/lib/handle-server-error'
import '@/features/nocto-console/statement-summary.css'

type DisputeRecord = {
  ticket_no?: string
  month?: string
  status?: string
  type?: string
  contact?: string
  description?: string
  resolution_note?: string
  resolved_at?: number
  adjustment_usd?: string
  user_id?: number
}

type StatementItem = {
  capability_id: string
  name: string
  calls: number
  success: number
  failed: number
  billed_quantity: number
  unit: string
  consume_usd: string
  refund_usd: string
  net_usd: string
}

type StatementSummary = {
  opening_usd: string
  topup_usd: string
  consume_usd: string
  refund_usd: string
  adjustment_usd: string
  closing_usd: string
}

type StatementSnapshot = {
  period_start?: string
  period_end?: string
  as_of?: string
  summary?: StatementSummary
  items?: StatementItem[]
}

type RequestInfo = {
  request_id?: string
  upstream_task_id?: string
  channel_id?: number
  channel_name?: string
  status?: string
  fail_reason?: string
}

type AttachmentInfo = { id: number; filename: string }

function disputeTypeLabel(type: string, t: (key: string) => string): string {
  if (type === 'amount') return t('Amount mismatch')
  if (type === 'refund') return t('Refund not received')
  if (type === 'calls') return t('Call count mismatch')
  if (type === 'other') return t('Other')
  return type
}

function formatUtc(value?: string): string {
  if (!value) return '—'
  return value.replace('T', ' ').replace('Z', ' UTC')
}

function formatUnix(value?: number): string {
  if (!value) return '—'
  return `${new Date(value * 1000).toISOString().slice(0, 19).replace('T', ' ')} UTC`
}

function AttachmentThumb(props: { attachment: AttachmentInfo; onOpen: (url: string, name: string) => void }) {
  const [url, setUrl] = useState('')

  useEffect(() => {
    let objectUrl = ''
    let cancelled = false
    void adminDisputeAttachmentBlob(props.attachment.id).then((blob) => {
      if (cancelled) return
      objectUrl = URL.createObjectURL(blob)
      setUrl(objectUrl)
    })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [props.attachment.id])

  if (!url) return <span className='muted'>{props.attachment.filename}</span>
  return (
    <button type='button' className='btn btn-sm' onClick={() => props.onOpen(url, props.attachment.filename)}>
      <img src={url} alt={props.attachment.filename} style={{ maxWidth: 160, maxHeight: 120, width: 'auto', height: 'auto', objectFit: 'contain', borderRadius: 8 }} />
    </button>
  )
}

export function StatementDisputeDetailPage() {
  const { t } = useTranslation()
  const params = useParams({ strict: false }) as { id?: string }
  const [data, setData] = useState<Record<string, unknown> | null>(null)
  const [note, setNote] = useState('')
  const [adjustment, setAdjustment] = useState('')
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null)

  useEffect(() => {
    const id = Number(params.id)
    if (!id) return
    let cancelled = false
    void adminGetDispute(id).then((res) => {
      if (cancelled) return
      if (!res.success) {
        handleServerError({ ...res, message: res.message ? t(res.message) : res.message }, t('Failed to load dispute'))
        return
      }
      setData(res.data)
    })
    return () => {
      cancelled = true
    }
  }, [params.id, t])

  async function resolve() {
    const id = Number(params.id)
    const amount = adjustment.trim()
    if (amount && !note.trim()) {
      toast.error(t('Resolution note is required'))
      return
    }
    const res = await adminResolveDispute(id, note, amount)
    if (!res.success) {
      handleServerError({ ...res, message: res.message ? t(res.message) : res.message }, t('Failed to resolve dispute'))
      return
    }
    toast.success(t('Dispute resolved'))
    if (res.data?.dispute && data) {
      setData({
        ...data,
        dispute: { ...(data.dispute as Record<string, unknown>), ...res.data.dispute },
        resolver: res.data.resolver || data.resolver,
      })
    }
    const refreshed = await adminGetDispute(id)
    if (refreshed.success) {
      setData({
        ...refreshed.data,
        resolver: refreshed.data.resolver || res.data?.resolver || '',
      })
    }
  }

  const dispute = (data?.dispute || {}) as DisputeRecord
  const statement = (data?.statement || {}) as StatementSnapshot
  const summary = statement.summary
  const items = statement.items || []
  const attachments = (data?.attachments || []) as AttachmentInfo[]
  const requests = (data?.requests || []) as RequestInfo[]
  const adjustmentUsd = Number(summary?.adjustment_usd || 0)
  const userBits = [String(data?.username || ''), data?.user_id ? `#${String(data.user_id)}` : '', String(data?.email || '')].filter(Boolean)

  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>{t('Statement dispute')}</SectionPageLayout.Title>
      <Link to='/statement-disputes' className='btn btn-sm' style={{ marginBottom: 12 }}>
        {t('Back to disputes')}
      </Link>
      <SectionPageLayout.Content>
      {!data ? (
        <p className='muted'>{t('Loading...')}</p>
      ) : (
        <div className='card dispute-detail'>
          <div className='card-head'>
            <div>
              <div className='card-title'>{dispute.ticket_no}</div>
              <div className='card-sub'>
                {dispute.month} · {dispute.status === 'resolved' ? t('Resolved') : t('Open')}
              </div>
            </div>
          </div>
          <dl className='dispute-fields'>
            <div><dt>{t('User')}</dt><dd>{userBits.join(' · ')}</dd></div>
            <div><dt>{t('Type')}</dt><dd>{disputeTypeLabel(dispute.type || '', t)}</dd></div>
            <div><dt>{t('Contact email')}</dt><dd>{dispute.contact || t('None')}</dd></div>
            <div><dt>{t('Description')}</dt><dd>{dispute.description}</dd></div>
          </dl>

          <h3 className='card-title dispute-section'>{t('Attachments')}</h3>
          {attachments.length === 0 ? (
            <p className='muted'>{t('None')}</p>
          ) : (
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              {attachments.map((att) => (
                <AttachmentThumb key={att.id} attachment={att} onOpen={(url, name) => setPreview({ url, name })} />
              ))}
            </div>
          )}

          <h3 className='card-title dispute-section'>{t('Referenced requests')}</h3>
          {requests.length === 0 ? (
            <p className='muted'>{t('None')}</p>
          ) : (
            <div className='table-wrap'>
              <table>
                <thead>
                  <tr>
                    <th>{t('Request ID')}</th>
                    <th>{t('Upstream task ID')}</th>
                    <th>{t('Channel')}</th>
                    <th>{t('Status')}</th>
                    <th>{t('Failure reason')}</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((row) => (
                    <tr key={row.request_id}>
                      <td>{row.request_id}</td>
                      <td>{row.upstream_task_id || t('None')}</td>
                      <td>{row.channel_name ? `${row.channel_name} (#${row.channel_id})` : row.channel_id || t('None')}</td>
                      <td>{row.status || t('None')}</td>
                      <td>{row.fail_reason || t('None')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <h3 className='card-title dispute-section'>{t('Statement snapshot')}</h3>
          <p className='muted'>
            {t('Statement period')}: {formatUtc(statement.period_start)} – {formatUtc(statement.period_end)}
          </p>
          <p className='muted'>
            {t('Settled at')}: {formatUtc(statement.as_of)}
          </p>
          {summary ? (
            <div className={`st-summary${adjustmentUsd !== 0 ? ' six' : ''}`}>
              {[
                [t('Opening balance'), `$${summary.opening_usd}`],
                [t('Top-ups this month'), `$${summary.topup_usd}`],
                [t('Spend this month'), `$${summary.consume_usd}`],
                [t('Refunds this month'), `$${summary.refund_usd}`],
                ...(adjustmentUsd !== 0
                  ? [[t('Other adjustments'), `${adjustmentUsd < 0 ? '−' : '+'} $${Math.abs(adjustmentUsd).toFixed(4)}`]]
                  : []),
                [t('Closing balance'), `$${summary.closing_usd}`],
              ].map((card) => (
                <div key={card[0]} className='kpi-card'>
                  <div className='kpi-label'>{card[0]}</div>
                  <div className='kpi-val'>{card[1]}</div>
                </div>
              ))}
            </div>
          ) : null}
          {adjustmentUsd !== 0 ? (
            <p className='muted'>
              {t('Opening')} + {t('Top-ups')} − {t('Spend')} + {t('Refunds')} {adjustmentUsd < 0 ? '−' : '+'} {t('Other adjustments')} = {t('Closing')}
            </p>
          ) : null}
          <div className='table-wrap'>
            <table>
              <thead>
                <tr>
                  <th>{t('Capability')}</th>
                  <th>{t('Calls')}</th>
                  <th>{t('Success / fail')}</th>
                  <th>{t('Billed quantity')}</th>
                  <th>{t('Spend')}</th>
                  <th>{t('Refunds')}</th>
                  <th>{t('Net')}</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={7}>{t('None')}</td>
                  </tr>
                ) : (
                  items.map((item) => (
                    <tr key={item.capability_id}>
                      <td>
                        {item.name}
                        <div className='muted'>{item.capability_id}</div>
                      </td>
                      <td>{item.calls}</td>
                      <td>
                        {item.success} / {item.failed}
                      </td>
                      <td>
                        {item.billed_quantity} {item.unit}
                      </td>
                      <td>${item.consume_usd}</td>
                      <td>${item.refund_usd}</td>
                      <td>${item.net_usd}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {dispute.status === 'open' ? (
            <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
              <label>
                {t('Adjustment amount (USD)')}
                <Input value={adjustment} onChange={(event) => setAdjustment(event.target.value)} placeholder={t('Optional signed amount, for example -1.5000')} />
              </label>
              <Textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder={t('Resolution note')} />
              <Button type='button' onClick={() => void resolve()}>
                {t('Resolve dispute')}
              </Button>
            </div>
          ) : (
            <div>
              <p>
                {t('Resolved')}: {dispute.resolution_note}
              </p>
              <p>
                {t('Resolved by')}: {String(data.resolver || t('None'))}
              </p>
              <p>
                {t('Resolved at')}: {formatUnix(dispute.resolved_at)}
              </p>
              {dispute.adjustment_usd ? (
                <p>
                  {t('Wallet adjustment')}: {dispute.adjustment_usd} USD
                </p>
              ) : null}
            </div>
          )}
        </div>
      )}
      <Dialog open={preview !== null} onOpenChange={(open) => { if (!open) setPreview(null) }}>
        <DialogContent className='sm:max-w-3xl'>
          <DialogTitle>{preview?.name || t('Attachments')}</DialogTitle>
          {preview ? <img src={preview.url} alt={preview.name} style={{ width: '100%', height: 'auto' }} /> : null}
        </DialogContent>
      </Dialog>
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}
