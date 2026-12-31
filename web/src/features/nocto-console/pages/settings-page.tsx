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
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { updateStatementEmailEnabled } from '@/features/nocto-console/api/statements'
import { updateUserLanguage, updateUserProfile, updateUserSettings } from '@/features/profile/api'
import { useProfile } from '@/features/profile/hooks'
import {
  interfaceLanguageOptionsForRole,
  publicInterfaceLanguage,
} from '@/i18n/languages'
import { getCurrencyDisplay } from '@/lib/currency'
import { handleServerError } from '@/lib/handle-server-error'
import { persistPreferredLanguage } from '@/lib/public-locale'
import { syncAuthenticatedUser } from '@/lib/sync-auth-user'
import { useAuthStore } from '@/stores/auth-store'
import { useStatus } from '@/hooks/use-status'

function quotaPerUsd(): number {
  const unit = getCurrencyDisplay().config.quotaPerUnit
  return unit > 0 ? unit : 500000
}

function quotaToUsd(quota: number): string {
  return (quota / quotaPerUsd()).toFixed(2)
}

function usdToQuota(usd: number): number {
  return Math.round(usd * quotaPerUsd())
}

export function NoctoSettingsPage() {
  const { t, i18n } = useTranslation()
  const { profile, refreshProfile } = useProfile()
  const { status } = useStatus()
  const user = useAuthStore((s) => s.auth.user)
  const [displayName, setDisplayName] = useState('')
  const [language, setLanguage] = useState(
    publicInterfaceLanguage(i18n.language, user?.role)
  )
  const [statementEmail, setStatementEmail] = useState(true)
  const [lowBalance, setLowBalance] = useState(true)
  const [thresholdUsd, setThresholdUsd] = useState('5.00')
  const [savedKey, setSavedKey] = useState('')
  const options = interfaceLanguageOptionsForRole(user?.role)
  const defaultThreshold =
    Number(status?.quota_remind_threshold ?? status?.data?.quota_remind_threshold) ||
    2500000

  useEffect(() => {
    if (!profile) return
    const shown =
      profile.display_name === 'Root User' ? profile.username : profile.display_name
    setDisplayName(shown || profile.username || '')
    try {
      const setting =
        typeof profile.setting === 'string'
          ? JSON.parse(profile.setting)
          : profile.setting
      setStatementEmail(setting?.statement_email_enabled !== false)
      setLowBalance(setting?.quota_warning_enabled !== false)
      const threshold = Number(setting?.quota_warning_threshold) || defaultThreshold
      setThresholdUsd(quotaToUsd(threshold))
    } catch {
      setStatementEmail(true)
      setLowBalance(true)
      setThresholdUsd(quotaToUsd(defaultThreshold))
    }
  }, [profile, defaultThreshold])

  function flashSaved(key: string) {
    setSavedKey(key)
    window.setTimeout(() => {
      setSavedKey((current) => (current === key ? '' : current))
    }, 1800)
  }

  async function saveProfile() {
    const response = await updateUserProfile({
      display_name: displayName,
    })
    if (!response.success) {
      handleServerError(response, t('Failed to save profile'))
      return
    }
    toast.success(t('Profile saved'))
    await syncAuthenticatedUser({ display_name: displayName })
    await refreshProfile()
  }

  async function saveLanguage(code: string) {
    setLanguage(code)
    persistPreferredLanguage(code)
    await i18n.changeLanguage(code)
    const response = await updateUserLanguage(code)
    if (!response.success) {
      handleServerError(response, t('Failed to update language'))
    }
  }

  async function saveStatement(enabled: boolean) {
    setStatementEmail(enabled)
    const response = await updateStatementEmailEnabled(enabled)
    if (!response.success) {
      handleServerError(response, t('Failed to update settings'))
      return
    }
    flashSaved('statement')
  }

  async function saveLowBalance(enabled: boolean) {
    setLowBalance(enabled)
    const response = await updateUserSettings({ quota_warning_enabled: enabled })
    if (!response.success) {
      handleServerError(response, t('Failed to update settings'))
      return
    }
    flashSaved('lowbal')
  }

  async function saveThreshold() {
    const value = Number(thresholdUsd)
    if (!Number.isFinite(value) || value < 0) {
      toast.error(t('Enter a threshold of 0 or more'))
      return
    }
    const response = await updateUserSettings({
      quota_warning_threshold: usdToQuota(value),
    })
    if (!response.success) {
      handleServerError(response, t('Failed to update settings'))
      return
    }
    setThresholdUsd(value.toFixed(2))
    flashSaved('lowbal')
  }

  if (!profile) {
    return (
      <div className='card' aria-busy='true'>
        <div className='skeleton-line' />
        <div className='skeleton-line' />
        <div className='skeleton-line' />
      </div>
    )
  }

  const boundEmail = profile.email || ''

  return (
    <>
      <div className='page-head'>
        <h1 className='page-title'>{t('Settings')}</h1>
      </div>
      <div className='settings-grid'>
        <section className='card'>
          <div className='card-title' style={{ marginBottom: 16 }}>
            {t('Account details and preferences')}
          </div>
          <div className='field'>
            <label htmlFor='username'>{t('Username')}</label>
            <input
              id='username'
              className='input mono'
              value={profile.username || ''}
              disabled
              style={{ opacity: 0.65 }}
            />
          </div>
          <div className='field'>
            <label htmlFor='display'>{t('Display name')}</label>
            <input
              id='display'
              className='input'
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
            />
          </div>
          <div className='field'>
            <div className='field-top'>
              <label htmlFor='contact'>{t('Contact email')}</label>
              <Link to='/security' hash='email' className='link'>
                {t('Change on the Security page')} →
              </Link>
            </div>
            <input
              id='contact'
              className='input'
              readOnly
              value={boundEmail || t('Not bound yet')}
            />
          </div>
          <div className='field' style={{ marginBottom: 22 }}>
            <label htmlFor='language'>{t('Default interface language')}</label>
            <select
              id='language'
              className='select'
              value={language}
              onChange={(event) => void saveLanguage(event.target.value)}
            >
              {options.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <button
            className='btn btn-primary'
            type='button'
            disabled={!profile}
            onClick={() => void saveProfile()}
          >
            {t('Save changes')}
          </button>
        </section>
        <section className='card'>
          <div className='card-title' style={{ marginBottom: 16 }}>
            {t('Notifications')}
          </div>
          <div className='switch-row'>
            <div>
              <div className='switch-title'>
                <span id='statement-label'>{t('Monthly statement emails')}</span>
                <span className='saved' role='status'>
                  {savedKey === 'statement' ? `✓ ${t('Saved')}` : ''}
                </span>
              </div>
              <div className='switch-desc' id='statement-desc'>
                {boundEmail
                  ? t('On the 1st of each month, the statement is sent to {{email}}', {
                      email: boundEmail,
                    })
                  : t('Bind an email to receive the statement on the 1st of each month.')}
              </div>
            </div>
            <button
              type='button'
              className='switch'
              role='switch'
              aria-checked={statementEmail}
              aria-labelledby='statement-label'
              aria-describedby='statement-desc'
              onClick={() => void saveStatement(!statementEmail)}
            />
          </div>
          <div className='switch-group'>
            <div className='switch-row'>
              <div>
                <div className='switch-title'>
                  <span id='lowbal-label'>{t('Low balance reminder')}</span>
                  <span className='saved' role='status'>
                    {savedKey === 'lowbal' ? `✓ ${t('Saved')}` : ''}
                  </span>
                </div>
                <div className='switch-desc' id='lowbal-desc'>
                  {boundEmail
                    ? t(
                        'Email {{email}} when the wallet balance falls below the amount below.',
                        { email: boundEmail }
                      )
                    : t(
                        'After you bind an email, we will notify you when the balance falls below the amount below.'
                      )}
                </div>
              </div>
              <button
                type='button'
                className='switch'
                role='switch'
                aria-checked={lowBalance}
                aria-labelledby='lowbal-label'
                aria-describedby='lowbal-desc'
                onClick={() => void saveLowBalance(!lowBalance)}
              />
            </div>
            {lowBalance ? (
              <div className='lowbal-amt'>
                <label htmlFor='lowbal-amt'>{t('Reminder threshold')}</label>
                <div className='lowbal-input'>
                  <span>$</span>
                  <input
                    id='lowbal-amt'
                    className='input mono'
                    inputMode='decimal'
                    value={thresholdUsd}
                    aria-label={t('Reminder threshold (USD)')}
                    onChange={(event) => setThresholdUsd(event.target.value)}
                    onBlur={() => void saveThreshold()}
                  />
                </div>
                <span className='switch-desc'>
                  {t(
                    'Default $5.00. We remind you once when the balance falls below the threshold, and reset after a top-up brings it back above the threshold.'
                  )}
                </span>
              </div>
            ) : null}
          </div>
          <div className='switch-row'>
            <div>
              <div className='switch-title'>{t('Key anomaly alerts')}</div>
              <div className='switch-desc'>
                {t(
                  'A security email is sent when unusual API key use is detected. This cannot be turned off.'
                )}
              </div>
            </div>
            <span className='badge b-slate'>{t('Always on')}</span>
          </div>
        </section>
      </div>
    </>
  )
}
