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
import { useTranslation } from 'react-i18next'

import { AuthScroll } from '@/features/auth/components/auth-scroll'
import { useStatus } from '@/hooks/use-status'
import { i18nToUrlLocale, localizePublicPath } from '@/lib/public-locale'

import { AuthLayout } from '../auth-layout'
import { ForgotPasswordForm } from './components/forgot-password-form'

export function ForgotPassword() {
  const { t, i18n } = useTranslation()
  const locale = i18nToUrlLocale(i18n.resolvedLanguage || i18n.language)
  const { status } = useStatus()
  const passwordLoginEnabled =
    status?.password_login_enabled ??
    status?.data?.password_login_enabled ??
    true
  const emailVerification =
    status?.email_verification ?? status?.data?.email_verification ?? false

  return (
    <AuthLayout fitViewport>
      <div className='card-header'>
        <h2 className='card-title'>{t('Forgot password?')}</h2>
        <p className='card-subtitle'>
          {emailVerification
            ? t(
                'Enter your registered email and we will send you a link to reset your password.'
              )
            : t('Self-service email reset is not enabled on this site yet.')}
        </p>
      </div>
      {passwordLoginEnabled && emailVerification ? (
        <ForgotPasswordForm />
      ) : (
        <AuthScroll className='auth-scroll-support'>
          <div className='support-box'>
            <div className='support-box-title'>
              <svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='#FF8A47' strokeWidth='2'>
                <circle cx='12' cy='12' r='10' />
                <path d='M12 16v-4' />
                <path d='M12 8h.01' />
              </svg>
              {t('Restore account access quickly')}
            </div>
            <p>
              {t(
                'If you previously bound GitHub, Google, or a Passkey, sign in with that method and reset your password in the console. If you only use a username and password, contact the platform administrator for a reset.'
              )}
            </p>
          </div>
          <div className='support-actions'>
            <Link to='/sign-in' className='btn-primary'>
              {t('Return and use quick sign-in')}
            </Link>
            <a className='btn-ghost' href={localizePublicPath('/contact', locale)}>
              <svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
                <path d='M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z' />
              </svg>
              {t('Contact technical support / administrator')}
            </a>
          </div>
</AuthScroll>
      )}
      <div className='card-footer'>
        {t('Remembered your password?')}
        <Link to='/sign-in'>{t('Back to sign in')}</Link>
      </div>
    </AuthLayout>
  )
}
