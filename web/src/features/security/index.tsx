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
import { Link, useLocation } from '@tanstack/react-router'
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty'
import { changeUsername } from '@/features/profile/api'
import { useProfile } from '@/features/profile/hooks/use-profile'
import { useStatus } from '@/hooks/use-status'
import { handleServerError } from '@/lib/handle-server-error'
import { syncAuthenticatedUser } from '@/lib/sync-auth-user'

import { AccessTokensCard } from './components/access-tokens-card'
import { AccountBindings } from './components/account-bindings'
import { ChangePasswordDialog } from './components/dialogs/change-password-dialog'
import { DeleteAccountDialog } from './components/dialogs/delete-account-dialog'
import { LoginSessionsCard } from './components/login-sessions-card'
import { PasskeyCard } from './components/passkey-card'
import { TwoFACard } from './components/two-fa-card'

function usernameHint(
  profile: { username_changed?: boolean; username_can_change?: boolean },
  t: (key: string) => string
) {
  if (profile.username_changed) {
    return t('Username already changed and cannot be changed again.')
  }
  if (profile.username_can_change) {
    return t('An auto-generated username can be changed only once.')
  }
  return t('This username was chosen at signup.')
}

function SecIcon(props: { name: 'lock' | 'user' | 'globe' | 'trash' }) {
  if (props.name === 'lock') {
    return (
      <span className='ico' aria-hidden='true'>
        <svg viewBox='0 0 24 24'>
          <rect x='5' y='10' width='14' height='11' rx='2' />
          <path d='M8 10V7a4 4 0 0 1 8 0v3' />
        </svg>
      </span>
    )
  }
  if (props.name === 'user') {
    return (
      <span className='ico' aria-hidden='true'>
        <svg viewBox='0 0 24 24'>
          <circle cx='12' cy='8' r='4' />
          <path d='M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2' />
        </svg>
      </span>
    )
  }
  if (props.name === 'trash') {
    return (
      <span className='ico' aria-hidden='true'>
        <svg viewBox='0 0 24 24'>
          <path d='M3 6h18M9 6V3h6v3m-9 0 1 15h10l1-15M10 10v7m4-7v7' />
        </svg>
      </span>
    )
  }
  return (
    <span className='ico' aria-hidden='true'>
      <svg viewBox='0 0 24 24'>
        <circle cx='12' cy='12' r='9' />
        <path d='M3 12h18M12 3c3 3 4 6 4 9s-1 6-4 9c-3-3-4-6-4-9s1-6 4-9' />
      </svg>
    </span>
  )
}

function flashRow(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  el.classList.add('flash-target')
  window.setTimeout(() => el.classList.remove('flash-target'), 1800)
}

