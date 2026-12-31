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

import { NoctoBrandLockup } from '@/features/home/nocto/nocto-brand-lockup'

import './nocto/nocto-auth.css'
import { NoctoAuthScene } from './nocto/nocto-auth-scene'
import { NoctoLangPill } from './nocto/nocto-lang-pill'

type AuthLayoutProps = {
  children: React.ReactNode
  fitViewport?: boolean
}

export function AuthLayout(props: AuthLayoutProps) {
  const { t } = useTranslation()

  return (
    <div className={props.fitViewport ? 'nocto-auth auth-fit' : 'nocto-auth'}>
      <div className='bg-glow' />
      <header className='top-bar'>
        <Link to='/' className='brand-link'>
          <NoctoBrandLockup height={34} />
        </Link>
        <div className='top-right'>
          <NoctoLangPill />
        </div>
      </header>
      <main className='auth-shell'>
        <section className='visual-pane'>
          <NoctoAuthScene />
          <div className='art-caption'>
            <h1>
              {t('Built for developers')}{' '}
              <span>{t('Unified AI Capability Gateway')}</span>
            </h1>
            <p>REST · CLI · AGENT SKILL · REMOTE MCP</p>
          </div>
        </section>
        <section className='auth-card'>
          <Link
            to='/'
            className='auth-close'
            aria-label={t('Back to homepage')}
          >
            <svg
              width='14'
              height='14'
              viewBox='0 0 14 14'
              fill='none'
              aria-hidden='true'
            >
              <path
                d='M3.2 3.2 10.8 10.8M10.8 3.2 3.2 10.8'
                stroke='currentColor'
                strokeWidth='1.6'
                strokeLinecap='round'
              />
            </svg>
          </Link>
          {props.children}
        </section>
      </main>
    </div>
  )
}
