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
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { AuthScroll } from '@/features/auth/components/auth-scroll'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useCountdown } from '@/hooks/use-countdown'
import { api } from '@/lib/api'
import { copyToClipboard } from '@/lib/copy-to-clipboard'
import { handleServerError } from '@/lib/handle-server-error'
import { AuthOperationError } from '@/lib/secure-verification'
import { createServerError } from '@/lib/server-error-message'

import { AuthLayout } from '../auth-layout'

export type ResetPasswordSearchParams = {
  email?: string
  token?: string
}

type ResetPasswordConfirmProps = ResetPasswordSearchParams

export function ResetPasswordConfirm({
  email,
  token,
}: ResetPasswordConfirmProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [newPassword, setNewPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const {
    secondsLeft,
    isActive,
    start: startCountdown,
  } = useCountdown({ initialSeconds: 30 })

  const isValidResetLink = Boolean(email && token)

  async function handleSubmit() {
    if (!isValidResetLink || !email || !token) {
      toast.error(t('Invalid reset link, please request a new password reset'))
      return
    }

    startCountdown()
    setLoading(true)
    try {
      const res = await api.post('/api/user/reset', { email, token }, {
        skipBusinessError: true,
      } as Record<string, unknown>)

      if (res?.data?.success) {
        const password = res.data.data
        setNewPassword(password)
        const copySuccess = await copyToClipboard(password)
        if (copySuccess) {
          toast.success(
            t('Password reset and copied to clipboard: {{password}}', {
              password,
            })
          )
        } else {
          toast.success(t('Password reset: {{password}}', { password }))
        }
      } else {
        handleServerError(createServerError(res.data, t('Request failed')))
      }
    } catch (error) {
      handleServerError(AuthOperationError.from(error))
    } finally {
      setLoading(false)
    }
  }

  async function handleCopy() {
    if (!newPassword) return

    const copySuccess = await copyToClipboard(newPassword)
    if (copySuccess) {
      setCopied(true)
      toast.success(
        t('Password copied to clipboard: {{password}}', {
          password: newPassword,
        })
      )
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <AuthLayout fitViewport>
      <div className='card-header'>
        <h2 className='card-title'>{t('Reset password')}</h2>
        <p className='card-subtitle'>
          {newPassword
            ? t('auth.resetPasswordConfirm.success')
            : t('auth.resetPasswordConfirm.description')}
        </p>
      </div>

      <div className='form-stack auth-fit-form'>
        <AuthScroll>
        {!isValidResetLink && (
          <Alert variant='destructive'>
            <AlertDescription>
              {t('Invalid reset link, please request a new password reset.')}
            </AlertDescription>
          </Alert>
        )}

        <div className='field'>
          <label htmlFor='email'>{t('Email')}</label>
          <div className='input-wrap'>
            <input
              id='email'
              className='input'
              style={{ paddingLeft: 14 }}
              type='email'
              value={email || ''}
              disabled
              placeholder={t('Waiting for email...')}
            />
          </div>
        </div>

        {newPassword && (
          <div className='field'>
            <label htmlFor='password'>{t('New password')}</label>
            <div className='code-row'>
              <input
                id='password'
                className='input'
                value={newPassword}
                disabled
              />
              <button className='btn-code' type='button' onClick={handleCopy}>
                {copied ? t('Copied') : t('Copy')}
              </button>
            </div>
            <p className='card-subtitle'>{t('Password has been copied to clipboard')}</p>
          </div>
        )}

        </AuthScroll>
        <button
          className='btn-primary'
          type='button'
          onClick={
            newPassword
              ? () => navigate({ to: '/sign-in', replace: true })
              : handleSubmit
          }
          disabled={
            newPassword ? false : loading || isActive || !isValidResetLink
          }
        >
          {newPassword && t('auth.resetPasswordConfirm.backToLogin')}
          {!newPassword &&
            isActive &&
            t('auth.resetPasswordConfirm.retry', {
              seconds: secondsLeft,
            })}
          {!newPassword &&
            !isActive &&
            t('auth.resetPasswordConfirm.confirm')}
        </button>
      </div>
      <div className='card-footer'>
        {t('Remembered your password?')}
        <button
          type='button'
          className='field-link'
          onClick={() => navigate({ to: '/sign-in', replace: true })}
        >
          {t('Back to sign in')}
        </button>
      </div>
    </AuthLayout>
  )
}
