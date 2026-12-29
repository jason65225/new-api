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
import { updateUserLanguage, updateUserProfile } from '@/features/profile/api'
import { useProfile } from '@/features/profile/hooks'
import { useTwoFA } from '@/features/security/hooks/use-two-fa'
import {
  interfaceLanguageOptionsForRole,
  publicInterfaceLanguage,
} from '@/i18n/languages'
import { handleServerError } from '@/lib/handle-server-error'
import { useAuthStore } from '@/stores/auth-store'
import { useStatus } from '@/hooks/use-status'

export function NoctoSettingsPage() {
  const { t, i18n } = useTranslation()
  const { profile, refreshProfile } = useProfile()
  const { status } = useStatus()
  const user = useAuthStore((s) => s.auth.user)
  const twoFA = useTwoFA()
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [language, setLanguage] = useState(
    publicInterfaceLanguage(i18n.language, user?.role)
  )
  const [currentPassword, setCurrentPassword] = useState('')
  const [nextPassword, setNextPassword] = useState('')
  const [statementEmail, setStatementEmail] = useState(true)
  const options = interfaceLanguageOptionsForRole(user?.role)
  const emailVerification =
    status?.email_verification ?? status?.data?.email_verification ?? false
  const passkeyEnabled = Boolean(status?.passkey_login ?? status?.data?.passkey_login)

  useEffect(() => {
    if (!profile) return
    const shown = profile.display_name === 'Root User' ? profile.username : profile.display_name
    setDisplayName(shown || profile.username || '')
    setEmail(profile.email || '')
    try {
      const setting = typeof profile.setting === 'string' ? JSON.parse(profile.setting) : profile.setting
      if (setting && setting.statement_email_enabled === false) setStatementEmail(false)
    } catch {
      setStatementEmail(true)
    }
  }, [profile])

  async function saveProfile() {
    const response = await updateUserProfile({
      display_name: displayName,
    })
    if (!response.success) {
      handleServerError(response, t('Failed to save profile'))
      return
    }
    toast.success(t('Profile saved'))
    await refreshProfile()
  }

  async function saveLanguage(code: string) {
    setLanguage(code)
    await i18n.changeLanguage(code)
    const response = await updateUserLanguage(code)
    if (!response.success) {
      handleServerError(response, t('Failed to update language'))
    }
  }

  async function savePassword() {
    const response = await updateUserProfile({
      original_password: currentPassword,
      password: nextPassword,
    })
    if (!response.success) {
      handleServerError(response, t('Failed to update password'))
      return
    }
    toast.success(t('Password updated'))
    setCurrentPassword('')
    setNextPassword('')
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

  return (
    <>
      <div className='page-head'>
        <div>
          <h1 className='page-title'>{t('Settings')}</h1>
          <p className='page-sub'>
            {t('Manage profile, password, quick sign-in methods, and interface language.')}
          </p>
        </div>
      </div>
      <div className='settings-grid'>
        <div className='card'>
          <div className='card-title' style={{ marginBottom: 14 }}>
            {t('Account details and preferences')}
          </div>
          <div className='field'>
            <label>{t('Username')}</label>
            <input className='input mono' value={profile?.username || ''} disabled style={{ opacity: 0.65 }} />
          </div>
          <div className='field'>
            <label>{t('Display name')}</label>
            <input className='input' value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
          </div>
          <div className='field'>
            <label>
              {emailVerification
                ? t('Contact email')
                : t('Contact email (optional when SMTP is disabled)')}
            </label>
            <input
              className='input'
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder='name@company.com'
            />
          </div>
          <div className='field'>
            <label>{t('Default interface language')}</label>
            <select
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
          <div className='field'>
            <label>
              <input
                type='checkbox'
                checked={statementEmail}
                onChange={(event) => {
                  const enabled = event.target.checked
                  setStatementEmail(enabled)
                  void updateStatementEmailEnabled(enabled).then((response) => {
                    if (!response.success) handleServerError(response, t('Failed to update settings'))
                  })
                }}
              />{' '}
              {t('Email me when a monthly statement is ready')}
            </label>
          </div>
          <button className='btn btn-primary' type='button' disabled={!profile} onClick={() => void saveProfile()}>
            {t('Save changes')}
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className='card'>
            <div className='card-title' style={{ marginBottom: 14 }}>
              {t('Quick sign-in and passkeys')}
            </div>
            <div className='oauth-row'>
              <div>
                <div style={{ fontWeight: 600 }}>GitHub</div>
                <div className='card-sub'>
                  {profile?.github_id ? t('GitHub sign-in is connected') : t('GitHub sign-in is not connected')}
                </div>
              </div>
              <span className={`badge ${profile?.github_id ? 'b-green' : 'b-slate'}`}>
                {profile?.github_id ? t('Bound') : t('Unbound')}
              </span>
            </div>
            <div className='oauth-row'>
              <div>
                <div style={{ fontWeight: 600 }}>{t('Two-Factor Authentication')}</div>
                <div className='card-sub'>
                  {twoFA.status.enabled ? t('Enabled') : t('Disabled')}
                </div>
              </div>
              <Link to='/security' className='btn btn-sm'>
                {t('Manage')}
              </Link>
            </div>
            {passkeyEnabled ? (
              <div className='oauth-row' style={{ marginBottom: 0 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{t('Passkey sign-in')}</div>
                  <div className='card-sub'>
                    {t('Register a passkey to sign in with this device')}
                  </div>
                </div>
                <Link to='/security' className='btn btn-sm'>
                  {t('Add Passkey')}
                </Link>
              </div>
            ) : null}
          </div>
          <div className='card'>
            <div className='card-title' style={{ marginBottom: 14 }}>
              {t('Change password')}
            </div>
            <div className='field'>
              <label>{t('Current password')}</label>
              <input
                className='input'
                type='password'
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                placeholder={t('Enter current password')}
              />
            </div>
            <div className='field'>
              <label>{t('New password')}</label>
              <input
                className='input'
                type='password'
                value={nextPassword}
                onChange={(event) => setNextPassword(event.target.value)}
                placeholder={t('At least 8 characters')}
              />
            </div>
            <button className='btn' type='button' onClick={() => void savePassword()}>
              {t('Update password')}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
