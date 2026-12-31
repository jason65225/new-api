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
import { createFileRoute, redirect } from '@tanstack/react-router'
import z from 'zod'

import { NoctoPublicLayout } from '@/features/home/nocto/nocto-public-layout'
import { ApiDocsView } from '@/features/public-catalog/api-docs-view'

const docsSearchSchema = z.object({
  capability: z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) => (v == null ? undefined : String(v).trim() || undefined)),
})

export const Route = createFileRoute('/docs/')({
  validateSearch: docsSearchSchema,
  beforeLoad: ({ search }) => {
    if (search.capability) {
      throw redirect({
        to: '/docs/$capabilityId',
        params: { capabilityId: search.capability },
        replace: true,
      })
    }
  },
  component: PublicDocsPage,
})

function PublicDocsPage() {
  const search = Route.useSearch()
  return (
    <NoctoPublicLayout>
      <ApiDocsView capabilityId={search.capability} />
    </NoctoPublicLayout>
  )
}
