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
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { getPublicCapabilities } from '@/features/capabilities/api'
import type { PublicCapability } from '@/features/capabilities/types'
import {
  createApiKey,
  deleteApiKey,
  getApiKeys,
  getTokenSourceIps,
  searchApiKeys,
  updateApiKey,
  updateApiKeyStatus,
} from '@/features/keys/api'
import {
  SourceIpTable,
  type TokenSourceIp,
} from '@/features/keys/components/source-ip-table'
import { API_KEY_STATUS } from '@/features/keys/constants'
import type { ApiKey, ApiKeyFormData } from '@/features/keys/types'
import { getGroups } from '@/features/users/api'
import { getUserGroups } from '@/lib/api'
import { copyToClipboard } from '@/lib/copy-to-clipboard'
import { getCurrencyDisplay } from '@/lib/currency'
import { parseQuotaFromDollars } from '@/lib/format'
import { handleServerError } from '@/lib/handle-server-error'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

type ExpiryMode = 'never' | '30' | '90' | 'custom'

type KeyForm = {
  name: string
  limit: string
  unlimited: boolean
  scope: string[]
  expiry: ExpiryMode
  date: string
  group: string
  allowIps: string
}

function quotaUsd(quota: number): number {
  const unit = getCurrencyDisplay().config.quotaPerUnit
  return quota / (unit > 0 ? unit : 500000)
}

