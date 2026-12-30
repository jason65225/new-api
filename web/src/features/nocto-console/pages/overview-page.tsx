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
import { Link, useNavigate } from '@tanstack/react-router'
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
import { accountDisplayName } from '@/lib/sync-auth-user'
import { useAuthStore } from '@/stores/auth-store'

const ONBOARD_COLLAPSE_KEY = 'nocto.console.onboard.collapsed'
const ONBOARD_DISMISSED_KEY = 'nocto.console.onboard.dismissed'
const ACCOUNT_DISMISS_KEY = 'nocto.console.account.complete.dismissed'

function dayKey(timestamp: number): string {
  const date = new Date(timestamp * 1000)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${month}/${day}`
}

function readCollapsedPreference(): boolean | null {
  const stored = localStorage.getItem(ONBOARD_COLLAPSE_KEY)
  if (stored === '1') return true
  if (stored === '0') return false
  if (localStorage.getItem(ONBOARD_DISMISSED_KEY) === '1') return true
  return null
}

function stepTwoSuffix(
  hasKey: boolean,
  hasTopup: boolean,
  t: (key: string) => string
) {
  if (hasKey) return ` · ${t('Done')}`
  if (hasTopup) return ` · ${t('Next')}`
  return ''
}

function stepClass(done: boolean, current: boolean) {
  if (done) return 'step-box done'
  if (current) return 'step-box current'
  return 'step-box'
}

function CompleteIcon(props: { name: 'mail' | 'lock' | 'user' }) {
  if (props.name === 'mail') {
    return (
      <svg viewBox='0 0 24 24'>
        <rect x='3' y='5' width='18' height='14' rx='2' />
        <path d='m3 7 9 6 9-6' />
      </svg>
    )
  }
  if (props.name === 'lock') {
    return (
      <svg viewBox='0 0 24 24'>
        <rect x='5' y='10' width='14' height='11' rx='2' />
        <path d='M8 10V7a4 4 0 0 1 8 0v3' />
      </svg>
    )
  }
  return (
    <svg viewBox='0 0 24 24'>
      <circle cx='12' cy='8' r='4' />
      <path d='M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2' />
    </svg>
  )
}

function StampMark() {
  return (
    <div className='stamp' aria-hidden='true'>
      <svg viewBox='0 0 120 120'>
        <g filter='url(#stamp-grain)' fill='none' stroke='currentColor'>
          <circle cx='60' cy='60' r='53' strokeWidth='5' />
          <circle cx='60' cy='60' r='45' strokeWidth='2' />
          <path
            d='m35 61 17 17 34-36'
            strokeWidth='9'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </g>
      </svg>
    </div>
  )
}

export function NoctoOverviewPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.auth.user)
  const apiBase = usePublicApiBaseUrl()
  const [quota, setQuota] = useState(user?.quota ?? 0)
  const [usedQuota, setUsedQuota] = useState(user?.used_quota ?? 0)
  const [requestCount, setRequestCount] = useState(user?.request_count ?? 0)
  const [email, setEmail] = useState(user?.email || '')
  const [hasPassword, setHasPassword] = useState(user?.has_password !== false)
  const [usernameCanChange, setUsernameCanChange] = useState(false)
  const [username, setUsername] = useState(user?.username || '')
  const [keys, setKeys] = useState<ApiKey[]>([])
  const [logs, setLogs] = useState<UsageLog[]>([])
  const [chart, setChart] = useState<QuotaDataItem[]>([])
  const [chartMode, setChartMode] = useState<'spend' | 'calls'>('spend')
  const [todayCalls, setTodayCalls] = useState(0)
  const [collapsePref, setCollapsePref] = useState<boolean | null>(() =>
    readCollapsedPreference()
  )
  const [accountDismissed, setAccountDismissed] = useState(
    () => localStorage.getItem(ACCOUNT_DISMISS_KEY) === '1'
  )

  useEffect(() => {
    const end = Math.floor(Date.now() / 1000)
    const start = end - 7 * 24 * 3600
    void getSelf().then((response) => {
      if (response?.success && response.data) {
        setQuota(Number(response.data.quota) || 0)
        setUsedQuota(Number(response.data.used_quota) || 0)
        setRequestCount(Number(response.data.request_count) || 0)
        setEmail(String(response.data.email || ''))
        setHasPassword(response.data.has_password !== false)
        setUsernameCanChange(Boolean(response.data.username_can_change))
        setUsername(String(response.data.username || ''))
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
  const hasUsedKey = keys.some((item) => (item.accessed_time || 0) > 0)
  const completedSteps = [hasTopup, hasKey, hasUsedKey].filter(Boolean).length
  const onboardComplete = completedSteps === 3
  const collapsed = collapsePref === null ? onboardComplete : collapsePref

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
  const line = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
    .join(' ')
  const area = `${line} L ${points.at(-1)?.x ?? 600} 185 L 60 185 Z`
  const lineColor = chartMode === 'spend' ? '#FF7A2F' : '#22D3EE'
  const snippet = `curl --location '${apiBase}/v1/key' --header 'Authorization: Bearer YOUR_API_KEY'`

  async function copySnippet() {
    const ok = await copyToClipboard(snippet)
    toast.success(ok ? t('Copied to clipboard') : t('Copy failed'))
  }

  function persistCollapsed(next: boolean) {
    localStorage.setItem(ONBOARD_COLLAPSE_KEY, next ? '1' : '0')
    localStorage.removeItem(ONBOARD_DISMISSED_KEY)
    setCollapsePref(next)
  }

  function goSecurity(target: string) {
    void navigate({ to: '/security', hash: target })
  }

  const missing: {
    id: string
    icon: 'mail' | 'lock' | 'user'
    title: string
    desc: string
    priority?: boolean
  }[] = []
  if (!email) {
    missing.push({
      id: 'email',
      icon: 'mail',
      title: t('Bind email'),
      desc: t('Used to receive statements and security alerts.'),
      priority: true,
    })
  }
  if (!hasPassword) {
    missing.push({
      id: 'password',
      icon: 'lock',
      title: t('Set a backup password'),
      desc: t('Sign in even when a third-party login is unavailable.'),
    })
  }
  if (usernameCanChange) {
    missing.push({
      id: 'username',
      icon: 'user',
      title: t('Change the auto-generated username'),
      desc: t('Currently {{name}}. You can change it only once.', {
        name: username,
      }),
    })
  }

  return (
    <>
      <svg width='0' height='0' style={{ position: 'absolute' }} aria-hidden='true'>
        <defs>
          <filter id='stamp-grain' x='-10%' y='-10%' width='120%' height='120%'>
            <feTurbulence
              type='fractalNoise'
              baseFrequency='.08'
              numOctaves='3'
              seed='7'
              result='noise'
            />
            <feDisplacementMap
              in='SourceGraphic'
              in2='noise'
              scale='3.5'
              xChannelSelector='R'
              yChannelSelector='G'
              result='rough'
            />
            <feTurbulence
              type='fractalNoise'
              baseFrequency='.75'
              numOctaves='2'
              seed='3'
              result='grain'
            />
            <feColorMatrix
              in='grain'
              type='matrix'
              values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -3.2 0 0 0 2.55'
              result='mask'
            />
            <feComposite in='rough' in2='mask' operator='in' />
          </filter>
        </defs>
      </svg>
      <div className='page-head'>
        <div>
          <h1 className='page-title'>
            {hasUsedKey || hasKey || hasTopup
              ? t('Welcome back, {{name}}', {
                  name: accountDisplayName(user),
                })
              : t('Welcome, {{name}}', { name: accountDisplayName(user) })}
          </h1>
          <p className='page-sub'>
            {t('Track balance, capability usage trends, and API key status.')}
          </p>
        </div>
        <div className='head-actions'>
          <button
            className={`btn${onboardComplete ? ' lowkey' : ''}`}
            type='button'
            aria-expanded={!collapsed}
            aria-controls='onboard-steps'
            onClick={() => persistCollapsed(!collapsed)}
          >
            {collapsed ? t('Show getting started') : t('Hide getting started')}
          </button>
          <Link
            to='/keys'
            search={{ create: 1 }}
            className='btn btn-primary'
          >
            + {t('Create API key')}
          </Link>
        </div>
      </div>

      {!collapsed ? (
        <div
          className='onboard-card'
          style={{ ['--stamp-opacity' as string]: 0.4, ['--step-scale' as string]: 1.5 }}
        >
          <div className='onboard-top'>
            <div className='onboard-title'>
              {t('Quick start · 3 steps to your first request')}
            </div>
            <div className='right'>
              <span className='badge b-orange'>
                {t('{{done}}/3 completed', { done: completedSteps })}
              </span>
              <button
                type='button'
                className='icon-btn'
                aria-expanded={!collapsed}
                aria-controls='onboard-steps'
                aria-label={t('Hide getting started')}
                title={t('Hide getting started')}
                onClick={() => persistCollapsed(true)}
              >
                <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.9'>
                  <path d='m6 15 6-6 6 6' />
                </svg>
              </button>
            </div>
          </div>
          <div className='onboard-steps' id='onboard-steps'>
            <div className={`step-box${hasTopup ? ' done' : ' current'}`}>
              <div className='step-head'>
                <span className='step-num'>
                  STEP 01{hasTopup ? ` · ${t('Done')}` : ''}
                </span>
              </div>
              <div className='step-title'>{t('Prepare account credit')}</div>
              <p className='step-desc'>
                {t('Top up to call paid capabilities.')}
              </p>
              <Link to='/wallet' className='btn btn-sm align-start'>
                {t('View wallet balance')}
              </Link>
              {hasTopup ? <StampMark /> : null}
            </div>
            <div className={stepClass(hasKey, hasTopup)}>
              <div className='step-head'>
                <span className='step-num'>
                  STEP 02
                  {stepTwoSuffix(hasKey, hasTopup, t)}
                </span>
              </div>
              <div className='step-title'>{t('Create an API key')}</div>
              <p className='step-desc'>
                {t(
                  'Create a dedicated key for development or production, with its own spending limit and allowed capabilities.'
                )}
              </p>
              <Link to='/keys' className='btn btn-primary btn-sm align-start'>
                {t('Create key now')} →
              </Link>
              {hasKey ? <StampMark /> : null}
            </div>
            <div className={stepClass(hasUsedKey, hasKey)}>
              <div className='step-head'>
                <span className='step-num'>
                  STEP 03
                  {hasUsedKey ? ` · ${t('Done')}` : ''}
                  {!hasUsedKey && hasKey ? ` · ${t('Next')}` : ''}
                </span>
              </div>
              <div className='step-title'>{t('Send the first request')}</div>
              <p className='step-desc'>
                {t('REST, CLI, and Remote MCP are supported. Copy to test.')}
              </p>
              <div
                className='mini-code'
                style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 6,
                  }}
                >
                  <span>cURL · {t('Check the current key')}</span>
                  <span>{t('Free')}</span>
                </div>
                {snippet}
              </div>
              <div className='step-actions'>
                <button className='btn btn-sm' type='button' onClick={() => void copySnippet()}>
                  {t('Copy cURL')}
                </button>
                <Link to='/docs' className='btn btn-sm'>
                  {t('View API docs')}
                </Link>
              </div>
              {hasUsedKey ? <StampMark /> : null}
            </div>
          </div>
        </div>
      ) : null}

      {!accountDismissed && missing.length > 0 ? (
        <section className='card account-card'>
          <div className='card-head'>
            <div className='card-title'>{t('Complete your account')}</div>
            <button
              className='icon-btn'
              type='button'
              aria-label={t('Dismiss account reminder')}
              title={t('Close')}
              onClick={() => {
                localStorage.setItem(ACCOUNT_DISMISS_KEY, '1')
                setAccountDismissed(true)
              }}
            >
              <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.9'>
                <path d='m6 6 12 12M18 6 6 18' />
              </svg>
            </button>
          </div>
          <div className='complete-list'>
            {missing.map((item) => (
              <button
                key={item.id}
                type='button'
                className={`complete-item${item.priority ? ' priority' : ''}`}
                onClick={() => goSecurity(item.id)}
              >
                <span className='ico' aria-hidden='true'>
                  <CompleteIcon name={item.icon} />
                </span>
                <span className='grow' style={{ minWidth: 0 }}>
                  <strong>{item.title}</strong>
                  <span className='desc'>{item.desc}</span>
                </span>
                <span className='arrow'>→</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <div className='kpi-grid'>
        <div className='kpi-card'>
          <div className='kpi-label'>
            <span>{t('Available balance')}</span>
            <span className='kpi-right'>
              <span className='badge b-green'>USD</span>
              <span className='plus-tip' data-tip={t('Top up')}>
                <button
                  type='button'
                  className='plus-btn'
                  aria-label={t('Top up')}
                  onClick={() =>
                    void navigate({ to: '/wallet', search: { focus: 'topup' } })
                  }
                >
                  <span>
                    <svg
                      viewBox='0 0 24 24'
                      fill='none'
                      stroke='currentColor'
                      strokeWidth='2.8'
                      strokeLinecap='round'
                    >
                      <path d='M12 5v14M5 12h14' />
                    </svg>
                  </span>
                </button>
              </span>
            </span>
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
              <div className='card-title'>
                {chartMode === 'spend'
                  ? t('7-day capability spend trend')
                  : t('7-day capability call trend')}
              </div>
              <div className='card-sub'>
                {t('Daily totals across all capability usage')}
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
                <stop offset='0%' stopColor={lineColor} stopOpacity='0.34' />
                <stop offset='100%' stopColor={lineColor} stopOpacity='0' />
              </linearGradient>
            </defs>
            <path d={area} fill='url(#areaGrad)' />
            <path
              d={line}
              fill='none'
              stroke={lineColor}
              strokeWidth='2.6'
              strokeLinecap='round'
              strokeLinejoin='round'
            />
            {points.map((point) => (
              <circle
                className='chart-point'
                key={`${point.x}-${point.y}`}
                cx={point.x}
                cy={point.y}
                r='4.5'
                fill='#0B0D0F'
                stroke={lineColor}
                style={{ color: lineColor }}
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
                    <span
                      className={`badge ${log.type === 5 ? 'b-red' : 'b-green'}`}
                      style={{ fontSize: 10 }}
                    >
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
