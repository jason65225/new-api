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
          <strong>404</strong>
          <p>{t('This page does not exist or may have been moved.')}</p>
          <div className='nocto-404-actions'>
            <Link to='/' className='nocto-cap-primary'>
              {t('Back to Home')}
            </Link>
            <Link to='/docs' className='nocto-cap-secondary'>
              {t('Browse API docs')}
            </Link>
          </div>
        </div>
      </div>
    </NoctoPublicLayout>
  )
}