function money2(quota: number): string {
  return `$${quotaUsd(quota).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function utcDate(daysFromNow: number): string {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + daysFromNow)
  return date.toISOString().slice(0, 10)
}

function endOfUtcDay(date: string): number {
  return Math.floor(Date.parse(`${date}T23:59:00Z`) / 1000)
}

function splitAllowIps(raw: string): string[] {
  return raw
    .split(/[\s,]+/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function isStrictIPv4(entry: string): boolean {
  const parts = entry.split('.')
  if (parts.length !== 4) return false
  return parts.every(
    (part) => /^(0|[1-9]\d{0,2})$/.test(part) && Number(part) <= 255
  )
}

function isStrictIPv6(entry: string): boolean {
  if (!entry.includes(':') || entry.includes('.')) {
    const mapped = entry.match(/^(.*:)(\d{1,3}(?:\.\d{1,3}){3})$/)
    if (!mapped || !isStrictIPv4(mapped[2])) return false
    entry = `${mapped[1]}0:0`
  }
  if ((entry.match(/::/g) || []).length > 1) return false
  const halves = entry.split('::')
  const head = halves[0] ? halves[0].split(':') : []
  const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : []
  if (halves.length === 1 && head.length !== 8) return false
  if (halves.length === 2 && head.length + tail.length >= 8) return false
  return [...head, ...tail].every((part) => /^[0-9a-fA-F]{1,4}$/.test(part))
}

function isValidAllowIp(entry: string): boolean {
  const slash = entry.indexOf('/')
  if (slash === -1) return isStrictIPv4(entry) || isStrictIPv6(entry)
  const address = entry.slice(0, slash)
  const prefix = entry.slice(slash + 1)
  if (!/^(0|[1-9]\d{0,2})$/.test(prefix)) return false
  const bits = Number(prefix)
  if (isStrictIPv4(address)) return bits <= 32
  if (isStrictIPv6(address)) return bits <= 128
  return false
}

function emptyForm(): KeyForm {
  return {
    name: '',
    limit: '20.00',
    unlimited: false,
    scope: [],
    expiry: 'never',
    date: '',
    group: '',
    allowIps: '',
  }
}

function formFromKey(item: ApiKey): KeyForm {
  const total = item.used_quota + item.remain_quota
  let expiry: ExpiryMode = 'never'
  let date = ''
  if (item.expired_time > 0) {
    expiry = 'custom'
    date = new Date(item.expired_time * 1000).toISOString().slice(0, 10)
  }
  return {
    name: item.name,
    limit: item.unlimited_quota ? '20.00' : quotaUsd(total).toFixed(2),
    unlimited: item.unlimited_quota,
    scope: item.model_limits_enabled
      ? (item.model_limits || '')
          .split(',')
          .map((id) => id.trim())
          .filter(Boolean)
      : [],
    expiry,
    date,
    group: item.group || '',
    allowIps: item.allow_ips || '',
  }
}

function expiryUnix(form: KeyForm): number {
  if (form.expiry === 'never') return -1
  if (form.expiry === '30') return endOfUtcDay(utcDate(30))
  if (form.expiry === '90') return endOfUtcDay(utcDate(90))
  if (!form.date) return -1
  return endOfUtcDay(form.date)
}

export function NoctoKeysPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const search = useSearch({ from: '/_authenticated/keys/' })
  const openedCreate = useRef(false)
  const role = useAuthStore((state) => state.auth.user?.role ?? 0)
  const isAdmin = role >= ROLE.ADMIN
  const [groups, setGroups] = useState<string[]>([])
  const [keys, setKeys] = useState<ApiKey[]>([])
  const [loading, setLoading] = useState(true)
  const [capabilities, setCapabilities] = useState<PublicCapability[]>([])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'enabled' | 'disabled'>('all')
  const [mode, setMode] = useState<
    'none' | 'create' | 'edit' | 'success' | 'delete'
  >('none')
  const [editing, setEditing] = useState<ApiKey | null>(null)
  const [deleting, setDeleting] = useState<ApiKey | null>(null)
  const [form, setForm] = useState<KeyForm>(emptyForm)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [capQuery, setCapQuery] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [createdKey, setCreatedKey] = useState('')
  const [copied, setCopied] = useState(false)
  const [menuId, setMenuId] = useState<number | null>(null)
  const [savedLimit, setSavedLimit] = useState('20.00')
  const [sourceIps, setSourceIps] = useState<TokenSourceIp[]>([])
  const [sourceIpError, setSourceIpError] = useState(false)
  const [sourceIpLoading, setSourceIpLoading] = useState(false)
  const sourceIpRequestId = useRef(0)

  async function load(keyword = query) {
    const response = keyword
      ? await searchApiKeys({ keyword, p: 1, size: 100 })
      : await getApiKeys({ p: 1, size: 100 })
    if (response.success && response.data) {
      setKeys(response.data.items || [])
    } else {
      handleServerError(response, t('Failed to load API keys'))
    }
    setLoading(false)
  }

  useEffect(() => {
    void load('')
    void getPublicCapabilities(i18n.language).then((response) => {
      if (response.success) setCapabilities(response.data || [])
    })
  }, [i18n.language])

  useEffect(() => {
    if (search.create !== 1 && search.create !== '1') return
    if (openedCreate.current) return
    openedCreate.current = true
    openCreate()
    const { create: _create, ...rest } = search
    void navigate({
      to: '/keys',
      search: rest,
      replace: true,
    })
  }, [navigate, search])

  useEffect(() => {
    if (!isAdmin) return
    void getGroups().then((response) => {
      if (response.success && Array.isArray(response.data)) {
        const next = [...response.data]
        if (!next.includes('auto')) next.push('auto')
        setGroups(next)
        return
      }
      void getUserGroups().then((fallback) => {
        if (fallback.success && fallback.data) {
          const next = Object.keys(fallback.data)
          if (!next.includes('auto')) next.push('auto')
          setGroups(next)
        }
      })
    })
  }, [isAdmin])

  const visible = useMemo(() => {
    return keys.filter((item) => {
      if (filter === 'enabled' && item.status !== API_KEY_STATUS.ENABLED)
        return false
      if (filter === 'disabled' && item.status === API_KEY_STATUS.ENABLED)
        return false
      return true
    })
  }, [filter, keys])

  const capMatches = useMemo(() => {
    const q = capQuery.trim().toLowerCase()
    return capabilities.filter((item) => {
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        item.public_id.toLowerCase().includes(q)
      )
    })
  }, [capabilities, capQuery])

  function openCreate() {
    setEditing(null)
    setForm(emptyForm())
    setSavedLimit('20.00')
    setErrors({})
    setPickerOpen(false)
    setCapQuery('')
    setMode('create')
  }

  function openEdit(item: ApiKey) {
    setEditing(item)
    const next = formFromKey(item)
    setForm(next)
    setSavedLimit(next.limit)
    setErrors({})
    setPickerOpen(false)
    setCapQuery('')
    setMenuId(null)
    setSourceIps([])
    setSourceIpError(false)
    setMode('edit')
    void loadSourceIps(item.id)
  }

  async function loadSourceIps(tokenId: number) {
    const requestId = sourceIpRequestId.current + 1
    sourceIpRequestId.current = requestId
    setSourceIpLoading(true)
    setSourceIpError(false)
    try {
      const response = await getTokenSourceIps(tokenId)
      if (sourceIpRequestId.current !== requestId) return
      if (!response.success) {
        setSourceIpError(true)
        setSourceIps([])
        return
      }
      setSourceIps(response.data || [])
    } catch {
      if (sourceIpRequestId.current !== requestId) return
      setSourceIpError(true)
      setSourceIps([])
    } finally {
      if (sourceIpRequestId.current === requestId) setSourceIpLoading(false)
    }
  }

  function validate(): boolean {
    const next: Record<string, string> = {}
    if (!form.name.trim()) next.name = t('Enter a key name.')
    if (!form.unlimited) {
      const amount = Number(form.limit)
      if (!form.limit.trim() || !Number.isFinite(amount) || amount <= 0) {
        next.limit = t('Enter an amount greater than 0, or choose Unlimited.')
      }
    }
    if (form.expiry === 'custom') {
      const today = new Date().toISOString().slice(0, 10)
      if (!form.date || form.date < today)
        next.date = t('Choose today or a future date.')
    }
    const invalidIp = splitAllowIps(form.allowIps).find(
      (entry) => !isValidAllowIp(entry)
    )
    if (invalidIp)
      next.allowIps = t('Invalid IP or CIDR: {{entry}}', { entry: invalidIp })
    setErrors(next)
    if (next.allowIps) {
      const advanced = document.getElementById('key-advanced-settings')
      if (advanced instanceof HTMLDetailsElement) advanced.open = true
    }
    return Object.keys(next).length === 0
  }

  async function saveKey() {
    if (!validate()) return
    const totalQuota = form.unlimited
      ? 0
      : parseQuotaFromDollars(Number(form.limit))
    const used = editing?.used_quota || 0
    const payload: ApiKeyFormData = {
      name: form.name.trim(),
      remain_quota: form.unlimited ? 0 : Math.max(0, totalQuota - used),
      expired_time: expiryUnix(form),
      unlimited_quota: form.unlimited,
      model_limits_enabled: form.scope.length > 0,
      model_limits: form.scope.join(','),
      allow_ips: splitAllowIps(form.allowIps).join('\n'),
      allow_user_quota_query: false,
      auto_groups: [],
      cross_group_retry: false,
    }
    if (isAdmin) payload.group = form.group
    const response = editing
      ? await updateApiKey({ ...payload, id: editing.id })
      : await createApiKey(payload)
    if (!response.success) {
      handleServerError(response, t('Failed to save API key'))
      return
    }
    await load()
    if (editing) {
      toast.success(t('Changes saved'))
      setMode('none')
      return
    }
    const full = response.data?.key || ''
    setCreatedKey(full.startsWith('sk-') || !full ? full : `sk-${full}`)
    setCopied(false)
    setMode('success')
  }

  async function copyCreated() {
    const ok = await copyToClipboard(createdKey)
    setCopied(ok)
    if (!ok)
      toast.error(
        t('Could not copy automatically. Select the key and copy it manually.')
      )
  }

  async function toggleKey(item: ApiKey) {
    const next =
      item.status === API_KEY_STATUS.ENABLED
        ? API_KEY_STATUS.DISABLED
        : API_KEY_STATUS.ENABLED
    const response = await updateApiKeyStatus(item.id, next)
    if (!response.success) {
      handleServerError(response, t('Failed to update API key'))
      return
    }
    setMenuId(null)
    await load()
  }

  async function confirmDelete() {
    if (!deleting) return
    const response = await deleteApiKey(deleting.id)
    if (!response.success) {
      handleServerError(response, t('Failed to delete API key'))
      return
    }
    setMode('none')
    setDeleting(null)
    await load()
  }

  const enabledCount = keys.filter(
    (item) => item.status === API_KEY_STATUS.ENABLED
  ).length
  const usedUsd = editing ? quotaUsd(editing.used_quota) : 0
  const limitBelowUsed =
    mode === 'edit' &&
    !form.unlimited &&
    Number(form.limit) <= usedUsd &&
    form.limit !== ''

  function scopeLabel(item: ApiKey): string {
    if (!item.model_limits_enabled || !item.model_limits)
      return t('All capabilities (including ones added later)')
    const count = item.model_limits.split(',').filter(Boolean).length
    return t('{{count}} capabilities', { count })
  }

  function lastUsed(item: ApiKey): string {
    if (
      !item.accessed_time ||
      item.accessed_time <= item.created_time ||
      item.used_quota === 0
    ) {
      return t('Never used')
    }
    return `${new Date(item.accessed_time * 1000).toISOString().slice(0, 16).replace('T', ' ')} UTC`
  }

  function limitText(item: ApiKey): string {
    if (item.unlimited_quota) return t('Unlimited')
    return money2(item.used_quota + item.remain_quota)
  }

  return (
    <div className='keys-page'>
      <div className='page-head'>
        <div>
          <h1 className='page-title'>{t('API key management')}</h1>
          <p className='page-sub'>
            {t(
              'Create separate keys for projects or agents, and restrict spending and available capabilities.'
            )}
          </p>
        </div>
        <button className='btn btn-primary' type='button' onClick={openCreate}>
          + {t('Create API key')}
        </button>
      </div>
      <div className='toolbar keys-toolbar'>
        <input
          className='input key-search'
          placeholder={t('Search by key name or prefix…')}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void load(query)
          }}
        />
        <div className='filter-pills'>
          <button
            className={`fpill${filter === 'all' ? ' active' : ''}`}
            type='button'
            onClick={() => setFilter('all')}
          >
            {t('All')} ({keys.length})
          </button>
          <button
            className={`fpill${filter === 'enabled' ? ' active' : ''}`}
            type='button'
            onClick={() => setFilter('enabled')}
          >
            {t('Active')} ({enabledCount})
          </button>
          <button
            className={`fpill${filter === 'disabled' ? ' active' : ''}`}
            type='button'
            onClick={() => setFilter('disabled')}
          >
            {t('Disabled')} ({keys.length - enabledCount})
          </button>
        </div>
      </div>
      {loading ? (
        <div className='card' aria-busy='true'>
          <div className='skeleton-line' />
          <div className='skeleton-line' />
          <div className='skeleton-line' />
        </div>
      ) : visible.length === 0 ? (
        <div className='card empty'>
          {keys.length === 0 ? t('No API keys yet') : t('No matching keys.')}
        </div>
      ) : (
        <>
          <div className='table-wrap desktop-table'>
            <table>
              <thead>
                <tr>
                  <th>{t('Key name')}</th>
                  <th>{t('API keys')}</th>
                  <th>{t('Status')}</th>
                  <th>{t('Used / spending limit')}</th>
                  <th>{t('Available capabilities')}</th>
                  <th>{t('Last used')}</th>
                  <th className='desktop-actions'>{t('Actions')}</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => (
                  <tr key={item.id}>
                    <td
                      className={
                        item.status === API_KEY_STATUS.ENABLED ? '' : 'muted'
                      }
                    >
                      <button
                        className='key-name-link'
                        type='button'
                        onClick={() => openEdit(item)}
                      >
                        <strong>{item.name}</strong>
                      </button>
                    </td>
                    <td className='mono muted'>{item.key}</td>
                    <td>
                      <span
                        className={`badge ${item.status === API_KEY_STATUS.ENABLED ? 'b-green' : 'b-red'}`}
                      >
                        <span className='badge-dot' />
                        {item.status === API_KEY_STATUS.ENABLED
                          ? t('Active')
                          : t('Disabled')}
                      </span>
                    </td>
                    <td className='mono'>
                      {money2(item.used_quota)} /{' '}
                      <span className='muted'>{limitText(item)}</span>
                    </td>
                    <td>
                      <span
                        className={`badge ${item.model_limits_enabled ? 'b-orange' : 'b-slate'}`}
                      >
                        {scopeLabel(item)}
                      </span>
                    </td>
                    <td className='muted'>{lastUsed(item)}</td>
                    <td className='desktop-actions'>
                      <button
                        className={`btn btn-sm${item.status === API_KEY_STATUS.ENABLED ? ' btn-danger' : ''}`}
                        type='button'
                        onClick={() => void toggleKey(item)}
                      >
                        {item.status === API_KEY_STATUS.ENABLED
                          ? t('Disable')
                          : t('Enable')}
                      </button>{' '}
                      <button
                        className='btn btn-sm btn-danger'
                        type='button'
                        onClick={() => {
                          setDeleting(item)
                          setMode('delete')
                        }}
                      >
                        {t('Delete')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className='mobile-keys'>
            {visible.map((item) => {
              const total = item.used_quota + item.remain_quota
              const pct =
                item.unlimited_quota || total <= 0
                  ? 0
                  : Math.min(100, (item.used_quota / total) * 100)
              return (
                <article
                  key={item.id}
                  className={`key-card${item.status === API_KEY_STATUS.ENABLED ? '' : ' is-disabled'}`}
                >
                  <div className='kc-head'>
                    <div className='kc-title'>
                      <h2>{item.name}</h2>
                      <span
                        className={`badge ${item.status === API_KEY_STATUS.ENABLED ? 'b-green' : 'b-red'}`}
                      >
                        <span className='badge-dot' />
                        {item.status === API_KEY_STATUS.ENABLED
                          ? t('Active')
                          : t('Disabled')}
                      </span>
                    </div>
                    <div className='kc-menu-wrap'>
                      <button
                        className='kc-more'
                        type='button'
                        aria-label={`${t('More actions')}: ${item.name}`}
                        aria-expanded={menuId === item.id}
                        onClick={() =>
                          setMenuId(menuId === item.id ? null : item.id)
                        }
                      >
                        •••
                      </button>
                      {menuId === item.id ? (
                        <div className='kc-menu' role='menu'>
                          <button
                            type='button'
                            role='menuitem'
                            onClick={() => openEdit(item)}
                          >
                            {t('Edit')}
                          </button>
                          <button
                            type='button'
                            role='menuitem'
                            className={
                              item.status === API_KEY_STATUS.ENABLED
                                ? 'danger'
                                : undefined
                            }
                            onClick={() => void toggleKey(item)}
                          >
                            {item.status === API_KEY_STATUS.ENABLED
                              ? t('Disable')
                              : t('Enable')}
                          </button>
                          <button
                            type='button'
                            role='menuitem'
                            className='danger'
                            onClick={() => {
                              setDeleting(item)
                              setMenuId(null)
                              setMode('delete')
                            }}
                          >
                            {t('Delete')}
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div className='kc-secret'>
                    <code>{item.key}</code>
                  </div>
                  <div className='kc-usage'>
                    <div className='kc-line'>
                      <span>{t('Used / spending limit')}</span>
                      <span className='mono kc-amount'>
                        {money2(item.used_quota)} / {limitText(item)}
                      </span>
                    </div>
                    {item.unlimited_quota ? null : (
                      <div
                        className={`kc-progress${pct >= 80 ? ' high' : ''}`}
                        role='progressbar'
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(pct)}
                      >
                        <i style={{ width: `${pct}%` }} />
                      </div>
                    )}
                  </div>
                  <dl className='kc-meta'>
                    <div>
                      <dt>{t('Available capabilities')}</dt>
                      <dd>{scopeLabel(item)}</dd>
                    </div>
                    <div>
                      <dt>{t('Last used')}</dt>
                      <dd>{lastUsed(item)}</dd>
                    </div>
                  </dl>
                </article>
              )
            })}
          </div>
        </>
      )}

      <div
        className={`modal-backdrop${mode !== 'none' ? ' open' : ''}`}
        onClick={(event) => {
          if (event.target === event.currentTarget && mode !== 'success')
            setMode('none')
        }}
      >
        {mode === 'create' || mode === 'edit' ? (
          <form
            className='modal kd'
            onSubmit={(event) => {
              event.preventDefault()
              void saveKey()
            }}
          >
            <div className='kd-head'>
              <h2>
                {mode === 'edit' ? t('Edit API key') : t('Create API key')}
              </h2>
              <button
                className='kd-close'
                type='button'
                aria-label={t('Close')}
                onClick={() => setMode('none')}
              >
                ×
              </button>
            </div>
            <div className='kd-body'>
              {mode === 'edit' && editing ? (
                <div className='edit-info'>
                  <div>
                    <span>{t('Current key')}</span>
                    <code>{editing.key}</code>
                  </div>
                  <div>
                    <span>{t('Used')}</span>
                    <strong className='mono'>
                      {money2(editing.used_quota)}
                    </strong>
                  </div>
                </div>
              ) : null}
              {mode === 'edit' && editing ? (
                <div className='field'>
                  <div className='flabel'>{t('Recent source IPs')}</div>
                  {sourceIpLoading ? (
                    <p className='hint'>{t('Loading...')}</p>
                  ) : sourceIpError ? (
                    <div className='hint'>
                      {t('Failed to load source IPs')}
                      <button
                        className='btn'
                        type='button'
                        onClick={() => {
                          if (editing) void loadSourceIps(editing.id)
                        }}
                      >
                        {t('Retry')}
                      </button>
                    </div>
                  ) : (
                    <SourceIpTable rows={sourceIps} />
                  )}
                </div>
              ) : null}
              <div className='field'>
                <label htmlFor='fName'>
                  {t('Name')} <span className='required'>*</span>
                </label>
                <input
                  id='fName'
                  className='input'
                  maxLength={50}
                  value={form.name}
                  placeholder={t('For example: prod-video-worker')}
                  onChange={(event) =>
                    setForm({ ...form, name: event.target.value })
                  }
                />
                {errors.name ? (
                  <div className='field-error'>{errors.name}</div>
                ) : null}
              </div>
              <fieldset className='field'>
                <legend>
                  {t('Spending limit')} <span className='optional'>(USD)</span>
                </legend>
                <div className='limit-row'>
                  <div className='segment limit-seg'>
                    <button
                      type='button'
                      className={form.unlimited ? '' : 'active'}
                      onClick={() =>
                        setForm({
                          ...form,
                          unlimited: false,
                          limit: form.limit || savedLimit,
                        })
                      }
                    >
                      {t('Set a limit')}
                    </button>
                    <button
                      type='button'
                      className={form.unlimited ? 'active' : ''}
                      onClick={() => {
                        setSavedLimit(form.limit || savedLimit)
                        setForm({ ...form, unlimited: true })
                      }}
                    >
                      {t('Unlimited')}
                    </button>
                  </div>
                  <div className={`amount${form.unlimited ? ' disabled' : ''}`}>
                    <span>$</span>
                    <input
                      type='number'
                      min='0.01'
                      step='0.01'
                      disabled={form.unlimited}
                      value={form.unlimited ? '' : form.limit}
                      placeholder={form.unlimited ? t('Unlimited') : ''}
                      onChange={(event) =>
                        setForm({ ...form, limit: event.target.value })
                      }
                    />
                  </div>
                </div>
                {errors.limit ? (
                  <div className='field-error'>{errors.limit}</div>
                ) : null}
                <div
                  className={`hint${form.unlimited || limitBelowUsed ? ' warning-text' : ''}`}
                >
                  {form.unlimited
                    ? t(
                        'This key has no spending limit and can use your entire available balance. If it leaks, your whole balance could be spent.'
                      )
                    : limitBelowUsed
                      ? t(
                          'The new limit is at or below the amount already used. After saving, this key cannot make calls until you raise the limit.'
                        )
                      : mode === 'edit'
                        ? t(
                            'Calls stop when the limit is reached. Changing the limit does not reset the amount already used.'
                          )
                        : t(
                            'By default, this key can spend up to $20.00. Calls stop when the limit is reached. Your account balance still applies.'
                          )}
                </div>
              </fieldset>
              <fieldset className='field'>
                <legend>{t('Allowed capabilities')}</legend>
                <div className='picker'>
                  <div className='picker-control'>
                    <div
                      className='picker-main'
                      onClick={() => setPickerOpen(true)}
                    >
                      {form.scope.length > 0 ? (
                        <div className='chips'>
                          {form.scope.map((id) => {
                            const cap = capabilities.find(
                              (item) => item.public_id === id
                            )
                            return (
                              <span className='cap-chip' key={id}>
                                <span className='cap-chip-text'>
                                  <span>{cap?.name || id}</span>
                                  <code>{id}</code>
                                </span>
                                <button
                                  type='button'
                                  aria-label={`${t('Remove')} ${cap?.name || id}`}
                                  onClick={(event) => {
                                    event.stopPropagation()
                                    setForm({
                                      ...form,
                                      scope: form.scope.filter(
                                        (item) => item !== id
                                      ),
                                    })
                                  }}
                                >
                                  ×
                                </button>
                              </span>
                            )
                          })}
                        </div>
                      ) : (
                        <button
                          type='button'
                          className='scope-value'
                          aria-expanded={pickerOpen}
                          aria-haspopup='listbox'
                          onClick={() => setPickerOpen(true)}
                        >
                          {t('All capabilities (including ones added later)')}
                        </button>
                      )}
                      <button
                        className='picker-toggle'
                        type='button'
                        aria-expanded={pickerOpen}
                        aria-label={t('Select capabilities')}
                        onClick={(event) => {
                          event.stopPropagation()
                          setPickerOpen(!pickerOpen)
                        }}
                      >
                        {pickerOpen ? '▴' : '▾'}
                      </button>
                    </div>
                  </div>
                  {pickerOpen ? (
                    <div className='picker-panel'>
                      <div className='picker-search-inner'>
                        <input
                          id='capSearch'
                          className='input'
                          value={capQuery}
                          aria-label={t('Search by capability name or ID')}
                          placeholder={t('Search by capability name or ID')}
                          onChange={(event) => setCapQuery(event.target.value)}
                        />
                      </div>
                      <div
                        className='picker-options'
                        role='listbox'
                        aria-multiselectable='true'
                      >
                        {capMatches.length === 0 ? (
                          <div className='picker-empty'>
                            {t(
                              'No matching capabilities. Try another name or ID.'
                            )}
                          </div>
                        ) : (
                          capMatches.map((item) => {
                            const selected = form.scope.includes(item.public_id)
                            return (
                              <button
                                key={item.public_id}
                                type='button'
                                className={`cap-option${selected ? ' selected' : ''}`}
                                onClick={() => {
                                  const scope = selected
                                    ? form.scope.filter(
                                        (id) => id !== item.public_id
                                      )
                                    : [...form.scope, item.public_id]
                                  setForm({ ...form, scope })
                                }}
                              >
                                <span className='check'>
                                  {selected ? '✓' : ''}
                                </span>
                                <span className='cap-option-text'>
                                  <span>{item.name}</span>
                                  <code>{item.public_id}</code>
                                </span>
                              </button>
                            )
                          })
                        )}
                      </div>
                      <div className='picker-bottom'>
                        <button
                          className='text-btn'
                          type='button'
                          disabled={form.scope.length === 0}
                          onClick={() => setForm({ ...form, scope: [] })}
                        >
                          {t('Clear all')}
                        </button>
                        <button
                          className='text-btn accent'
                          type='button'
                          onClick={() => setPickerOpen(false)}
                        >
                          {t('Done')}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
                <div className='hint'>
                  {t(
                    'If nothing is selected, the key can call every capability. After you select items, it can call only those.'
                  )}
                </div>
              </fieldset>
              <fieldset className='field'>
                <legend>
                  {t('Expiration')}{' '}
                  <span className='optional'>{t('optional')}</span>
                </legend>
                <div className='segment expiry-seg'>
                  {(
                    [
                      ['never', t('Never')],
                      ['30', t('30 days')],
                      ['90', t('90 days')],
                      ['custom', t('Custom date')],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type='button'
                      className={form.expiry === value ? 'active' : ''}
                      onClick={() => setForm({ ...form, expiry: value })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {form.expiry === 'custom' ? (
                  <div className='custom-date'>
                    <input
                      className='input mono'
                      type='date'
                      lang='en-CA'
                      min={new Date().toISOString().slice(0, 10)}
                      value={form.date}
                      onChange={(event) =>
                        setForm({ ...form, date: event.target.value })
                      }
                    />
                    <span>23:59 UTC</span>
                  </div>
                ) : null}
                {errors.date ? (
                  <div className='field-error'>{errors.date}</div>
                ) : null}
                <div className='hint'>
                  {form.expiry === 'never'
                    ? t(
                        'The key will not expire automatically. You can disable or delete it at any time.'
                      )
                    : form.expiry === 'custom' && !form.date
                      ? t(
                          'Choose an expiration date. The key expires at 23:59 (UTC) on that day.'
                        )
                      : t('Expires on {{date}} (UTC).', {
                          date: `${form.expiry === 'custom' ? form.date : utcDate(form.expiry === '30' ? 30 : 90)} 23:59`,
                        })}
                </div>
              </fieldset>
              <details className='field last' id='key-advanced-settings'>
                <summary>{t('Advanced settings')}</summary>
                {isAdmin ? (
                  <div className='field'>
                    <label>{t('Group')}</label>
                    <select
                      className='input'
                      value={form.group}
                      onChange={(event) =>
                        setForm({ ...form, group: event.target.value })
                      }
                    >
                      <option value=''>{t('Default group')}</option>
                      {groups.map((group) => (
                        <option key={group} value={group}>
                          {group}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
                <div className='field last'>
                  <label>{t('IP allowlist')}</label>
                  <textarea
                    className='input mono'
                    rows={2}
                    value={form.allowIps}
                    placeholder={'203.0.113.10\n10.0.0.0/24'}
                    onChange={(event) =>
                      setForm({ ...form, allowIps: event.target.value })
                    }
                  />
                  {splitAllowIps(form.allowIps).length > 0 ? (
                    <div className='chips' style={{ paddingLeft: 0 }}>
                      {splitAllowIps(form.allowIps).map((entry) => {
                        const valid = isValidAllowIp(entry)
                        return (
                          <span
                            key={entry}
                            className='cap-chip'
                            style={
                              valid
                                ? undefined
                                : {
                                    background: 'rgba(239,68,68,0.14)',
                                    borderColor: 'rgba(239,68,68,0.45)',
                                    color: '#FECACA',
                                  }
                            }
                          >
                            <span className='cap-chip-text'>{entry}</span>
                            <button
                              type='button'
                              aria-label={`${t('Remove')} ${entry}`}
                              onClick={() =>
                                setForm({
                                  ...form,
                                  allowIps: splitAllowIps(form.allowIps)
                                    .filter((item) => item !== entry)
                                    .join('\n'),
                                })
                              }
                            >
                              ×
                            </button>
                          </span>
                        )
                      })}
                    </div>
                  ) : null}
                  <div className='hint'>
                    {t(
                      'One entry per line. A single IP or CIDR is supported, for example 203.0.113.10 or 10.0.0.0/24. Leave empty for no restriction.'
                    )}
                  </div>
                  {errors.allowIps ? (
                    <div className='field-error'>{errors.allowIps}</div>
                  ) : null}
                </div>
              </details>
            </div>
            <div className='kd-foot'>
              <button
                className='btn'
                type='button'
                onClick={() => setMode('none')}
              >
                {t('Cancel')}
              </button>
              <button className='btn btn-primary' type='submit'>
                {mode === 'edit' ? t('Save changes') : t('Create key')}
              </button>
            </div>
          </form>
        ) : null}
        {mode === 'success' ? (
          <div className='modal kd'>
            <div className='kd-head'>
              <h2>{t('API key created')}</h2>
              <button
                className='kd-close'
                type='button'
                aria-label={t('Close')}
                onClick={() => setMode('none')}
              >
                ×
              </button>
            </div>
            <div className='kd-body'>
              <div className='success-icon' aria-hidden='true'>
                ✓
              </div>
              <div className='once'>
                <strong>
                  <span aria-hidden='true'>!</span>
                  {t('This key is shown only once')}
                </strong>
                <p>
                  {t(
                    'Copy this key now and store it securely. After you close this window, the list will show only the masked key.'
                  )}
                </p>
              </div>
              <div className='field'>
                <span className='flabel'>{t('API keys')}</span>
                <div className='full-key'>
                  <code id='fullKey'>{createdKey}</code>
                  <button
                    className={`btn btn-primary${copied ? ' is-copied' : ''}`}
                    type='button'
                    onClick={() => void copyCreated()}
                  >
                    {copied ? t('Copied') : t('Copy key')}
                  </button>
                </div>
              </div>
              <dl className='success-summary'>
                <div>
                  <dt>{t('Name')}</dt>
                  <dd>{form.name}</dd>
                </div>
                <div>
                  <dt>{t('Spending limit')}</dt>
                  <dd className='mono'>
                    {form.unlimited
                      ? t('Unlimited')
                      : `$${Number(form.limit).toFixed(2)}`}
                  </dd>
                </div>
                <div>
                  <dt>{t('Allowed capabilities')}</dt>
                  <dd>
                    {form.scope.length
                      ? t('{{count}} capabilities', {
                          count: form.scope.length,
                        })
                      : t('All capabilities (including ones added later)')}
                  </dd>
                </div>
                <div>
                  <dt>{t('Expiration')}</dt>
                  <dd>
                    {form.expiry === 'never'
                      ? t('Never')
                      : `${form.expiry === 'custom' ? form.date : utcDate(form.expiry === '30' ? 30 : 90)} UTC`}
                  </dd>
                </div>
              </dl>
            </div>
            <div className='kd-foot'>
              <button
                className='btn btn-primary'
                type='button'
                onClick={() => setMode('none')}
              >
                {t('Done')}
              </button>
            </div>
          </div>
        ) : null}
        {mode === 'delete' && deleting ? (
          <div className='modal kd confirm'>
            <div className='kd-head'>
              <h2>{t('Delete this key?')}</h2>
              <button
                className='kd-close'
                type='button'
                aria-label={t('Close')}
                onClick={() => setMode('none')}
              >
                ×
              </button>
            </div>
            <div className='kd-body'>
              <p className='delete-desc'>
                {t(
                  'After deleting “{{name}}”, all calls using this key will fail immediately. This cannot be undone.',
                  { name: deleting.name }
                )}
              </p>
              <div className='kc-secret'>
                <code>{deleting.key}</code>
              </div>
            </div>
            <div className='kd-foot'>
              <button
                className='btn'
                type='button'
                onClick={() => setMode('none')}
              >
                {t('Cancel')}
              </button>
              <button
                className='btn btn-danger confirm-delete'
                type='button'
                onClick={() => void confirmDelete()}
              >
                {t('Delete key')}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}
