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
import { ROLE } from '@/lib/roles'

import {
  IconAdmin,
  IconCapabilities,
  IconChannels,
  IconDashboard,
  IconKeys,
  IconLogs,
  IconMedia,
  IconOverview,
  IconPlugins,
  IconRedeem,
  IconSettings,
  IconStatement,
  IconSubscriptions,
  IconSystem,
  IconUsers,
  IconWallet,
} from './icons'

export const USER_NAV = [
  { to: '/dashboard', label: 'Overview', icon: IconOverview },
  { to: '/keys', label: 'API Keys', icon: IconKeys },
  { to: '/wallet', label: 'Wallet & Recharge', icon: IconWallet },
  { to: '/usage-logs', label: 'Usage Logs', icon: IconLogs },
  { to: '/statements', label: 'Statements', icon: IconStatement },
  { to: '/profile', label: 'Settings', icon: IconSettings },
] as const

export const ADMIN_GROUPS = [
  {
    label: 'Capability & supply',
    items: [
      { to: '/capability-management', label: 'Capability Management', icon: IconCapabilities },
      { to: '/channels', label: 'Upstream channels', icon: IconChannels },
      { to: '/media', label: 'Media Library', icon: IconMedia },
      { to: '/task-plugins', label: 'Plugin management', icon: IconPlugins, minRole: ROLE.SUPER_ADMIN },
    ],
  },
  {
    label: 'Users & finance',
    items: [
      { to: '/users', label: 'User management', icon: IconUsers },
      { to: '/redemption-codes', label: 'Redemption Codes', icon: IconRedeem },
      { to: '/subscriptions', label: 'Subscription management', icon: IconSubscriptions },
      { to: '/statement-disputes', label: 'Statement disputes', icon: IconStatement },
    ],
  },
  {
    label: 'Monitoring & logs',
    items: [
      { to: '/dashboard/models', label: 'Dashboard', icon: IconDashboard },
      { to: '/usage-logs/common', label: 'Common Logs', icon: IconLogs },
      { to: '/usage-logs/task', label: 'Task Logs', icon: IconLogs },
      { to: '/usage-logs/audit', label: 'Audit Logs', icon: IconLogs },
    ],
  },
  {
    label: 'System & security',
    items: [
      { to: '/system-settings/nocto', label: 'System Settings', icon: IconSettings, minRole: ROLE.SUPER_ADMIN },
      { to: '/security', label: 'Security & Access', icon: IconAdmin },
      { to: '/request-processing', label: 'Request processing', icon: IconSystem, minRole: ROLE.SUPER_ADMIN },
      { to: '/system-info', label: 'System Info', icon: IconSystem, minRole: ROLE.SUPER_ADMIN },
    ],
  },
] as const

export function adminGroupsForRole(role: number) {
  if (role < ROLE.ADMIN) return []
  return ADMIN_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !('minRole' in item) || role >= item.minRole),
  })).filter((group) => group.items.length > 0)
}
