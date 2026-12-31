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
import { KeyRound, Loader2, ShieldCheck } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'

import { Dialog } from '@/components/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AuthOperationError } from '@/lib/secure-verification'

import type { PasskeyDomains } from '../../passkey/assertion'
import { PasskeyDomainSelector } from '../../passkey/components/passkey-domain-selector'
import { sendEmailStepUpCode } from '../api'
import type {
  SecureVerificationState,
  VerificationInput,
  VerificationMethod,
  VerificationOperation,
} from '../types'

interface SecureVerificationDialogProps {
  state: SecureVerificationState
  passkeyDomains?: PasskeyDomains | null
  onVerify: (input?: VerificationInput) => void | Promise<void>
  onCancel: () => void
  onRetry: () => void
  onInputChange: (input: VerificationInput) => void
}

function renderMethodSwitcher(args: {
  twoFactorAndPasskey: boolean
  availableMethods: { method: VerificationMethod }[]
  current: VerificationMethod
  verifying: boolean
  selectMethod: (method: string) => void
  t: (key: string) => string
}) {
  if (args.twoFactorAndPasskey) {
    return (
      <div className='seg-tabs' role='tablist'>
        {args.availableMethods.map((option) => (
          <button
            key={option.method}
            type='button'
            role='tab'
            className={`seg-btn${args.current === option.method ? ' active' : ''}`}
            aria-selected={args.current === option.method}
            disabled={args.verifying}
            onClick={() => args.selectMethod(option.method)}
          >
            {args.t(methodLabels[option.method])}
          </button>
        ))}
      </div>
    )
  }
  return (
    <TabsList className='flex h-auto flex-wrap'>
      {args.availableMethods.map((option) => (
        <TabsTrigger
          key={option.method}
          value={option.method}
          disabled={args.verifying}
        >
          {args.t(methodLabels[option.method])}
        </TabsTrigger>
      ))}
    </TabsList>
  )
}

function verificationDescription(
  method: string | undefined,
  acceptsBackupCode: boolean,
  login: boolean,
  t: (key: string) => string
) {
  if (method === '2fa') {
    if (acceptsBackupCode) {
      return t(
        'Enter the 6-digit code from your authenticator app, or an unused backup code.'
      )
    }
    return t('Enter the 6-digit code from your authenticator app')
  }
  if (method === 'email') {
    return t('Enter the verification code sent to your bound email.')
  }
  if (login) return t('Verify your identity to finish signing in.')
  return t('Confirm your identity before accessing this sensitive action.')
}

const methodLabels: Record<VerificationMethod, string> = {
  '2fa': 'Authenticator',
  passkey: 'Passkey',
  password: 'Password',
  email: 'Email',
  oauth: 'Linked account',
  session: 'Login session',
}

function emailSendLabel(
  waitSeconds: number,
  emailSent: boolean,
  t: (key: string, options?: { seconds: number }) => string
): string {
  if (waitSeconds > 0) return t('Resend in {{seconds}}s', { seconds: waitSeconds })
  if (emailSent) return t('Resend code')
  return t('Send code')
}

function setupHint(t: (key: string) => string): string {
  return t(
    'No verification method is available. Contact an administrator to finish this action.'
  )
}

