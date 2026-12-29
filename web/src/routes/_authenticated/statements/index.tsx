import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { NoctoStatementsPage } from '@/features/nocto-console/pages/statements-page'

const statementsSearchSchema = z.object({
  month: z.string().optional().catch(undefined),
})

export const Route = createFileRoute('/_authenticated/statements/')({
  component: NoctoStatementsPage,
  validateSearch: statementsSearchSchema,
})
