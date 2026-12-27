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
import { toast } from 'sonner'

import {
  createApiKey,
  deleteApiKey,
  fetchTokenKey,
  getApiKeys,
  searchApiKeys,
  updateApiKey,
  updateApiKeyStatus,
} from '@/features/keys/api'
import { API_KEY_STATUS } from '@/features/keys/constants'
import type { ApiKey, ApiKeyFormData } from '@/features/keys/types'
import { copyToClipboard } from '@/lib/copy-to-clipboard'
import {
  formatQuota,
  parseQuotaFromDollars,
  quotaUnitsToEditableAmount,
} from '@/lib/format'
import { handleServerError } from '@/lib/handle-server-error'

function emptyForm(): ApiKeyFormData {
  return {
    name: '',
    remain_quota: 0,
    expired_time: -1,
    unlimited_quota: true,
    model_limits_enabled: false,
    model_limits: '',
    allow_ips: '',
    allow_user_quota_query: false,
    group: '',
    auto_groups: [],
    cross_group_retry: false,
  }
}

export function NoctoKeysPage() {
  const { t } = useTranslation()
  const [keys, setKeys] = useState<ApiKey[]>([])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'enabled' | 'disabled'>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<ApiKey | null>(null)
  const [name, setName] = useState('')
  const [limit, setLimit] = useState('')
  const [scope, setScope] = useState('')

  async function load(keyword = query) {
    const response = keyword
      ? await searchApiKeys({ keyword, p: 1, size: 100 })
      : await getApiKeys({ p: 1, size: 100 })
    if (response.success && response.data) {
      setKeys(response.data.items || [])
    } else {
      handleServerError(response, t('Failed to load API keys'))
    }
  }

  useEffect(() => {
    void load('')
  }, [])

  const visible = useMemo(() => {
    return keys.filter((item) => {
      if (filter === 'enabled' && item.status !== API_KEY_STATUS.ENABLED) return false
      if (filter === 'disabled' && item.status === API_KEY_STATUS.ENABLED) return false
      return true
    })
  }, [filter, keys])

  function openCreate() {
    setEditing(null)
    setName('')
    setLimit('')
    setScope('')
    setModalOpen(true)
  }

  function openEdit(item: ApiKey) {
    setEditing(item)
    setName(item.name)
    setLimit(
      item.unlimited_quota
        ? ''
        : String(quotaUnitsToEditableAmount(item.remain_quota))
    )
    setScope(item.model_limits || '')
    setModalOpen(true)
  }

  async function saveKey() {
    const unlimited = !limit.trim()
    const payload: ApiKeyFormData = {
      ...emptyForm(),
      name: name.trim() || 'new-project-key',
      unlimited_quota: unlimited,
      remain_quota: unlimited ? 0 : parseQuotaFromDollars(Number(limit) || 0),
      model_limits_enabled: Boolean(scope.trim()),
      model_limits: scope.trim(),
    }
    const response = editing
      ? await updateApiKey({ ...payload, id: editing.id })
      : await createApiKey(payload)
    if (!response.success) {
      handleServerError(response, t('Failed to save API key'))
      return
    }
    toast.success(editing ? t('API key updated') : t('API key created'))
    setModalOpen(false)
    await load()
  }

  async function copyKey(item: ApiKey) {
    const response = await fetchTokenKey(item.id)
    const full = response.data?.key
    if (!response.success || !full) {
      handleServerError(response, t('Failed to copy API key'))
      return
    }
    const value = full.startsWith('sk-') ? full : `sk-${full}`
    const ok = await copyToClipboard(value)
    toast.success(ok ? t('Copied to clipboard') : t('Copy failed'))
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
    await load()
  }

  async function removeKey(item: ApiKey) {
    if (!window.confirm(t('Delete this API key?'))) return
    const response = await deleteApiKey(item.id)
    if (!response.success) {
      handleServerError(response, t('Failed to delete API key'))
      return
    }
    await load()
  }

  const enabledCount = keys.filter((item) => item.status === API_KEY_STATUS.ENABLED).length

  return (
    <>
      <div className='page-head'>
        <div>
          <h1 className='page-title'>{t('API key management')}</h1>
          <p className='page-sub'>
            {t('Create independent keys for projects or agents, with quota limits and capability allowlists.')}
          </p>
        </div>
        <button className='btn btn-primary' type='button' onClick={openCreate}>
          + {t('Create new key')}
        </button>
      </div>
      <div className='toolbar'>
        <input
          className='input'
          style={{ width: 260 }}
          placeholder={t('Search key name or prefix…')}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void load(query)
          }}
        />
        <div className='filter-pills'>
          <button className={`fpill${filter === 'all' ? ' active' : ''}`} type='button' onClick={() => setFilter('all')}>
            {t('All')} ({keys.length})
          </button>
          <button className={`fpill${filter === 'enabled' ? ' active' : ''}`} type='button' onClick={() => setFilter('enabled')}>
            {t('Enabled')} ({enabledCount})
          </button>
          <button className={`fpill${filter === 'disabled' ? ' active' : ''}`} type='button' onClick={() => setFilter('disabled')}>
            {t('Disabled')} ({keys.length - enabledCount})
          </button>
        </div>
      </div>
      <div className='table-wrap'>
        <table>
          <thead>
            <tr>
              <th>{t('Key name')}</th>
              <th>Token</th>
              <th>{t('Status')}</th>
              <th>{t('Used / quota limit')}</th>
              <th>{t('Capability scope')}</th>
              <th>{t('Last used')}</th>
              <th style={{ textAlign: 'right' }}>{t('Actions')}</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={7} className='empty'>
                  {t('No API keys yet')}
                </td>
              </tr>
            ) : (
              visible.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.name}</strong>
                  </td>
                  <td className='mono muted'>
                    {item.key}
                    <button className='btn btn-sm' style={{ marginLeft: 6 }} type='button' onClick={() => void copyKey(item)}>
                      {t('Copy')}
                    </button>
                  </td>
                  <td>
                    <span className={`badge ${item.status === API_KEY_STATUS.ENABLED ? 'b-green' : 'b-red'}`}>
                      <span className='badge-dot' />
                      {item.status === API_KEY_STATUS.ENABLED ? t('Enabled') : t('Disabled')}
                    </span>
                  </td>
                  <td className='mono'>
                    {formatQuota(item.used_quota)} /{' '}
                    <span className='muted'>
                      {item.unlimited_quota ? t('Unlimited') : formatQuota(item.remain_quota)}
                    </span>
                  </td>
                  <td>
                    <span className='badge b-slate'>
                      {item.model_limits_enabled ? item.model_limits || t('Limited') : t('All capabilities')}
                    </span>
                  </td>
                  <td className='muted'>
                    {item.accessed_time > 0
                      ? new Date(item.accessed_time * 1000).toISOString().slice(0, 16).replace('T', ' ')
                      : '—'}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button className='btn btn-sm' type='button' onClick={() => openEdit(item)}>
                      {t('Edit')}
                    </button>{' '}
                    <button className='btn btn-sm' type='button' onClick={() => void toggleKey(item)}>
                      {item.status === API_KEY_STATUS.ENABLED ? t('Disable') : t('Enable')}
                    </button>{' '}
                    <button className='btn btn-sm btn-danger' type='button' onClick={() => void removeKey(item)}>
                      {t('Delete')}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div
        className={`modal-backdrop${modalOpen ? ' open' : ''}`}
        onClick={(event) => {
          if (event.target === event.currentTarget) setModalOpen(false)
        }}
      >
        <div className='modal'>
          <div className='card-head' style={{ marginBottom: 14 }}>
            <div className='card-title'>
              {editing ? t('Edit API key') : t('Create new API key')}
            </div>
            <button className='btn btn-sm' type='button' onClick={() => setModalOpen(false)}>
              ✕
            </button>
          </div>
          <div className='field'>
            <label>{t('Key name')}</label>
            <input className='input' value={name} onChange={(event) => setName(event.target.value)} placeholder={t('e.g. prod-video-worker')} />
          </div>
          <div className='field'>
            <label>{t('Quota limit (USD, leave blank for unlimited)')}</label>
            <input className='input mono' value={limit} onChange={(event) => setLimit(event.target.value)} placeholder='20.00' />
          </div>
          <div className='field'>
            <label>{t('Allowed capability scope')}</label>
            <input className='input' value={scope} onChange={(event) => setScope(event.target.value)} placeholder={t('Leave blank for all capabilities')} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
            <button className='btn' type='button' onClick={() => setModalOpen(false)}>
              {t('Cancel')}
            </button>
            <button className='btn btn-primary' type='button' onClick={() => void saveKey()}>
              {editing ? t('Save') : t('Create key')}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