export function SecureVerificationDialog(props: SecureVerificationDialogProps) {
  const { t } = useTranslation()
  const inputId = useId()
  const autoSubmitted = useRef('')
  const [sendingEmail, setSendingEmail] = useState(false)
  const [emailSent, setEmailSent] = useState(false)
  const [emailError, setEmailError] = useState<string>()
  const [resendAt, setResendAt] = useState(0)
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000))
  const state = props.state
  const ready =
    state.phase === 'ready' || state.phase === 'verifying' ? state : null
  const input = ready?.input
  const verifying = state.phase === 'verifying'
  const requestScope = state.phase === 'idle' ? 'idle' : state.request.scope
  const loadingMethods = state.phase === 'loading'
  const emailResetKey = `${requestScope}:${loadingMethods}`
  const [emailResetSeen, setEmailResetSeen] = useState(emailResetKey)
  if (emailResetSeen !== emailResetKey) {
    setEmailResetSeen(emailResetKey)
    setSendingEmail(false)
    setEmailSent(false)
    setEmailError(undefined)
    setResendAt(0)
  }

  useEffect(() => {
    autoSubmitted.current = ''
  }, [emailResetKey])

  useEffect(() => {
    if (resendAt <= Math.floor(Date.now() / 1000)) return
    const timer = window.setInterval(() => {
      setNow(Math.floor(Date.now() / 1000))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [resendAt])

  useEffect(() => {
    if (input?.method !== '2fa' || verifying) return
    const code = input.code.trim()
    if (!/^\d{6}$/.test(code) || autoSubmitted.current === code) return
    autoSubmitted.current = code
    void props.onVerify()
  }, [input, verifying, props])

  useEffect(() => {
    if (!ready || !input) return
    const stillAvailable = ready.requirements.methods.some(
      (option) => option.method === input.method && option.available
    )
    if (stillAvailable) return
    const next = ready.requirements.methods.find((option) => option.available)
    if (!next) {
      return
    }
    switch (next.method) {
      case '2fa':
        props.onInputChange({ method: '2fa', code: '' })
        break
      case 'password':
        props.onInputChange({ method: 'password', password: '' })
        break
      case 'email':
        props.onInputChange({ method: 'email', code: '' })
        break
      case 'passkey':
        props.onInputChange({ method: 'passkey' })
        break
      case 'oauth':
        props.onInputChange({
          method: 'oauth',
          provider: ready.requirements.oauth_providers[0]?.slug ?? '',
        })
        break
    }
  }, [ready, input, props])

  if (state.phase === 'idle') return null
  const login = state.request.scope === 'auth.login'
  const acceptsBackupCode =
    state.request.scope !== '2fa.backup_codes.regenerate'
  let canVerify = state.phase === 'ready' && Boolean(input)
  if (input?.method === 'password') {
    canVerify = canVerify && input.password.length > 0
  }
  if (input?.method === '2fa') {
    canVerify = canVerify && input.code.trim().length >= 6
  }
  if (input?.method === 'email') {
    canVerify = canVerify && /^\d{6}$/.test(input.code.trim()) && emailSent
  }
  const showSubmit = state.phase !== 'error' && input?.method !== 'oauth'
  const error = 'error' in state ? state.error : undefined
  const formId = `${inputId}-form`
  const availableMethods =
    ready?.requirements.methods.filter((option) => option.available) ?? []
  const twoFactorAndPasskey =
    availableMethods.length === 2 &&
    availableMethods.some((option) => option.method === '2fa') &&
    availableMethods.some((option) => option.method === 'passkey')
  const hint = setupHint(t)
  const waitSeconds = Math.max(0, resendAt - now)

  const selectMethod = (method: string) => {
    switch (method) {
      case '2fa':
        props.onInputChange({ method, code: '' })
        break
      case 'password':
        props.onInputChange({ method, password: '' })
        break
      case 'email':
        props.onInputChange({ method, code: '' })
        break
      case 'passkey':
        props.onInputChange({ method })
        break
      case 'oauth':
        props.onInputChange({
          method,
          provider: ready?.requirements.oauth_providers[0]?.slug ?? '',
        })
        break
    }
  }

  async function sendCode() {
    if (!ready || login || sendingEmail || waitSeconds > 0) return
    const request = ready.request
    if (request.scope === 'auth.login') return
    setSendingEmail(true)
    setEmailError(undefined)
    try {
      const result = await sendEmailStepUpCode(request as VerificationOperation)
      setEmailSent(true)
      setResendAt(result.resend_at)
      setNow(Math.floor(Date.now() / 1000))
    } catch (caught) {
      setEmailError(AuthOperationError.from(caught).message)
    } finally {
      setSendingEmail(false)
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) props.onCancel()
      }}
      title={
        <>
          <ShieldCheck className='size-5' />
          {state.request.title ??
            (login ? t('Complete sign-in') : t('Security verification'))}
        </>
      }
      description={
        state.request.description ??
        verificationDescription(input?.method, acceptsBackupCode, login, t)
      }
      contentClassName={login ? 'sm:max-w-md auth-dialog-fit' : 'sm:max-w-md'}
      fitViewport={login}
      contentHeight='auto'
      titleClassName='flex items-center gap-2'
      footer={
        <>
          <Button type='button' variant='outline' onClick={props.onCancel}>
            {t('Cancel')}
          </Button>
          {state.phase === 'error' && (
            <Button type='button' onClick={props.onRetry}>
              {t('Retry')}
            </Button>
          )}
          {showSubmit && (
            <Button type='submit' form={formId} disabled={!canVerify}>
              {verifying && <Loader2 className='size-4 animate-spin' />}
              {t('Verify')}
            </Button>
          )}
        </>
      }
    >
      {state.phase === 'loading' && (
        <div role='status' className='flex items-center gap-2 py-4'>
          <Loader2 className='size-4 animate-spin' />
          {t('Loading verification methods...')}
        </div>
      )}
      {error && (
        <p role='alert' className='text-destructive text-sm'>
          {t(error)}
        </p>
      )}
      {ready && (
        <form
          id={formId}
          onSubmit={(event) => {
            event.preventDefault()
            if (canVerify) void props.onVerify()
          }}
          className='space-y-4 py-2'
        >
          {!input ? (
            <div className='space-y-3 text-sm'>
              <p>{hint}</p>
              {ready.requirements.methods.map(
                (option) =>
                  option.reason && (
                    <p className='text-muted-foreground' key={option.method}>
                      {t(option.reason)}
                    </p>
                  )
              )}
              <Link to='/contact' className='text-primary underline'>
                {t('Contact support')}
              </Link>
            </div>
          ) : (
            <Tabs value={input.method} onValueChange={selectMethod}>
              {availableMethods.length > 1
                ? renderMethodSwitcher({
                    twoFactorAndPasskey,
                    availableMethods,
                    current: input.method,
                    verifying,
                    selectMethod,
                    t,
                  })
                : null}
              <TabsContent value='password' className='space-y-2'>
                <Label htmlFor={inputId}>{t('Password')}</Label>
                <Input
                  id={inputId}
                  type='password'
                  autoComplete='current-password'
                  autoFocus
                  disabled={verifying}
                  value={input.method === 'password' ? input.password : ''}
                  onChange={(event) =>
                    props.onInputChange({
                      method: 'password',
                      password: event.target.value,
                    })
                  }
                />
              </TabsContent>
              <TabsContent value='2fa' className='space-y-2'>
                <Label htmlFor={inputId}>{t('Authenticator code')}</Label>
                <Input
                  id={inputId}
                  autoComplete='one-time-code'
                  inputMode='numeric'
                  maxLength={acceptsBackupCode ? 9 : 6}
                  autoFocus
                  disabled={verifying}
                  value={input.method === '2fa' ? input.code : ''}
                  onChange={(event) =>
                    props.onInputChange({
                      method: '2fa',
                      code: event.target.value,
                    })
                  }
                />
              </TabsContent>
              <TabsContent value='email' className='space-y-3'>
                <p className='text-muted-foreground text-sm'>
                  {t('A code will be sent to {{email}}.', {
                    email: ready.requirements.masked_email || t('your bound email'),
                  })}
                </p>
                <Button
                  type='button'
                  variant='outline'
                  disabled={verifying || sendingEmail || waitSeconds > 0}
                  onClick={() => void sendCode()}
                >
                  {sendingEmail && <Loader2 className='size-4 animate-spin' />}
                  {emailSendLabel(waitSeconds, emailSent, t)}
                </Button>
                {emailError && (
                  <p role='alert' className='text-destructive text-sm'>
                    {t(emailError)}
                  </p>
                )}
                <Label htmlFor={`${inputId}-email`}>{t('Email verification code')}</Label>
                <Input
                  id={`${inputId}-email`}
                  autoComplete='one-time-code'
                  inputMode='numeric'
                  maxLength={6}
                  disabled={verifying || !emailSent}
                  value={input.method === 'email' ? input.code : ''}
                  onChange={(event) =>
                    props.onInputChange({
                      method: 'email',
                      code: event.target.value,
                    })
                  }
                />
              </TabsContent>
              <TabsContent value='passkey' className='space-y-3'>
                <PasskeyDomainSelector
                  domains={props.passkeyDomains}
                  value={input.method === 'passkey' ? input.rpID : undefined}
                  onChange={(rpID) =>
                    props.onInputChange({ method: 'passkey', rpID })
                  }
                  disabled={verifying}
                />
                <p className='text-muted-foreground flex items-center gap-2 text-sm'>
                  <KeyRound className='size-5' />
                  {t(
                    'We will prompt your device to confirm using biometrics or your hardware key.'
                  )}
                </p>
              </TabsContent>
              <TabsContent value='oauth' className='space-y-2'>
                <p className='text-muted-foreground text-sm'>
                  {t(
                    'Continue with an account already linked to your profile.'
                  )}
                </p>
                <div className='flex flex-wrap gap-2'>
                  {ready.requirements.oauth_providers.map((provider) => (
                    <Button
                      key={provider.slug}
                      type='button'
                      disabled={verifying}
                      onClick={() =>
                        void props.onVerify({
                          method: 'oauth',
                          provider: provider.slug,
                        })
                      }
                    >
                      {verifying &&
                        input.method === 'oauth' &&
                        input.provider === provider.slug && (
                          <Loader2 className='size-4 animate-spin' />
                        )}
                      {t('Continue with {{name}}', { name: provider.name })}
                    </Button>
                  ))}
                </div>
              </TabsContent>
            </Tabs>
          )}
        </form>
      )}
    </Dialog>
  )
}
