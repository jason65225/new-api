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
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { getPublicCapabilities } from '@/features/capabilities/api'
import { getApiKeys } from '@/features/keys/api'
import { getUserLogs, getUserLogStats } from '@/features/usage-logs/api'
import { LOG_TYPE_ENUM } from '@/features/usage-logs/constants'
import type { UsageLog } from '@/features/usage-logs/data/schema'
import { getCurrencyDisplay } from '@/lib/currency'
import { formatQuota } from '@/lib/format'
import { handleServerError } from '@/lib/handle-server-error'

function toDateInput(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function logBadgeClass(type: number): string {
  if (type === LOG_TYPE_ENUM.ERROR) return 'b-red'
  if (type === LOG_TYPE_ENUM.REFUND) return 'b-orange'
  return 'b-green'
}

function logBadgeLabel(type: number, t: (key: string) => string): string {
  if (type === LOG_TYPE_ENUM.ERROR) return t('Error')
  if (type === LOG_TYPE_ENUM.REFUND) return t('Refund')
  return '200 OK'
}

function formatUsageCostUsd(quota: number): string {
  const { config } = getCurrencyDisplay()
  const unit = config.quotaPerUnit > 0 ? config.quotaPerUnit : 500000
  const usd = quota / unit
  const abs = Math.abs(usd)
  let digits = 2
  if (abs > 0 && abs < 1) {
    const trimmed = abs.toFixed(4).replace(/0+$/, '').replace(/\.$/, '')
    const frac = trimmed.split('.')[1] || ''
    digits = Math.max(2, frac.length)
  }
  const sign = usd < 0 ? '-' : ''
  return `${sign}$${abs.toFixed(digits)}`
}

function usageDetail(
  log: UsageLog,
  t: (key: string) => string
): string {
  if (log.prompt_tokens + log.completion_tokens > 0) {
    return `${t('Tokens')} · ${log.prompt_tokens} / ${log.completion_tokens}`
  }
  if (log.use_time > 0) {
    return `${t('Latency')} · ${log.use_time}s`
  }
  return t('1 call')
}

function defaultLogRange(): { start: string; end: string } {
  const end = new Date()
  const start = new Date()
  start.setDate(end.getDate() - 7)
  return { start: toDateInput(start), end: toDateInput(end) }
}

export function NoctoLogsPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const search = useSearch({ strict: false }) as {
    month?: string
    capability?: string
    token?: string
    status?: string
    request_id?: string
    start?: string
    end?: string
  }
  const [logs, setLogs] = useState<UsageLog[]>([])
  const [loadedKey, setLoadedKey] = useState('')
  const [quota, setQuota] = useState(0)
  const defaults = defaultLogRange()
  const capability = search.capability || ''
  const token = search.token || ''
  const status = search.status || ''
  const requestId = search.request_id || ''
  const start = search.start || (search.month ? `${search.month}-01` : defaults.start)
  const end = search.end || (search.month
    ? new Date(Date.UTC(Number(search.month.slice(0, 4)), Number(search.month.slice(5, 7)), 0)).toISOString().slice(0, 10)
    : defaults.end)
  const [requestDraft, setRequestDraft] = useState(requestId)
  const [draftFromUrl, setDraftFromUrl] = useState(requestId)
  const requestTimer = useRef<number | null>(null)
  if (requestId !== draftFromUrl) {
    setDraftFromUrl(requestId)
    setRequestDraft(requestId)
  }
  const [capabilityOptions, setCapabilityOptions] = useState<string[]>([])
  const [keyOptions, setKeyOptions] = useState<string[]>([])
  const [preset, setPreset] = useState<'7' | '30' | 'month'>('7')
  const [selected, setSelected] = useState<UsageLog | null>(null)
  const filterKey = [capability, token, status, requestId, start, end].join('|')
  const loading = loadedKey !== filterKey

  function writeSearch(next: {
    capability?: string
    token?: string
    status?: string
    request_id?: string
    start?: string
    end?: string
  }, replace: boolean) {
    void navigate({
      to: '/usage-logs',
      search: {
        capability: next.capability || undefined,
        token: next.token || undefined,
        status: next.status || undefined,
        request_id: next.request_id || undefined,
        start: next.start || undefined,
        end: next.end || undefined,
      },
      replace,
    })
  }

  useEffect(() => {
    let cancelled = false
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
    void (async () => {
      let responses
      if (status === 'err') {
        responses = [await getUserLogs({ ...base, type: LOG_TYPE_ENUM.ERROR })]
      } else if (status === 'ok') {
        responses = [await getUserLogs({ ...base, type: LOG_TYPE_ENUM.CONSUME })]
      } else if (status === 'refund') {
        responses = [await getUserLogs({ ...base, type: LOG_TYPE_ENUM.REFUND })]
      } else {
        responses = await Promise.all([
          getUserLogs({ ...base, type: LOG_TYPE_ENUM.CONSUME }),
          getUserLogs({ ...base, type: LOG_TYPE_ENUM.ERROR }),
          getUserLogs({ ...base, type: LOG_TYPE_ENUM.REFUND }),
        ])
      }
      if (cancelled) return
      const failed = responses.find((item) => !item.success)
      if (failed) {
        handleServerError(failed, t('Failed to load usage logs'))
      } else {
        const items = responses
          .flatMap((item) => (item.data?.items || []) as UsageLog[])
          .filter(
            (item) =>
              item.type === LOG_TYPE_ENUM.CONSUME ||
              item.type === LOG_TYPE_ENUM.ERROR ||
              item.type === LOG_TYPE_ENUM.REFUND
          )
          .sort((a, b) => b.created_at - a.created_at)
        setLogs(items)
      }
      const stats = await getUserLogStats({
        start_timestamp: startTs,
        end_timestamp: endTs,
      })
      if (cancelled) return
      if (stats.success && stats.data) setQuota(stats.data.quota || 0)
      setLoadedKey(filterKey)
    })()
    return () => {
      cancelled = true
    }
  }, [capability, token, status, requestId, start, end, filterKey, t])

  useEffect(() => {
    void getPublicCapabilities(i18n.language).then((response) => {
      if (response.success) {
        setCapabilityOptions((response.data || []).map((item) => item.public_id))
      }
    })
    void getApiKeys({ p: 1, size: 100 }).then((response) => {
      if (response.success) {
        setKeyOptions((response.data?.items || []).map((item) => item.name))
      }
    })
  }, [i18n.language])

  const capabilities = capabilityOptions
  const tokens = keyOptions
  const filtersActive = Boolean(capability || token || status || requestId)

  function applyPreset(next: '7' | '30' | 'month') {
    const now = new Date()
    const from = new Date()
    if (next === '7') from.setDate(now.getDate() - 7)
    if (next === '30') from.setDate(now.getDate() - 30)
    if (next === 'month') from.setDate(1)
    setPreset(next)
    writeSearch({
      capability,
      token,
      status,
      request_id: requestId,
      start: toDateInput(from),
      end: toDateInput(now),
    }, false)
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
          <div className='kpi-val'>{loading ? '—' : logs.length}</div>
        </div>
        <div className='kpi-card'>
          <div className='kpi-label'>{t('Spend')}</div>
          <div className='kpi-val'>{loading ? '—' : formatQuota(quota)}</div>
        </div>
        <div className='kpi-card'>
          <div className='kpi-label'>{t('Success')}</div>
          <div className='kpi-val'>
            {loading ? '—' : logs.filter((item) => item.type !== LOG_TYPE_ENUM.ERROR).length}
          </div>
        </div>
        <div className='kpi-card'>
          <div className='kpi-label'>{t('Failed')}</div>
          <div className='kpi-val'>
            {loading ? '—' : logs.filter((item) => item.type === LOG_TYPE_ENUM.ERROR).length}
          </div>
        </div>
      </div>
      <div className='toolbar filter-bar'>
        <select className='select' value={capability} onChange={(event) => writeSearch({ capability: event.target.value, token, status, request_id: requestId, start, end }, false)}>
          <option value=''>{t('All capabilities')}</option>
          {capabilities.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <select className='select' value={token} onChange={(event) => writeSearch({ capability, token: event.target.value, status, request_id: requestId, start, end }, false)}>
          <option value=''>{t('All keys')}</option>
          {tokens.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <select className='select' value={status} onChange={(event) => writeSearch({ capability, token, status: event.target.value, request_id: requestId, start, end }, false)}>
          <option value=''>{t('All statuses')}</option>
          <option value='ok'>{t('Success (2xx)')}</option>
          <option value='err'>{t('Failed (4xx / 5xx)')}</option>
          <option value='refund'>{t('Refund')}</option>
        </select>
        <div className='date-range-wrap'>
          <span style={{ fontSize: 12, color: 'var(--text-3)' }}>{t('Date')}</span>
          <input type='date' className='date-input' value={start} onChange={(event) => writeSearch({ capability, token, status, request_id: requestId, start: event.target.value, end }, false)} />
          <span className='date-sep'>→</span>
          <input type='date' className='date-input' value={end} onChange={(event) => writeSearch({ capability, token, status, request_id: requestId, start, end: event.target.value }, false)} />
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
          value={requestDraft}
          onChange={(event) => {
            const value = event.target.value
            setRequestDraft(value)
            if (requestTimer.current) window.clearTimeout(requestTimer.current)
            requestTimer.current = window.setTimeout(() => {
              writeSearch({ capability, token, status, request_id: value, start, end }, true)
            }, 400)
          }}
        />
        <button
          className='btn btn-sm'
          type='button'
          onClick={() => {
            const range = defaultLogRange()
            setRequestDraft('')
            setPreset('7')
            writeSearch({ start: range.start, end: range.end }, false)
          }}
        >
          {t('Clear filters')}
        </button>
      </div>
      <div className='table-wrap'>
        <table>
          <thead>
            <tr>
              <th>{t('Time (UTC)')}</th>
              <th>{t('Capability')}</th>
              <th>{t('API key')}</th>
              <th>{t('Billing and usage')}</th>
              <th>{t('Cost (USD)')}</th>
              <th>{t('Latency')}</th>
              <th>{t('Status')}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 6 }, (_, index) => (
                <tr key={`skeleton-${index}`}>
                  <td colSpan={7}>
                    <div className='skeleton-line' />
                  </td>
                </tr>
              ))
            ) : null}
            {!loading && logs.length === 0 ? (
              <tr>
                <td colSpan={7} className='empty'>
                  {filtersActive ? t('No usage logs match these filters') : t('No usage logs yet')}
                </td>
              </tr>
            ) : null}
            {!loading && logs.length > 0
              ? logs.map((log) => (
                <tr key={log.id} onClick={() => setSelected(log)} style={{ cursor: 'pointer' }}>
                  <td className='mono muted'>
                    {new Date(log.created_at * 1000).toISOString().slice(0, 19).replace('T', ' ')} UTC
                  </td>
                  <td>
                    <strong>{log.model_name || t('Capability')}</strong>
                  </td>
                  <td className='mono muted'>{log.token_name}</td>
                  <td className='mono'>{usageDetail(log, t)}</td>
                  <td className='mono' style={{ fontWeight: 600 }}>
                    {formatUsageCostUsd(log.quota)}
                  </td>
                  <td className='mono muted'>{log.use_time}s</td>
                  <td>
                    <span className={`badge ${logBadgeClass(log.type)}`}>
                      {logBadgeLabel(log.type, t)}
                    </span>
                  </td>
                </tr>
              ))
              : null}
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
