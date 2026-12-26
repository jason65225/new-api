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

import { NoctoBrandLockup } from './nocto-brand-lockup'

type PublicFallbackProps = {
  title: string
  body: string
}

export function PublicFallback(props: PublicFallbackProps) {
  const { t } = useTranslation()
  return (
    <div
      className='nocto-public'
      style={{
        minHeight: '100vh',
        background: '#0B0D0F',
        color: '#FFFFFF',
        padding: '48px 24px',
      }}
    >
      <Link to='/' style={{ color: '#FFFFFF', textDecoration: 'none' }}>
        <NoctoBrandLockup />
      </Link>
      <h1 style={{ marginTop: 48 }}>{t(props.title)}</h1>
      <p style={{ color: '#9AA6B5', maxWidth: 560 }}>{t(props.body)}</p>
      <Link to='/' style={{ color: '#FFB27A' }}>
        {t('Back to Home')}
      </Link>
    </div>
  )
}
