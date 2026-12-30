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
import { createFileRoute, Outlet, useRouterState } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { PublicSeo } from '@/features/home/nocto/public-seo'

export const Route = createFileRoute('/(auth)')({
  component: AuthRoute,
})

function AuthRoute() {
  const { t } = useTranslation()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  let titleKey = 'Sign in'
  if (pathname.includes('sign-up') || pathname.includes('register')) titleKey = 'Sign up'
  else if (pathname.includes('otp')) titleKey = 'OTP'
  else if (pathname.includes('reset') || pathname.includes('forgot')) titleKey = 'Reset password'
  return (
    <>
      <PublicSeo
        title={`${t(titleKey)} — Nocto`}
        description={t('Sign in to the Nocto console.')}
        path={pathname}
        noindex
      />
      <Outlet />
    </>
  )
}
