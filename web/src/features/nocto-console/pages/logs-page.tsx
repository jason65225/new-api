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
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { getUserLogs, getUserLogStats } from '@/features/usage-logs/api'
import { LOG_TYPE_ENUM } from '@/features/usage-logs/constants'
import type { UsageLog } from '@/features/usage-logs/data/schema'
import { getCurrencyDisplay } from '@/lib/currency'
import { formatQuota } from '@/lib/format'
import { handleServerError } from '@/lib/handle-server-error'

function toDateInput(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function formatUsageCostUsd(quota: number): string {
  const { config } = getCurrencyDisplay()
  const unit = config.quotaPerUnit > 0 ? config.quotaPerUnit : 500000
  const usd = quota / unit
  const abs = Math.abs(usd)
  let digits = 2
  if (abs > 0 && abs < 0.01) {
    const trimmed = abs.toFixed(6).replace(/0+$/, '').replace(/\.$/, '')
    const frac = trimmed.split('.')[1] || ''
    digits = Math.min(6, Math.max(4, frac.length))
  }
  const sign = usd < 0 ? '-' : ''
  return `${sign}$${abs.toFixed(digits)}`
}

export function NoctoLogsPage() {
  const { t } = useTranslation()
  const [logs, setLogs] = useState<UsageLog[]>([])
  const [quota, setQuota] = useState(0)
  const [capability, setCapability] = useState('')
  const [token, setToken] = useState('')
  const [status, setStatus] = useState('')
  const [requestId, setRequestId] = useState('')
  const [start, setStart] = useState(() => {
    const date = new Date()
    date.setDate(date.getDate() - 7)
    return toDateInput(date)
  })
  const [end, setEnd] = useState(() => toDateInput(new Date()))
  const [preset, setPreset] = useState<'7' | '30' | 'month'>('7')
  const [selected, setSelected] = useState<UsageLog | null>(null)

  async function load() {
    const startTs = start ? Math.floor(new Date(`${start}T00:00:00Z`).getTime() / 1000) : undefined
    const endTs = end ? Math.floor(new Date(`${end}T23:59:59Z`).getTime() / 1000) : undefined
    const base = {
      p: 1,
      page_size: 100,
      model_name: capability || undefined,
      token_name: token || undefined,
      request_id: requestId || undefined,
      start_timestamp: startTs,
      end_timestamp: endTs,
    }
    const responses =
      status === 'err'
        ? [await getUserLogs({ ...base, type: LOG_TYPE_ENUM.ERROR })]
        : status === 'ok'
          ? [await getUserLogs({ ...base, type: LOG_TYPE_ENUM.CONSUME })]
          : await Promise.all([
              getUserLogs({ ...base, type: LOG_TYPE_ENUM.CONSUME }),
              getUserLogs({ ...base, type: LOG_TYPE_ENUM.ERROR }),
            ])
    const failed = responses.find((item) => !item.success)
    if (failed) {
      handleServerError(failed, t('Failed to load usage logs'))
    } else {
      const items = responses
        .flatMap((item) => (item.data?.items || []) as UsageLog[])
        .filter(
          (item) =>
            item.type === LOG_TYPE_ENUM.CONSUME ||
            item.type === LOG_TYPE_ENUM.ERROR
        )
        .sort((a, b) => b.created_at - a.created_at)
      setLogs(items)
    }
    const stats = await getUserLogStats({
      start_timestamp: startTs,
      end_timestamp: endTs,
    })
    if (stats.success && stats.data) setQuota(stats.data.quota || 0)
  }

  useEffect(() => {
    void load()
  }, [capability, token, status, requestId, start, end])

  const capabilities = useMemo(
    () => [...new Set(logs.map((item) => item.model_name).filter(Boolean))],
    [logs]
  )
  const tokens = useMemo(
    () => [...new Set(logs.map((item) => item.token_name).filter(Boolean))],
    [logs]
  )

  function applyPreset(next: '7' | '30' | 'month') {
    const now = new Date()
    const from = new Date()
    if (next === '7') from.setDate(now.getDate() - 7)
    if (next === '30') from.setDate(now.getDate() - 30)
    if (next === 'month') from.setDate(1)
    setPreset(next)
    setStart(toDateInput(from))
    setEnd(toDateInput(now))
  }

  function exportCsv() {
    const header = 'time,capability,token,quota,duration,type\n'
    const body = logs
      .map((log) =>
        [
          new Date(log.created_at * 1000).toISOString(),
          log.model_name,
          log.token_name,
          formatUsageCostUsd(log.quota),
          log.use_time,
          log.type,
        ].join(',')
      )
      .join('\n')
    const blob = new Blob([header + body], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'nocto-usage-logs.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <div className='page-head'>
        <div>
          <h1 className='page-title'>{t('Usage Logs')}</h1>
          <p className='page-sub'>
            {t('Search each API request by capability, with billing detail, latency, and status.')}
          </p>
        </div>
        <button className='btn' type='button' onClick={exportCsv}>
          {t('Export CSV')}
        </button>
      </div>
      <div className='kpi-grid'>
        <div className='kpi-card'>
          <div className='kpi-label'>{t('Requests')}</div>
          <div className='kpi-val'>{logs.length}</div>
        </div>
        <div className='kpi-card'>
          <div className='kpi-label'>{t('Spend')}</div>
          <div className='kpi-val'>{formatQuota(quota)}</div>
        </div>
        <div className='kpi-card'>
          <div className='kpi-label'>{t('Success')}</div>
          <div className='kpi-val'>
            {logs.filter((item) => item.type !== LOG_TYPE_ENUM.ERROR).length}
          </div>
        </div>
        <div className='kpi-card'>
          <div className='kpi-label'>{t('Failed')}</div>
          <div className='kpi-val'>
            {logs.filter((item) => item.type === LOG_TYPE_ENUM.ERROR).length}
          </div>
        </div>
      </div>
      <div className='toolbar filter-bar'>
        <select className='select' value={capability} onChange={(event) => setCapability(event.target.value)}>
          <option value=''>{t('All capabilities')}</option>
          {capabilities.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <select className='select' value={token} onChange={(event) => setToken(event.target.value)}>
          <option value=''>{t('All keys')}</option>
          {tokens.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <select className='select' value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value=''>{t('All statuses')}</option>
          <option value='ok'>{t('Success (2xx)')}</option>
          <option value='err'>{t('Failed (4xx / 5xx)')}</option>
        </select>
        <div className='date-range-wrap'>
          <span style={{ fontSize: 12, color: 'var(--text-3)' }}>{t('Date')}</span>
          <input type='date' className='date-input' value={start} onChange={(event) => setStart(event.target.value)} />
          <span className='date-sep'>→</span>
          <input type='date' className='date-input' value={end} onChange={(event) => setEnd(event.target.value)} />
        </div>
        <button className={`date-preset${preset === '7' ? ' active' : ''}`} type='button' onClick={() => applyPreset('7')}>
          {t('Last 7 days')}
        </button>
        <button className={`date-preset${preset === '30' ? ' active' : ''}`} type='button' onClick={() => applyPreset('30')}>
          {t('Last 30 days')}
        </button>
        <button className={`date-preset${preset === 'month' ? ' active' : ''}`} type='button' onClick={() => applyPreset('month')}>
          {t('This month')}
        </button>
        <input
          className='input mono'
          style={{ width: 180 }}
          placeholder={t('Search Request ID…')}
          value={requestId}
          onChange={(event) => setRequestId(event.target.value)}
        />
      </div>
      <div className='table-wrap'>
        <table>
          <thead>
            <tr>
              <th>{t('Time (GMT)')}</th>
              <th>{t('Capability')}</th>
              <th>{t('API key')}</th>
              <th>{t('Billing and usage')}</th>
              <th>{t('Cost (USD)')}</th>
              <th>{t('Latency')}</th>
              <th>{t('Status')}</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr>
                <td colSpan={7} className='empty'>
                  {t('No usage logs yet')}
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} onClick={() => setSelected(log)} style={{ cursor: 'pointer' }}>
                  <td className='mono muted'>
                    {new Date(log.created_at * 1000).toISOString().slice(0, 19).replace('T', ' ')}
                  </td>
                  <td>
                    <strong>{log.model_name || t('Capability')}</strong>
                  </td>
                  <td className='mono muted'>{log.token_name}</td>
                  <td className='mono'>
                    {log.prompt_tokens + log.completion_tokens > 0
                      ? `${t('Tokens')} · ${log.prompt_tokens} / ${log.completion_tokens}`
                      : log.use_time > 0
                        ? `${t('Latency')} · ${log.use_time}s`
                        : t('1 call')}
                  </td>
                  <td className='mono' style={{ fontWeight: 600 }}>
                    {formatUsageCostUsd(log.quota)}
                  </td>
                  <td className='mono muted'>{log.use_time}s</td>
                  <td>
                    <span className={`badge ${log.type === LOG_TYPE_ENUM.ERROR ? 'b-red' : 'b-green'}`}>
                      {log.type === LOG_TYPE_ENUM.ERROR ? t('Error') : '200 OK'}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div
        className={`modal-backdrop${selected ? ' open' : ''}`}
        onClick={(event) => {
          if (event.target === event.currentTarget) setSelected(null)
        }}
      >
        {selected ? (
          <div className='modal'>
            <div className='card-head'>
              <div className='card-title'>{t('Request detail')}</div>
              <button className='btn btn-sm' type='button' onClick={() => setSelected(null)}>
                ✕
              </button>
            </div>
            <p className='mono muted'>{selected.request_id || selected.id}</p>
            <p>{selected.model_name}</p>
            <p className='mono'>{formatUsageCostUsd(selected.quota)}</p>
            <p className='muted'>{selected.content}</p>
          </div>
        ) : null}
      </div>
    </>
  )
}
