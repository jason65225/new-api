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
import { useNavigate, useRouter } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

import { cn } from '@/lib/utils'

type GeneralErrorProps = React.HTMLAttributes<HTMLDivElement> & {
  minimal?: boolean
  error?: unknown
}

function getHttpStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined
  const response = (error as Record<string, unknown>).response
  if (typeof response !== 'object' || response === null) return undefined
  const status = (response as Record<string, unknown>).status
  return typeof status === 'number' ? status : undefined
}

export function GeneralError({
  className,
  minimal = false,
  error,
}: GeneralErrorProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { history } = useRouter()
  useEffect(() => {
    if (
      !(error instanceof Error) ||
      (error.name !== 'ChunkLoadError' &&
        !/^Loading (CSS )?chunk .+ failed\./.test(error.message))
    ) {
      return
    }

    // Recover only when the failed route is displayed, never on intent preload.
    // Keep the marker across reloads so a persistent failure shows this page.
    try {
      const key = `tanstack_router_reload:${error.message}`
      if (sessionStorage.getItem(key)) return
      sessionStorage.setItem(key, '1')
    } catch {
      // Without a persistent marker, reloading could loop indefinitely.
      return
    }
    window.location.reload()
  }, [error])

  const status = getHttpStatus(error)
  const isRateLimited = status === 429
  const title = isRateLimited
    ? t('Too many requests')
    : `${t('Oops! Something went wrong')} ${`:')`}`
  const description = isRateLimited
    ? t('Please wait a moment before trying again.')
    : t('Please try again later.')

  return (
    <div
      className={cn('h-svh w-full', className)}
      style={{
        background: '#0B0D0F',
        color: '#F4F5F7',
        colorScheme: 'dark',
      }}
    >
      <div className='m-auto flex h-full w-full flex-col items-center justify-center gap-2 px-6 text-center'>
        {!minimal && status !== undefined && (
          <h1
            className='text-[7rem] leading-tight font-bold'
            style={{ color: '#F8FAFC' }}
          >
            {status}
          </h1>
        )}
        <span className='font-medium' style={{ color: '#F4F5F7' }}>
          {title}
        </span>
        <p className='text-center' style={{ color: '#9CA3AF' }}>
          {t('We apologize for the inconvenience.')} <br /> {description}
        </p>
        {!minimal && (
          <div className='mt-6 flex flex-wrap justify-center gap-4'>
            <button
              type='button'
              onClick={() => history.go(-1)}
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
              {t('Go Back')}
            </button>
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
          </div>
        )}
      </div>
    </div>
  )
}
