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
import { useTranslation } from 'react-i18next'

import { AuthLayout } from '@/features/auth/auth-layout'

export function NotFoundError() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  return (
    <AuthLayout>
      <div className='card-header'>
        <h1
          className='text-[7rem] leading-tight font-bold'
          style={{ color: '#F8FAFC' }}
        >
          404
        </h1>
        <h2 className='card-title'>{t('Page not found')}</h2>
        <p className='card-subtitle'>{t('This page does not exist or may have been moved.')}</p>
        <div className='mt-6 flex flex-wrap justify-center gap-4'>
          <button
            type='button'
            onClick={() => navigate({ to: '/' })}
            style={{
              height: 40,
              padding: '0 16px',
              borderRadius: 10,
              border: '1px solid rgba(255,138,76,0.5)',
              background: 'linear-gradient(135deg, #FF7A2F 0%, #FF6B1A 100%)',
              color: '#FFFFFF',
              cursor: 'pointer',
            }}
          >
            {t('Back to Home')}
          </button>
          <button
            type='button'
            onClick={() => navigate({ to: '/docs' })}
            style={{
              height: 40,
              padding: '0 16px',
              borderRadius: 10,
              border: '1px solid rgba(255,255,255,0.14)',
              background: 'rgba(255,255,255,0.04)',
              color: '#F4F5F7',
              cursor: 'pointer',
            }}
          >
            {t('Browse API docs')}
          </button>
        </div>
      </div>
    </AuthLayout>
  )
}
