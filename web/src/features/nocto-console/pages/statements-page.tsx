import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { toIntlLocale } from '@/i18n/languages'
import { getSelf } from '@/lib/api'
import { handleServerError } from '@/lib/handle-server-error'
import { useAuthStore } from '@/stores/auth-store'

import {
  downloadStatementFile,
  getStatement,
  getStatementMonths,
  submitStatementDispute,
  type StatementMonth,
  type StatementView,
} from '../api/statements'
import '../statement-page.css'
import '../statement-summary.css'

function money(value: string | number): string {
  const n = typeof value === 'number' ? value : Number(value)
  const abs = Math.abs(Number.isFinite(n) ? n : 0)
  return `${n < 0 ? '−' : ''}$${abs.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}`
}

function adjustValueClass(kind: string, adjustment: number): string {
  if (kind !== 'adjust') return ''
  if (adjustment < 0) return 'adjust-negative'
  return 'adjust-positive'
}

function signedMoney(value: string | number): string {
  const n = typeof value === 'number' ? value : Number(value)
  const amount = money(Math.abs(Number.isFinite(n) ? n : 0))
  if (n > 0) return `+ ${amount}`
  if (n < 0) return `− ${amount}`
  return amount
}

function currentUtcMonth(): string {
  return new Date().toISOString().slice(0, 7)
}

function statusBadgeClass(disputed: boolean, live: boolean): string {
  if (disputed) return 'b-violet'
  if (live) return 'b-orange'
  return 'b-green'
}

function statusLabel(disputed: boolean, live: boolean, t: (key: string) => string): string {
  if (disputed) return t('Disputed')
  if (live) return t('In progress')
  return t('Settled')
}

function stampLabel(live: boolean, asOf: string | undefined, t: (key: string) => string): string {
  const stamp = asOf?.replace('T', ' ').slice(0, 16) || ''
  if (live) return `${t('Updated')} ${stamp} UTC`
  return `${t('Snapshot')} ${stamp} UTC`
}

function closingFoot(live: boolean, t: (key: string) => string): string {
  if (live) return t('Current balance')
  return t('Month-end balance')
}

