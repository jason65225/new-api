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
import { Link } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { getUserQuotaDates } from '@/features/dashboard/api'
import type { QuotaDataItem } from '@/features/dashboard/types'
import { getApiKeys } from '@/features/keys/api'
import type { ApiKey } from '@/features/keys/types'
import { usePublicApiBaseUrl } from '@/features/public-catalog/lib/api-base-url'
import { getUserLogs } from '@/features/usage-logs/api'
import { LOG_TYPE_ENUM } from '@/features/usage-logs/constants'
import type { UsageLog } from '@/features/usage-logs/data/schema'
import { getSelf } from '@/lib/api'
import { copyToClipboard } from '@/lib/copy-to-clipboard'
import { formatLogQuota, formatQuota } from '@/lib/format'
import { useAuthStore } from '@/stores/auth-store'

const ONBOARD_KEY = 'nocto.console.onboard.dismissed'

function dayKey(timestamp: number): string {
  const date = new Date(timestamp * 1000)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${month}/${day}`
}

export function NoctoOverviewPage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.auth.user)
  const apiBase = usePublicApiBaseUrl()
  const [quota, setQuota] = useState(user?.quota ?? 0)
  const [usedQuota, setUsedQuota] = useState(user?.used_quota ?? 0)
  const [requestCount, setRequestCount] = useState(user?.request_count ?? 0)
  const [keys, setKeys] = useState<ApiKey[]>([])
  const [logs, setLogs] = useState<UsageLog[]>([])
  const [chart, setChart] = useState<QuotaDataItem[]>([])
  const [chartMode, setChartMode] = useState<'spend' | 'calls'>('spend')
  const [todayCalls, setTodayCalls] = useState(0)
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem(ONBOARD_KEY) === '1'
  )
  const [showOnboard, setShowOnboard] = useState(true)

  useEffect(() => {
    const end = Math.floor(Date.now() / 1000)
    const start = end - 7 * 24 * 3600
    void getSelf().then((response) => {
      if (response?.success && response.data) {
        setQuota(Number(response.data.quota) || 0)
        setUsedQuota(Number(response.data.used_quota) || 0)
        setRequestCount(Number(response.data.request_count) || 0)
      }
    })
    void getApiKeys({ p: 1, size: 50 }).then((response) => {
      if (response.success && response.data) setKeys(response.data.items || [])
    })
    void getUserLogs({ p: 1, page_size: 20, type: LOG_TYPE_ENUM.CONSUME }).then(
      (response) => {
        if (response.success && response.data) {
          const items = ((response.data.items || []) as UsageLog[]).filter(
            (item) =>
              item.type === LOG_TYPE_ENUM.CONSUME ||
              item.type === LOG_TYPE_ENUM.ERROR
          )
          setLogs(items.slice(0, 5))
        }
      }
    )
    void getUserLogs({
      p: 1,
      page_size: 1,
      type: LOG_TYPE_ENUM.CONSUME,
      start_timestamp: Math.floor(new Date().setHours(0, 0, 0, 0) / 1000),
      end_timestamp: end,
    }).then((response) => {
      if (response.success && response.data) {
        setTodayCalls(response.data.total || 0)
      }
    })
    void getUserQuotaDates({
      start_timestamp: start,
      end_timestamp: end,
      default_time: 'day',
    }).then((response) => {
      if (response.success) setChart(response.data || [])
    })
  }, [])

  const enabledKeys = keys.filter((item) => item.status === 1).length
  const hasTopup = quota > 0 || usedQuota > 0
  const hasKey = keys.length > 0
  const hasLog = usedQuota > 0 || logs.some((item) => item.type === LOG_TYPE_ENUM.CONSUME)
  const completedSteps = [hasTopup, hasKey, hasLog].filter(Boolean).length
  const onboardComplete = completedSteps === 3

  const daily = useMemo(() => {
    const buckets = new Map<string, { quota: number; count: number }>()
    for (let i = 6; i >= 0; i -= 1) {
      const date = new Date()
      date.setDate(date.getDate() - i)
      const key = `${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')}`
      buckets.set(key, { quota: 0, count: 0 })
    }
    for (const item of chart) {
      const key = dayKey(item.created_at)
      const current = buckets.get(key)
      if (!current) continue
      current.quota += item.quota || 0
      current.count += item.count || 0
    }
    return [...buckets.entries()]
  }, [chart])

  const values = daily.map(([, item]) =>
    chartMode === 'spend' ? item.quota : item.count
  )
  const maxValue = Math.max(...values, 1)
  const points = values.map((value, index) => {
    const x = 60 + index * 90
    const y = 185 - (value / maxValue) * 140
    return { x, y }
  })
  const line = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ')
  const area = `${line} L ${points[points.length - 1]?.x ?? 600} 185 L 60 185 Z`

  const snippet = `curl --location '${apiBase}/v1/key' --header 'Authorization: Bearer YOUR_API_KEY'`

  async function copySnippet() {
    const ok = await copyToClipboard(snippet)
    toast.success(ok ? t('Copied to clipboard') : t('Copy failed'))
  }

  function dismissOnboard() {
    localStorage.setItem(ONBOARD_KEY, '1')
    setDismissed(true)
    setShowOnboard(false)
  }

  return (
    <>
      <div className='page-head'>
        <div>
          <h1 className='page-title'>
            {hasLog || hasKey || hasTopup
              ? t('Welcome back, {{name}}', { name: user?.username || '' })
              : t('Welcome, {{name}}', { name: user?.username || '' })}
          </h1>
          <p className='page-sub'>
            {t('Track balance, capability usage trends, and API key status.')}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          {!onboardComplete ? (
            <button
              className='btn'
              type='button'
              onClick={() => setShowOnboard((value) => !value)}
            >
              {showOnboard ? t('Hide getting started') : t('Show getting started')}
            </button>
          ) : null}
          <Link to='/keys' className='btn btn-primary'>
            + {t('Create API key')}
          </Link>
        </div>
      </div>

      {!onboardComplete && !dismissed && showOnboard ? (
        <div className='onboard-card'>
          <div className='onboard-top'>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 15, fontWeight: 700, color: '#fff' }}>
                  {t('Quick start · 3 steps to your first request')}
                </span>
                <span className='badge b-orange'>
                  {completedSteps} / 3 {t('completed')}
                </span>
              </div>
              <p className='card-sub' style={{ marginTop: 2 }}>
                {t('This card hides after the first successful call, or you can close it.')}
              </p>
            </div>
            <button className='btn btn-sm' type='button' onClick={dismissOnboard}>
              {t('Dismiss for now')}
            </button>
          </div>
          <div className='onboard-steps'>
            <div className={`step-box${hasTopup ? ' done' : ' current'}`}>
              <div className='step-head'>
                <span className='step-num'>
                  STEP 01{hasTopup ? ` · ${t('Done')}` : ''}
                </span>
              </div>
              <div className='step-title'>{t('Prepare account credit')}</div>
              <p className='step-desc'>
                {t('Current available balance')}{' '}
                <span className='mono' style={{ color: '#fff' }}>
                  {formatQuota(quota)}
                </span>
              </p>
              <Link to='/wallet' className='btn btn-sm'>
                {t('View wallet balance')}
              </Link>
            </div>
            <div className={`step-box${hasKey ? ' done' : hasTopup ? ' current' : ''}`}>
              <div className='step-head'>
                <span className='step-num'>
                  STEP 02{hasKey ? ` · ${t('Done')}` : hasTopup ? ` · ${t('Next')}` : ''}
                </span>
              </div>
              <div className='step-title'>{t('Create an API key')}</div>
              <p className='step-desc'>
                {t('Create a dedicated key for development or production.')}
              </p>
              <Link to='/keys' className='btn btn-primary btn-sm'>
                {t('Create key now')} →
              </Link>
            </div>
            <div className={`step-box${hasLog ? ' done' : hasKey ? ' current' : ''}`}>
              <div className='step-head'>
                <span className='step-num'>STEP 03</span>
              </div>
              <div className='step-title'>{t('Send the first request')}</div>
              <p className='step-desc'>
                {t('REST, CLI, and Remote MCP are supported. Copy to test.')}
              </p>
              <div className='mini-code' style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {t('cURL · Check the current key')}
                  </span>
                </div>
                {snippet}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className='btn btn-sm' type='button' onClick={() => void copySnippet()}>
                  {t('Copy cURL')}
                </button>
                <Link to='/docs' className='btn btn-sm'>
                  {t('View API docs')}
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <div className='kpi-grid'>
        <div className='kpi-card'>
          <div className='kpi-label'>
            <span>{t('Available balance')}</span>
            <span className='badge b-green'>USD</span>
          </div>
          <div className='kpi-val'>{formatQuota(quota)}</div>
          <div className='kpi-foot'>{t('Live wallet balance')}</div>
        </div>
        <div className='kpi-card'>
          <div className='kpi-label'>
            <span>{t('Used balance')}</span>
            <span className='badge b-orange'>{t('Billing')}</span>
          </div>
          <div className='kpi-val'>{formatQuota(usedQuota)}</div>
          <div className='kpi-foot'>{t('Lifetime consumption')}</div>
        </div>
        <div className='kpi-card'>
          <div className='kpi-label'>
            <span>{t("Today's requests")}</span>
            <span className='badge b-cyan'>{t('Current')}</span>
          </div>
          <div className='kpi-val'>{todayCalls || requestCount}</div>
          <div className='kpi-foot'>{t('Requests recorded for this account')}</div>
        </div>
        <div className='kpi-card'>
          <div className='kpi-label'>
            <span>{t('Enabled API keys')}</span>
            <span className='badge b-violet'>{t('Security')}</span>
          </div>
          <div className='kpi-val'>
            {enabledKeys} / {keys.length}
          </div>
          <div className='kpi-foot'>{t('Active keys versus total keys')}</div>
        </div>
      </div>

      <div className='ov-grid'>
        <div className='card'>
          <div className='card-head'>
            <div>
              <div className='card-title'>{t('7-day capability spend trend')}</div>
              <div className='card-sub'>
                {t('Daily totals across video, image, audio, and LLM capabilities')}
              </div>
            </div>
            <div className='seg-tabs'>
              <button
                className={`seg-btn${chartMode === 'spend' ? ' active' : ''}`}
                type='button'
                onClick={() => setChartMode('spend')}
              >
                {t('Spend')}
              </button>
              <button
                className={`seg-btn${chartMode === 'calls' ? ' active' : ''}`}
                type='button'
                onClick={() => setChartMode('calls')}
              >
                {t('Calls')}
              </button>
            </div>
          </div>
          <svg viewBox='0 0 640 220' width='100%' height='220' style={{ display: 'block' }}>
            <defs>
              <linearGradient id='areaGrad' x1='0' y1='0' x2='0' y2='1'>
                <stop offset='0%' stopColor={chartMode === 'spend' ? '#FF6B1A' : '#22D3EE'} stopOpacity='0.34' />
                <stop offset='100%' stopColor={chartMode === 'spend' ? '#FF6B1A' : '#22D3EE'} stopOpacity='0' />
              </linearGradient>
            </defs>
            <path d={area} fill='url(#areaGrad)' />
            <path
              d={line}
              fill='none'
              stroke={chartMode === 'spend' ? '#FF7A2F' : '#22D3EE'}
              strokeWidth='2.6'
              strokeLinecap='round'
              strokeLinejoin='round'
            />
            {points.map((point) => (
              <circle
                key={`${point.x}-${point.y}`}
                cx={point.x}
                cy={point.y}
                r='4.5'
                fill='#0B0D0F'
                stroke='#FF8A4C'
                strokeWidth='2.5'
              />
            ))}
            {daily.map(([label], index) => (
              <text
                key={label}
                x={60 + index * 90}
                y='206'
                fill='#6B7280'
                fontFamily='ui-monospace,monospace'
                fontSize='11'
                textAnchor='middle'
              >
                {index === daily.length - 1 ? t('Today') : label}
              </text>
            ))}
          </svg>
        </div>
        <div className='card'>
          <div className='card-head'>
            <div>
              <div className='card-title'>{t('Recent calls')}</div>
              <div className='card-sub'>{t('Latest 5 capability requests')}</div>
            </div>
            <Link to='/usage-logs' className='btn btn-sm'>
              {t('All logs')} →
            </Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {logs.length === 0 ? (
              <div className='empty'>{t('No usage logs yet')}</div>
            ) : (
              logs.map((log) => (
                <div className='oauth-row' style={{ margin: 0 }} key={log.id}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>
                      {log.model_name || t('Capability')}
                    </div>
                    <div className='mono muted' style={{ fontSize: 11.5 }}>
                      {log.token_name || t('API key')}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className='mono' style={{ fontWeight: 600 }}>
                      -{formatLogQuota(log.quota)}
                    </div>
                    <span className={`badge ${log.type === 5 ? 'b-red' : 'b-green'}`} style={{ fontSize: 10 }}>
                      {log.type === 5 ? t('Error') : '200 OK'}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </>
  )
}
