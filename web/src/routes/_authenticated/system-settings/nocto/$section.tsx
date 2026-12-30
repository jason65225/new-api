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

const NOCTO_SECTION_REDIRECTS: Record<
  string,
  | { to: '/system-settings/site/$section'; section: string }
  | { to: '/system-settings/content/$section'; section: string }
  | { to: '/system-settings/billing/$section'; section: string }
  | { to: '/system-settings/auth/$section'; section: string }
> = {
  'api-base-url': { to: '/system-settings/site/$section', section: 'api-base-url' },
  brand: { to: '/system-settings/site/$section', section: 'brand' },
  contact: { to: '/system-settings/content/$section', section: 'contact' },
  wallet: { to: '/system-settings/billing/$section', section: 'wallet' },
  'access-tokens': {
    to: '/system-settings/auth/$section',
    section: 'access-tokens',
  },
}

export const Route = createFileRoute(
  '/_authenticated/system-settings/nocto/$section'
)({
  beforeLoad: ({ params }) => {
    const target = NOCTO_SECTION_REDIRECTS[params.section]
    if (!target) {
      throw redirect({
        to: '/system-settings/site/$section',
        params: { section: 'system-info' },
        replace: true,
      })
    }
    throw redirect({
      to: target.to,
      params: { section: target.section },
      replace: true,
    })
  },
})