export function Security() {
  const { t } = useTranslation()
  const location = useLocation()
  const { profile, loading, refreshProfile, fetchProfile } = useProfile()
  async function refreshAccount() {
    await syncAuthenticatedUser()
    await refreshProfile()
  }
  const { status } = useStatus()
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [renameOpen, setRenameOpen] = useState(false)
  const [nextUsername, setNextUsername] = useState('')
  const [renameSaving, setRenameSaving] = useState(false)
  const tokensEnabled = Boolean(
    status?.nocto_user_access_tokens_enabled ??
      status?.data?.nocto_user_access_tokens_enabled
  )

  useEffect(() => {
    const hash = location.hash.replace('#', '')
    if (!hash || loading || !profile) return
    flashRow(`sec-${hash}`)
  }, [location.hash, loading, profile])

  function usernameDraftError(current: string, draft: string): string | null {
    const next = draft.trim()
    if (!next) return t('Enter a new username.')
    if (next === current) return t('Enter a username that is different from the current one.')
    if ([...next].length > 20) return t('Username must be 20 characters or fewer.')
    return null
  }

  async function saveUsername() {
    if (!profile || renameSaving) return
    const error = usernameDraftError(profile.username, nextUsername)
    if (error) return
    setRenameSaving(true)
    try {
      const response = await changeUsername(nextUsername.trim())
      if (!response.success) {
        handleServerError(response, t('Failed to update username'))
        return
      }
      toast.success(t('Username updated'))
      setRenameOpen(false)
      setNextUsername('')
      await syncAuthenticatedUser({ username: nextUsername.trim() })
      await refreshProfile()
    } finally {
      setRenameSaving(false)
    }
  }

  let content: ReactNode
  if (loading) {
    content = (
      <div role='status' aria-label={t('Loading...')} className='space-y-4'>
        <div className='skeleton-line' />
        <div className='skeleton-line' />
        <div className='skeleton-line' />
      </div>
    )
  } else if (!profile) {
    content = (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>{t('Failed to load profile')}</EmptyTitle>
          <EmptyDescription>
            {t('Refresh the list and try again.')}
          </EmptyDescription>
        </EmptyHeader>
        <Button
          type='button'
          variant='outline'
          onClick={() => void fetchProfile()}
        >
          {t('Retry')}
        </Button>
      </Empty>
    )
  } else {
    const passwordSet = profile.has_password !== false
    content = (
      <div className='sec-grid'>
        <div className='sec-col'>
          <section className='sec-section' aria-labelledby='security-authentication'>
            <h2 id='security-authentication'>{t('Login & Authentication')}</h2>
            <div className='card sec-card'>
              <div className='sec-row' id='sec-password'>
                <SecIcon name='lock' />
                <div className='grow'>
                  <div className='rtitle'>
                    {passwordSet ? t('Change Password') : t('Set Password')}
                  </div>
                  <div className='rdesc'>
                    {passwordSet
                      ? t('Use your current password to set a new one.')
                      : t(
                          'Verify your identity to add a backup password for third-party sign-in.'
                        )}
                  </div>
                </div>
                <button
                  className='btn btn-sm'
                  type='button'
                  onClick={() => setPasswordOpen(true)}
                >
                  {passwordSet ? t('Change') : t('Set now')}
                </button>
              </div>
              <div className='sec-row' id='sec-username'>
                <SecIcon name='user' />
                <div className='grow'>
                  <div className='rtitle'>
                    {t('Username')}{' '}
                    <span className='mono' style={{ fontWeight: 400, marginLeft: 6 }}>
                      {profile.username}
                    </span>
                  </div>
                  <div className='rdesc'>{usernameHint(profile, t)}</div>
                </div>
                    {profile.username_can_change ? (
                  <button
                    className='btn btn-sm'
                    type='button'
                    onClick={() => {
                      setNextUsername('')
                      setRenameSaving(false)
                      setRenameOpen(true)
                    }}
                  >
                    {t('Change')}
                  </button>
                ) : null}
              </div>
              <div className='sec-divlabel'>{t('Linked sign-in methods')}</div>
              <AccountBindings profile={profile} onUpdate={refreshAccount} />
            </div>
          </section>
          <section className='sec-section' aria-labelledby='security-sessions'>
            <h2 id='security-sessions'>{t('Sessions')}</h2>
            <LoginSessionsCard />
            {tokensEnabled ? <AccessTokensCard /> : null}
          </section>
          <section className='sec-section' aria-labelledby='security-account'>
            <h2 id='security-account'>{t('Account Actions')}</h2>
            <div className='card sec-card' style={{ borderColor: 'rgba(239,68,68,.25)' }}>
              <div className='sec-row'>
                <SecIcon name='trash' />
                <div className='grow'>
                  <div className='rtitle'>{t('Delete Account')}</div>
                  <div className='rdesc'>
                    {t('Permanently delete your account and all data')}
                  </div>
                </div>
                <button
                  className='btn btn-sm btn-danger sec-action sec-action-danger'
                  type='button'
                  onClick={() => setDeleteOpen(true)}
                >
                  {t('Delete')}
                </button>
              </div>
            </div>
          </section>
        </div>
        <aside className='sec-col' aria-labelledby='security-verification'>
          <section className='sec-section'>
            <h2 id='security-verification'>{t('Security verification')}</h2>
            <PasskeyCard loading={loading} />
            <TwoFACard loading={loading} />
          </section>
          <section className='sec-section' aria-labelledby='security-privacy'>
            <h2 id='security-privacy'>{t('Privacy')}</h2>
            <div className='card sec-card'>
              <div className='sec-row'>
                <SecIcon name='globe' />
                <div className='grow sec-sub'>
                  {t('For account security, the system records the source IP of calls.')}{' '}
                  <Link to='/privacy' className='link'>
                    {t('Privacy Policy')}
                  </Link>
                </div>
              </div>
            </div>
          </section>
        </aside>
        <ChangePasswordDialog
          open={passwordOpen}
          onOpenChange={setPasswordOpen}
          username={profile.username}
          hasPassword={profile.has_password}
          onSuccess={refreshAccount}
        />
        <DeleteAccountDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          username={profile.username}
        />
        {renameOpen ? (
          <div className='modal-backdrop open'>
            <form
              className='modal kd'
              onSubmit={(event) => {
                event.preventDefault()
                void saveUsername()
              }}
            >
              <div className='kd-head'>
                <h2>{t('Change username')}</h2>
                <button
                  className='kd-close'
                  type='button'
                  onClick={() => setRenameOpen(false)}
                  aria-label={t('Close')}
                >
                  ×
                </button>
              </div>
              <div className='kd-body'>
                <p
                  className='hint'
                  style={{ margin: '0 0 16px', color: '#FF6B1A' }}
                >
                  {t('After saving, the username cannot be changed again.')}
                </p>
                <div className='field'>
                  <label htmlFor='new-username'>{t('New username')}</label>
                  <input
                    id='new-username'
                    className='input'
                    value={nextUsername}
                    placeholder={profile.username}
                    maxLength={20}
                    onChange={(event) => setNextUsername(event.target.value)}
                  />
                  {nextUsername.trim() &&
                  usernameDraftError(profile.username, nextUsername) ? (
                    <p className='hint' style={{ marginTop: 8 }}>
                      {usernameDraftError(profile.username, nextUsername)}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className='kd-foot'>
                <button className='btn' type='button' onClick={() => setRenameOpen(false)}>
                  {t('Cancel')}
                </button>
                <button
                  className='btn btn-primary'
                  type='submit'
                  disabled={
                    renameSaving ||
                    Boolean(usernameDraftError(profile.username, nextUsername))
                  }
                >
                  {t('Save')}
                </button>
              </div>
            </form>
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <>
      <div className='page-head'>
        <h1 className='page-title'>{t('Security & Access')}</h1>
      </div>
      {content}
    </>
  )
}