export function NoctoStatementsPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const search = useSearch({ strict: false }) as { month?: string }
  const user = useAuthStore((s) => s.auth.user)
  const setUser = useAuthStore((s) => s.auth.setUser)
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const [months, setMonths] = useState<StatementMonth[]>([])
  const month = search.month || currentUtcMonth()
  const [view, setView] = useState<StatementView | null>(null)
  const [loading, setLoading] = useState(true)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [disputeType, setDisputeType] = useState('')
  const [description, setDescription] = useState('')
  const [contact, setContact] = useState(user?.email || '')
  const [accountEmail, setAccountEmail] = useState(user?.email || '')
  const [requestIds, setRequestIds] = useState('')
  const [caps, setCaps] = useState<string[]>([])
  const [files, setFiles] = useState<File[]>([])
  const [formError, setFormError] = useState('')

  const monthOptions = useMemo(() => {
    const set = new Set(months.map((item) => item.month))
    if (set.size === 0) set.add(currentUtcMonth())
    return [...set].sort()
  }, [months])

  useEffect(() => {
    void getStatementMonths().then((res) => {
      if (res.success) setMonths(res.data || [])
    })
  }, [])

  useEffect(() => {
    if (user?.email) return
    void getSelf().then((response) => {
      const email = typeof response?.data?.email === 'string' ? response.data.email : ''
      if (!email) return
      setAccountEmail(email)
      if (user) setUser({ ...user, email })
    })
  }, [setUser, user])

  useEffect(() => {
    let cancelled = false
    void getStatement(month, i18n.language)
      .then((res) => {
        if (cancelled) return
        if (!res.success) {
          setView(null)
          return
        }
        setView(res.data)
      })
      .catch(() => {
        if (!cancelled) setView(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [month, i18n.language])

  function changeMonth(next: string) {
    void navigate({ to: '/statements', search: { month: next } })
  }

  async function exportFile(kind: 'csv' | 'pdf') {
    try {
      const blob = await downloadStatementFile(month, kind, i18n.language)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `nocto-statement-${month}.${kind}`
      link.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      handleServerError(error, t('Failed to export statement'))
    }
  }

  function openDispute() {
    setFormError('')
    setDisputeType('')
    setDescription('')
    setContact(accountEmail || user?.email || '')
    setRequestIds('')
    setCaps([])
    setFiles([])
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    if (window.matchMedia('(max-width:700px)').matches) dialog.classList.add('dp-fill')
  }

  async function onSubmitDispute(event: React.FormEvent) {
    event.preventDefault()
    if (!disputeType) {
      setFormError(t('Select a problem type.'))
      return
    }
    if (!description.trim()) {
      setFormError(t('Describe the problem.'))
      return
    }
    if (!contact.trim() || !contact.includes('@')) {
      setFormError(t('Enter a valid email address.'))
      return
    }
    if (
      files.length > 3 ||
      files.some(
        (file) =>
          !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
          file.size > 5 * 1024 * 1024
      )
    ) {
      setFormError(t('Check the number, format, and size of the screenshots.'))
      return
    }
    const form = new FormData()
    form.set('type', disputeType)
    form.set('description', description.trim())
    form.set('contact', contact.trim())
    form.set('request_ids', requestIds)
    form.set('capabilities', JSON.stringify(caps))
    files.forEach((file) => form.append('images', file))
    const res = await submitStatementDispute(month, form)
    if (!res.success) {
      handleServerError({ ...res, message: res.message ? t(res.message) : res.message }, t('Failed to submit dispute'))
      return
    }
    dialogRef.current?.close()
    toast.success(t('Submitted. We will reply by email within 2 business days.'))
    const refreshed = await getStatement(month, i18n.language)
    if (refreshed.success) setView(refreshed.data)
  }

  const live = view?.status === 'in_progress'
  const disputed = view?.status === 'disputed'
  const adjustment = Number(view?.summary.adjustment_usd || 0)
  const dailyMax = Math.max(0.0001, ...(view?.daily.map((d) => Number(d.consume_usd)) || [0]))
  const daysInMonth = view?.daily.length || 0
  const [today] = useState(() => new Date().toISOString().slice(0, 10))
  const narrow = typeof window !== 'undefined' && window.matchMedia('(max-width:700px)').matches

  const totals = (view?.items || []).reduce(
    (acc, item) => {
      acc.calls += item.calls
      acc.success += item.success
      acc.failed += item.failed
      acc.pending += item.pending
      if (item.unit === 'second') acc.seconds += item.billed_quantity
      else acc.callsQty += item.billed_quantity
      return acc
    },
    { calls: 0, success: 0, failed: 0, pending: 0, seconds: 0, callsQty: 0 }
  )

  function monthLabel(value: string) {
    const [y, m] = value.split('-').map(Number)
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(locale, {
      year: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    })
  }

  return (
    <section className='st-page'>
      <div className='page-head'>
        <div>
          <div className='st-title'>
            <h1 className='page-title'>{t('Monthly statement')}</h1>
          </div>
          <p className='page-sub'>{t('Review monthly balance changes and capability usage and charges.')}</p>
        </div>
        <div className='st-actions'>
          <button className='btn st-csv' type='button' onClick={() => void exportFile('csv')}>
            {t('Export CSV')}
          </button>
          <button className='btn st-pdf' type='button' onClick={() => void exportFile('pdf')}>
            {t('Download PDF')}
          </button>
        </div>
      </div>

      <div className='st-period'>
        <div className='st-period-left'>
          <div className='st-month'>
            <button
              type='button'
              aria-label={t('Previous month')}
              disabled={monthOptions.indexOf(month) <= 0}
              onClick={() => changeMonth(monthOptions[monthOptions.indexOf(month) - 1])}
            >
              ‹
            </button>
            <select
              aria-label={t('Select month')}
              value={month}
              onChange={(event) => changeMonth(event.target.value)}
            >
              {[...monthOptions]
                .reverse()
                .map((item) => (
                  <option key={item} value={item}>
                    {monthLabel(item)}
                  </option>
                ))}
            </select>
            <button
              type='button'
              aria-label={t('Next month')}
              disabled={monthOptions.indexOf(month) === monthOptions.length - 1}
              onClick={() => changeMonth(monthOptions[monthOptions.indexOf(month) + 1])}
            >
              ›
            </button>
          </div>
          <span className={`badge st-status ${statusBadgeClass(disputed, live)}`}>
            <span className='badge-dot' />
            {statusLabel(disputed, live, t)}
            {view?.ticket_no ? <span className='dp-ticket'> {view.ticket_no}</span> : null}
          </span>
        </div>
        <div className='st-meta'>
          <span>
            {t('Settled in UTC')} · {t('Currency: USD')}
          </span>
          <span>
            {stampLabel(live, view?.as_of, t)}
          </span>
        </div>
        {!live && view ? (
          <div className='dp-row'>
            {disputed ? (
              <span className='dp-help'>
                {t('Dispute under review')} · <span className='mono'>{view.ticket_no}</span>
              </span>
            ) : null}
            {!disputed && view.dispute_expired ? (
              <>
                <button type='button' className='dp-entry' disabled>
                  {t('Question about this statement?')}
                </button>
                <span className='dp-help'>{t('Dispute window closed')}</span>
                <span className='dp-help'>
                  {t('Dispute deadline:')} <span className='mono'>{view.dispute_deadline} UTC</span>
                </span>
              </>
            ) : null}
            {!disputed && !view.dispute_expired ? (
              <>
                <button type='button' className='dp-entry' onClick={openDispute}>
                  {t('Question about this statement?')}
                </button>
                <span className='dp-help'>{t('Disputes can be submitted within 15 days of settlement')}</span>
                <span className='dp-help'>
                  {t('Dispute deadline:')} <span className='mono'>{view.dispute_deadline} UTC</span>
                </span>
              </>
            ) : null}
          </div>
        ) : null}
      </div>

      {loading ? <p className='muted'>{t('Loading...')}</p> : null}
      {!loading && !view ? (
        <p className='muted'>{t('No statement for this month')}</p>
      ) : null}
      {!loading && view ? (
        <>
          <div className={`st-summary${adjustment !== 0 ? ' six' : ''}`}>
            {[
              [t('Opening balance'), money(view.summary.opening_usd), t('Carried forward from last month'), '', ''],
              [t('Top-ups this month'), money(view.summary.topup_usd), t('Credited this month'), '+', ''],
              [t('Spend this month'), money(view.summary.consume_usd), t('Usage charges this month'), '−', ''],
              [t('Refunds this month'), money(view.summary.refund_usd), t('Automatic refunds and settlement differences'), '+', ''],
              ...(adjustment !== 0
                ? [[
                    t('Other adjustments'),
                    signedMoney(view.summary.adjustment_usd),
                    adjustment < 0
                      ? t('Net amount from manual deductions and other adjustments')
                      : t('Net amount from rewards, credits, and other adjustments'),
                    '',
                    'adjust',
                  ]]
                : []),
              [t('Closing balance'), money(view.summary.closing_usd), closingFoot(live, t), '=', 'final'],
            ].map((card) => (
              <div key={card[0]} className={`kpi-card ${card[4] === 'final' ? 'st-final' : ''} ${card[4] === 'adjust' ? 'st-adjust' : ''}`}>
                <div className='kpi-label'>
                  <span>{card[0]}</span>
                  {card[3] ? (
                    <span className='st-op' aria-hidden='true'>
                      {card[3]}
                    </span>
                  ) : null}
                </div>
                <div className={`kpi-val ${adjustValueClass(card[4], adjustment)}`}>{card[1]}</div>
                <div className='kpi-foot'>{card[2]}</div>
              </div>
            ))}
          </div>
          {adjustment !== 0 ? (
            <div className='st-equation'>
              <span>
                {t('Opening')} + {t('Top-ups')} − {t('Spend')} + {t('Refunds')} {adjustment < 0 ? '−' : '+'} {t('Other adjustments')} = {t('Closing')}
              </span>
              <span className='st-eq-values'>
                <b>{money(view.summary.opening_usd)}</b> <span className='st-sign'>+</span>{' '}
                <b>{money(view.summary.topup_usd)}</b> <span className='st-sign'>−</span>{' '}
                <b>{money(view.summary.consume_usd)}</b> <span className='st-sign'>+</span>{' '}
                <b>{money(view.summary.refund_usd)}</b> <span className='st-sign'>{adjustment < 0 ? '−' : '+'}</span>{' '}
                <b>{money(Math.abs(adjustment))}</b> <span className='st-sign'>=</span>{' '}
                <b>{money(view.summary.closing_usd)}</b>
              </span>
            </div>
          ) : (
            <div className='st-equation'>
              <span>
                {t('Opening')} + {t('Top-ups')} − {t('Spend')} + {t('Refunds')} = {t('Closing')}
              </span>
              <span className='st-eq-values'>
                <b>{money(view.summary.opening_usd)}</b> <span className='st-sign'>+</span>{' '}
                <b>{money(view.summary.topup_usd)}</b> <span className='st-sign'>−</span>{' '}
                <b>{money(view.summary.consume_usd)}</b> <span className='st-sign'>+</span>{' '}
                <b>{money(view.summary.refund_usd)}</b> <span className='st-sign'>=</span>{' '}
                <b>{money(view.summary.closing_usd)}</b>
              </span>
            </div>
          )}

          <section className='card st-daily'>
            <div className='st-daily-head'>
              <div className='st-daily-info'>
                <h2 className='card-title'>{t('Daily spend')}</h2>
                <span className='card-sub'>{t('By charge date (UTC), refunds not deducted')}</span>
              </div>
              <span className='card-sub'>
                {t('Peak')} <span className='mono'>{money(dailyMax === 0.0001 ? 0 : dailyMax)}</span>
              </span>
            </div>
            <div className='st-bars' role='img' aria-label={`${t('Daily spend')} · ${monthLabel(month)}`}>
              {view.daily.map((day) => {
                const future = live && day.date > today
                const height = future ? 3 : Math.max(4, (Number(day.consume_usd) / dailyMax) * 100)
                return (
                  <div
                    key={day.date}
                    className={`st-bar${future ? ' future' : ''}`}
                    style={{ height: `${height}%` }}
                    title={`${day.date} UTC · ${money(day.consume_usd)}`}
                  />
                )
              })}
            </div>
            <div className='st-axis' aria-hidden='true'>
              {view.daily.map((day, index) => {
                const n = index + 1
                const show = narrow ? [1, 10, 20, daysInMonth].includes(n) : [1, 5, 10, 15, 20, 25, daysInMonth].includes(n)
                return <span key={day.date}>{show ? n : ''}</span>
              })}
            </div>
          </section>

          <section className='card st-detail'>
            <div className='card-head'>
              <div>
                <h2 className='card-title'>{t('Usage by capability')}</h2>
                <div className='card-sub'>{t('Grouped by public capability ID')}</div>
              </div>
              <span className='badge b-slate'>USD</span>
            </div>
            <div className='table-wrap'>
              <table className='st-table'>
                <colgroup>
                  <col style={{ width: '22%' }} />
                  <col style={{ width: '7.5%' }} />
                  <col style={{ width: '11%' }} />
                  <col style={{ width: '13%' }} />
                  <col style={{ width: '11%' }} />
                  <col style={{ width: '12%' }} />
                  <col style={{ width: '11%' }} />
                  <col style={{ width: '12.5%' }} />
                </colgroup>
                <thead>
                  <tr>
                    <th>{t('Capability')}</th>
                    <th className='num'>{t('Calls')}</th>
                    <th className='num'>{t('Success / fail')}</th>
                    <th className='num'>{t('Billed quantity')}</th>
                    <th className='num'>{t('Spend')}</th>
                    <th className='num'>{t('Refunds')}</th>
                    <th className='num'>{t('Net')}</th>
                    <th className='action'>
                      <span className='sr-only'>{t('Usage logs')}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {view.items.map((item) => (
                    <tr key={item.capability_id}>
                      <td className='c-cap'>
                        <div className='st-cap-name'>{item.name}</div>
                        <span className='st-cap-id'>{item.capability_id}</span>
                      </td>
                      <td className='num'>
                        <span className='m-label'>{t('Calls')}</span>
                        {item.calls.toLocaleString('en-US')}
                      </td>
                      <td className='num'>
                        <span className='m-label'>{t('Success / fail')}</span>
                        <span className='st-ok'>{item.success.toLocaleString('en-US')}</span>
                        {' / '}
                        <span className={item.failed ? 'st-fail' : 'st-zero'}>{item.failed.toLocaleString('en-US')}</span>
                        {item.pending ? (
                          <span className='st-small'>
                            {t('Pending')}: {item.pending.toLocaleString('en-US')}
                          </span>
                        ) : null}
                      </td>
                      <td className='num'>
                        <span className='m-label'>{t('Billed quantity')}</span>
                        <span className='mono'>{item.billed_quantity.toLocaleString('en-US')}</span>{' '}
                        {item.unit === 'second' ? t('seconds') : t('calls')}
                      </td>
                      <td className='num money'>
                        <span className='m-label'>{t('Spend')}</span>
                        {money(item.consume_usd)}
                      </td>
                      <td className={`num money ${Number(item.refund_usd) ? 'st-ok' : 'st-zero'}`}>
                        <span className='m-label'>{t('Refunds')}</span>
                        {money(item.refund_usd)}
                      </td>
                      <td className='num money st-net'>
                        <span className='m-label'>{t('Net')}</span>
                        {money(item.net_usd)}
                      </td>
                      <td className='action c-action'>
                        <Link
                          className='st-link'
                          to='/usage-logs'
                          search={{ month, capability: item.capability_id }}
                        >
                          {t('View details →')}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td className='c-cap st-total-label'>{t('Total')}</td>
                    <td className='num'>
                      <span className='m-label'>{t('Calls')}</span>
                      {totals.calls.toLocaleString('en-US')}
                    </td>
                    <td className='num'>
                      <span className='m-label'>{t('Success / fail')}</span>
                      <span className='st-ok'>{totals.success.toLocaleString('en-US')}</span>
                      {' / '}
                      <span className={totals.failed ? 'st-fail' : 'st-zero'}>{totals.failed.toLocaleString('en-US')}</span>
                    </td>
                    <td className='num'>
                      <span className='m-label'>{t('Billed quantity')}</span>
                      <div>
                        {totals.seconds.toLocaleString('en-US')} {t('seconds')}
                      </div>
                      <div>
                        {totals.callsQty.toLocaleString('en-US')} {t('calls')}
                      </div>
                    </td>
                    <td className='num money'>
                      <span className='m-label'>{t('Spend')}</span>
                      {money(view.summary.consume_usd)}
                    </td>
                    <td className='num money st-ok'>
                      <span className='m-label'>{t('Refunds')}</span>
                      {money(view.summary.refund_usd)}
                    </td>
                    <td className='num money st-net'>
                      <span className='m-label'>{t('Net')}</span>
                      {money(Number(view.summary.consume_usd) - Number(view.summary.refund_usd))}
                    </td>
                    <td className='action c-action' />
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className='st-table-note'>
              {t('Billed quantity is the original charged usage. Seconds and calls are totaled separately. Net = spend − refunds.')}
            </p>
          </section>

          {(view.disputes || []).length > 0 ? (
            <section className='st-disputes'>
              <h2>{t('Dispute history')}</h2>
              <ul>
                {(view.disputes || []).map((dispute) => (
                  <li key={dispute.ticket_no}>
                    <span className='mono'>{dispute.ticket_no}</span>
                    {' · '}
                    {dispute.status === 'resolved' ? t('Resolved') : t('Open')}
                    {' · '}
                    {new Date(dispute.created_at * 1000).toISOString().replace('T', ' ').slice(0, 16)} UTC
                    {dispute.resolution_note ? ` · ${dispute.resolution_note}` : ''}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <footer className='st-rules'>
            <strong>{t('Notes')}</strong>
            <div>
              <ul>
                <li>{t('All amounts are in USD. The statement period is settled in UTC.')}</li>
                <li>{t('Cross-month refunds are counted in the month the refund occurs.')}</li>
                <li>{t('A settled statement is a snapshot and does not change after later adjustments.')}</li>
              </ul>
            </div>
          </footer>
        </>
      ) : null}

      <dialog ref={dialogRef} className='dp-dialog' aria-labelledby='dpTitle'>
        <form className='dp-form' onSubmit={(event) => void onSubmitDispute(event)}>
          <div className='dp-head'>
            <div>
              <h2 id='dpTitle'>{t('Statement dispute')}</h2>
              <p>
                {t('Dispute deadline:')}
                {view?.dispute_deadline} UTC
              </p>
            </div>
            <button type='button' className='dp-close' aria-label={t('Close')} onClick={() => dialogRef.current?.close()}>
              ×
            </button>
          </div>
          <div className='dp-body'>
            <div className='dp-grid'>
              <div className='dp-field'>
                <label className='dp-label' htmlFor='dpMonth'>
                  {t('Disputed month')}
                </label>
                <input className='dp-control' id='dpMonth' value={monthLabel(month)} readOnly />
              </div>
              <div className='dp-field'>
                <label className='dp-label' htmlFor='dpType'>
                  {t('Problem type')} <span className='dp-required'>*</span>
                </label>
                <select
                  className='dp-control'
                  id='dpType'
                  value={disputeType}
                  onChange={(event) => setDisputeType(event.target.value)}
                >
                  <option value=''>{t('Select a problem type')}</option>
                  <option value='amount'>{t('Amount mismatch')}</option>
                  <option value='refund'>{t('Refund not received')}</option>
                  <option value='calls'>{t('Call count mismatch')}</option>
                  <option value='other'>{t('Other')}</option>
                </select>
              </div>
            </div>
            {(view?.items || []).length > 0 ? (
            <fieldset className='dp-field'>
              <legend className='dp-label' style={{ marginBottom: 6 }}>
                {t('Affected capabilities')} <span className='dp-optional'>{t('(optional)')}</span>
              </legend>
              <div className='dp-caps'>
                {(view?.items || []).map((item) => (
                  <label key={item.capability_id} className='dp-cap'>
                    <input
                      type='checkbox'
                      checked={caps.includes(item.capability_id)}
                      onChange={(event) => {
                        setCaps((prev) =>
                          event.target.checked
                            ? [...prev, item.capability_id]
                            : prev.filter((id) => id !== item.capability_id)
                        )
                      }}
                    />
                    <span>
                      {item.name}
                      <small>{item.capability_id}</small>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            ) : (
              <p className='dp-help'>{t('No capability usage this month')}</p>
            )}
            <div className='dp-field'>
              <label className='dp-label' htmlFor='dpDesc'>
                {t('Description')} <span className='dp-required'>*</span>
              </label>
              <textarea
                className='dp-control'
                id='dpDesc'
                rows={3}
                maxLength={2000}
                placeholder={t('Describe how the statement differs from your records')}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>
            <div className='dp-field'>
              <label className='dp-label' htmlFor='dpEmail'>
                {t('Contact email')} <span className='dp-required'>*</span>
              </label>
              <input
                className='dp-control'
                id='dpEmail'
                type='email'
                maxLength={254}
                value={contact}
                onChange={(event) => setContact(event.target.value)}
              />
            </div>
            <fieldset className='dp-field dp-attach'>
              <legend className='dp-label' style={{ marginBottom: 6 }}>
                {t('Attachments')} <span className='dp-optional'>{t('(optional)')}</span>
              </legend>
              <input
                className='dp-control'
                maxLength={500}
                placeholder={t('Request IDs, for example req_001, req_002')}
                value={requestIds}
                onChange={(event) => setRequestIds(event.target.value)}
              />
              <div className='dp-file'>
                <label className='dp-upload'>
                  <input
                    type='file'
                    accept='image/png,image/jpeg,image/webp'
                    multiple
                    onChange={(event) => setFiles([...(event.target.files || [])])}
                  />
                  {t('Attach screenshots')}
                </label>
                <span className='dp-hint'>
                  {files.length
                    ? files.map((file) => file.name).join(', ')
                    : t('Up to 3 PNG, JPG, or WebP images, 5 MB each')}
                </span>
              </div>
            </fieldset>
            <p className='dp-hint'>
              {t('Submitting a dispute does not change the settled snapshot. Any correction is recorded in the current month.')}
            </p>
            {formError ? (
              <div className='dp-error show' role='alert'>
                {formError}
              </div>
            ) : null}
          </div>
          <div className='dp-foot'>
            <button type='button' className='btn' onClick={() => dialogRef.current?.close()}>
              {t('Cancel')}
            </button>
            <button type='submit' className='btn st-csv'>
              {t('Submit dispute')}
            </button>
          </div>
        </form>
      </dialog>
    </section>
  )
}
