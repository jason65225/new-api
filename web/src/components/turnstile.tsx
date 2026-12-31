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
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { cn } from '@/lib/utils'

import './turnstile.css'

declare global {
  interface Window {
    turnstile?: {
      render: (element: HTMLElement, options: Record<string, unknown>) => string
      remove: (widgetId: string) => void
    }
  }
}

interface TurnstileProps {
  siteKey: string
  onVerify: (token: string) => void
  onExpire?: () => void
  onError?: () => void
  onRetry?: () => void
  className?: string
}

function turnstileLanguage(value?: string): string {
  const lang = (value || 'en').toLowerCase().replaceAll('_', '-')
  if (lang === 'zh-tw' || lang === 'zhtw' || lang.startsWith('zh-hant')) {
    return 'zh-tw'
  }
  if (lang === 'zh' || lang === 'zhcn' || lang.startsWith('zh-')) {
    return 'zh-cn'
  }
  const base = lang.split('-')[0]
  if (['en', 'ja', 'ru', 'fr', 'es', 'vi'].includes(base)) return base
  return 'en'
}

export function Turnstile({
  siteKey,
  onVerify,
  onExpire,
  onError,
  onRetry,
  className,
}: TurnstileProps) {
  const { t, i18n } = useTranslation()
  const language = turnstileLanguage(
    i18n?.resolvedLanguage || i18n?.language || 'en'
  )
  const ref = useRef<HTMLDivElement | null>(null)
  const [interactive, setInteractive] = useState(false)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const callbacks = useRef({ onVerify, onExpire, onError, onRetry })
  const previousLanguage = useRef(language)

  useEffect(() => {
    callbacks.current = { onVerify, onExpire, onError, onRetry }
  }, [onVerify, onExpire, onError, onRetry])

  useEffect(() => {
    if (previousLanguage.current !== language) {
      previousLanguage.current = language
      const cb = callbacks.current
      if (cb.onRetry) cb.onRetry()
      else cb.onExpire?.()
    }
  }, [language])

  useEffect(() => {
    if (!siteKey) return
    let disposed = false
    let widgetId: string | undefined
    let script: HTMLScriptElement | null = null

    const fail = () => {
      if (disposed) return true
      setInteractive(false)
      setFailed(true)
      callbacks.current.onError?.()
      return true
    }

    const render = () => {
      if (disposed || !ref.current || !window.turnstile || widgetId) return
      try {
        widgetId = window.turnstile.render(ref.current, {
          sitekey: siteKey,
          appearance: 'interaction-only',
          theme: 'dark',
          size: 'flexible',
          language,
          callback: (token: string) => {
            if (disposed) return
            setFailed(false)
            setInteractive(false)
            callbacks.current.onVerify(token)
          },
          'before-interactive-callback': () => {
            if (!disposed) setInteractive(true)
          },
          'after-interactive-callback': () => {
            if (!disposed) setInteractive(false)
          },
          'error-callback': fail,
          'timeout-callback': fail,
          'expired-callback': () => {
            if (!disposed) callbacks.current.onExpire?.()
          },
        })
      } catch {
        fail()
      }
    }

    const onScriptError = () => {
      if (script) script.dataset.turnstileFailed = 'true'
      fail()
    }

    if (window.turnstile) {
      render()
    } else {
      // A previous page may have started loading the script before navigation.
      script = document.querySelector<HTMLScriptElement>('#cf-turnstile')
      if (script?.dataset.turnstileFailed === 'true') {
        script.remove()
        script = null
      }
      if (!script) {
        script = document.createElement('script')
        script.id = 'cf-turnstile'
        script.src =
          'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
        script.async = true
        script.defer = true
        document.head.appendChild(script)
      }
      script.addEventListener('load', render, { once: true })
      script.addEventListener('error', onScriptError, { once: true })
    }
    return () => {
      disposed = true
      script?.removeEventListener('load', render)
      script?.removeEventListener('error', onScriptError)
      if (widgetId) window.turnstile?.remove(widgetId)
    }
  }, [siteKey, language, attempt])

  if (!siteKey) {
    return (
      <Alert variant='destructive'>
        <AlertDescription>
          {t('Turnstile is enabled but site key is empty.')}
        </AlertDescription>
      </Alert>
    )
  }

  const retry = () => {
    callbacks.current.onRetry?.()
    setFailed(false)
    setInteractive(false)
    setAttempt((value) => value + 1)
  }

  return (
    <div
      className={cn('nocto-turnstile', className)}
      data-collapsed={!interactive && !failed ? 'true' : 'false'}
    >
      <div ref={ref} className='nocto-turnstile-widget' hidden={failed} />
      {failed ? (
        <div className='nocto-turnstile-error' role='alert'>
          <span>{t('Verification failed. Please try again.')}</span>
          <button type='button' onClick={retry}>
            {t('Retry')}
          </button>
        </div>
      ) : null}
    </div>
  )
}
