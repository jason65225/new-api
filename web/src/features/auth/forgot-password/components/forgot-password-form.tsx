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
import { Loader2 } from 'lucide-react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { z } from 'zod'

import { AuthScroll } from '@/features/auth/components/auth-scroll'
import { Turnstile } from '@/components/turnstile'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { sendPasswordResetEmail } from '@/features/auth/api'
import {
  forgotPasswordFormSchema,
  PASSWORD_RESET_COUNTDOWN,
} from '@/features/auth/constants'
import { useTurnstile } from '@/features/auth/hooks/use-turnstile'
import { useCountdown } from '@/hooks/use-countdown'
import { handleServerError } from '@/lib/handle-server-error'
import { AuthOperationError } from '@/lib/secure-verification'
import { createServerError } from '@/lib/server-error-message'
import { cn } from '@/lib/utils'

export function ForgotPasswordForm({
  className,
  ...props
}: React.HTMLAttributes<HTMLFormElement>) {
  const { t } = useTranslation()
  const [isLoading, setIsLoading] = useState(false)

  const {
    isTurnstileEnabled,
    turnstileReady,
    turnstilePending,
    turnstileWidgetKey,
    turnstileProps,
    consumeTurnstileToken,
  } = useTurnstile()
  const {
    secondsLeft,
    isActive,
    start: startCountdown,
  } = useCountdown({ initialSeconds: PASSWORD_RESET_COUNTDOWN })

  const form = useForm<z.infer<typeof forgotPasswordFormSchema>>({
    resolver: zodResolver(forgotPasswordFormSchema),
    defaultValues: { email: '' },
  })

  async function onSubmit(data: z.infer<typeof forgotPasswordFormSchema>) {
    if (isLoading || isActive) return
    const turnstileToken = consumeTurnstileToken()
    if (turnstileToken === null) return

    setIsLoading(true)
    try {
      const res = await sendPasswordResetEmail(data.email, turnstileToken)
      if (res?.success) {
        form.reset()
        startCountdown()
        toast.success(
          t('If this email is registered, we will send a password reset link.')
        )
      } else {
        handleServerError(
          createServerError(res, t('Failed to send reset email'))
        )
      }
    } catch (_error) {
      handleServerError(
        AuthOperationError.from(_error, t('Failed to send reset email'))
      )
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className={cn('form-stack auth-fit-form', className)}
        {...props}
      >
        <AuthScroll>
        <FormField
          control={form.control}
          name='email'
          render={({ field }) => (
            <FormItem className='field'>
              <FormLabel>{t('Email')}</FormLabel>
              <FormControl>
                <div className='input-wrap'>
                  <input
                    className='input'
                    style={{ paddingLeft: 14 }}
                    placeholder={t('name@example.com')}
                    autoComplete='email'
                    {...field}
                  />
                </div>
              </FormControl>
              <FormMessage className='field-error' />
            </FormItem>
          )}
        />

        {isTurnstileEnabled && (
          <Turnstile key={turnstileWidgetKey} {...turnstileProps} />
        )}
        </AuthScroll>
        <button
          className={cn('btn-primary', turnstilePending && !isActive && 'is-turnstile-pending')}
          type='submit'
          disabled={isLoading || isActive || !turnstileReady}
          aria-busy={isLoading || turnstilePending}
        >
          {(isLoading || turnstilePending) && !isActive ? (
            <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
          ) : null}
          {isActive
            ? t('Resend ({{seconds}}s)', { seconds: secondsLeft })
            : t('Send reset email')}
        </button>

      </form>
    </Form>
  )
}
