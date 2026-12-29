import { createFileRoute, redirect } from '@tanstack/react-router'

import { StatementDisputeDetailPage } from '@/features/statement-disputes/detail'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

export const Route = createFileRoute('/_authenticated/statement-disputes/$id')({
  beforeLoad: () => {
    const { auth } = useAuthStore.getState()
    if (!auth.user || auth.user.role < ROLE.ADMIN) {
      throw redirect({ to: '/403' })
    }
  },
  component: StatementDisputeDetailPage,
})
