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

import { NoctoPublicLayout } from '@/features/home/nocto/nocto-public-layout'

export function NotFoundError() {
  const { t } = useTranslation()
  return (
    <NoctoPublicLayout>
      <div className='nocto-404'>
        <div>
          <p className='nocto-404-status'>
            <span className='nocto-404-status-dot' aria-hidden='true' />
            {t('HTTP 404 · NOT FOUND')}
          </p>
          <strong>404</strong>
          <h1>{t('Page not found')}</h1>
          <p>{t('This page does not exist or may have been moved.')}</p>
          <div className='nocto-404-actions'>
            <Link to='/' className='nocto-cap-primary'>
              {t('Back to Home')}
            </Link>
            <Link to='/docs' className='nocto-cap-secondary'>
              {t('Browse API docs')}
            </Link>
          </div>
          <div className='nocto-404-links'>
            <Link to='/capabilities' className='nocto-404-link-card'>
              <strong>{t('Capabilities')}</strong>
              <span>{t('Browse published capabilities')}</span>
            </Link>
            <Link to='/docs' className='nocto-404-link-card'>
              <strong>{t('API Docs')}</strong>
              <span>{t('Open the integration guides')}</span>
            </Link>
            <Link to='/pricing' className='nocto-404-link-card'>
              <strong>{t('Pricing')}</strong>
              <span>{t('Review public unit prices')}</span>
            </Link>
          </div>
        </div>
      </div>
    </NoctoPublicLayout>
  )
}
