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
import type { TFunction } from 'i18next'

import { SYSTEM_SETTINGS_VIEW } from '@/components/layout/config/system-settings.config'
import { ROLE } from '@/lib/roles'

import {
  IconAdmin,
  IconCapabilities,
  IconChannels,
  IconDashboard,
  IconKeys,
  IconAuditLogs,
  IconCommonLogs,
  IconLogs,
  IconMedia,
  IconOverview,
  IconPlugins,
  IconRedeem,
  IconRequest,
  IconSettings,
  IconStatement,
  IconSystem,
  IconTaskLogs,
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
  { to: '/security', label: 'Security', icon: IconAdmin },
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
    label: 'Site content',
    items: [
      { to: '/home-featured', label: 'Home Featured', icon: IconCapabilities },
    ],
  },
  {
    label: 'Users & finance',
    items: [
      { to: '/users', label: 'User management', icon: IconUsers },
      { to: '/redemption-codes', label: 'Redemption Codes', icon: IconRedeem },
      { to: '/statement-disputes', label: 'Statement disputes', icon: IconStatement },
    ],
  },
  {
    label: 'Monitoring & logs',
    items: [
      { to: '/dashboard/models', label: 'Dashboard', icon: IconDashboard },
      { to: '/usage-logs/common', label: 'Common Logs', icon: IconCommonLogs },
      { to: '/usage-logs/task', label: 'Task Logs', icon: IconTaskLogs },
      { to: '/usage-logs/audit', label: 'Audit Logs', icon: IconAuditLogs },
    ],
  },
  {
    label: 'System & security',
    items: [
      { to: '/system-settings/site', label: 'System Settings', icon: IconSettings, minRole: ROLE.SUPER_ADMIN },
      { to: '/request-processing', label: 'Request processing', icon: IconRequest, minRole: ROLE.SUPER_ADMIN },
      { to: '/system-info', label: 'System Info', icon: IconSystem, minRole: ROLE.SUPER_ADMIN },
    ],
  },
] as const

export function navPathMatches(pathname: string, to: string): boolean {
  if (pathname === to) return true
  if (to === '/') return false
  if (to === '/system-settings/site' && pathname.startsWith('/system-settings/')) {
    return true
  }
  return pathname.startsWith(`${to}/`)
}

export function longestMatchingNavPath(
  pathname: string,
  paths: readonly string[]
): string | null {
  let best: string | null = null
  for (const to of paths) {
    if (!navPathMatches(pathname, to)) continue
    if (best === null || to.length > best.length) best = to
  }
  return best
}

export function adminGroupsForRole(role: number) {
  if (role < ROLE.ADMIN) return []
  return ADMIN_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !('minRole' in item) || role >= item.minRole),
  })).filter((group) => group.items.length > 0)
}

export type CommandNavItem = {
  to: string
  label: string
  aliases?: readonly string[]
}

export type CommandNavGroup = {
  label: string
  items: CommandNavItem[]
}

const COMMAND_EXTRAS: readonly {
  label: string
  minRole: number
  items: readonly CommandNavItem[]
}[] = [
  {
    label: 'Billing & Payment',
    minRole: ROLE.SUPER_ADMIN,
    items: [
      {
        to: '/system-settings/billing/group-pricing',
        label: 'Group Pricing',
        aliases: ['Group Pricing', '分組定價'],
      },
    ],
  },
]

export function commandGroupsForRole(role: number): CommandNavGroup[] {
  const groups: CommandNavGroup[] = [
    {
      label: 'Workspace',
      items: USER_NAV.map((item) => ({ to: item.to, label: item.label })),
    },
  ]
  const seen = new Set<string>(USER_NAV.map((item) => item.to))

  for (const group of adminGroupsForRole(role)) {
    const items = group.items.map((item) => ({ to: item.to, label: item.label }))
    for (const item of items) seen.add(item.to)
    groups.push({ label: group.label, items })
  }

  if (role >= ROLE.SUPER_ADMIN) {
    const sourceTitle = ((key: string) => key) as TFunction
    for (const group of SYSTEM_SETTINGS_VIEW.getNavGroups(sourceTitle, {})) {
      for (const item of group.items) {
        const children = item.items ?? []
        const nested = children
          .filter((child) => typeof child.url === 'string' && !seen.has(child.url))
          .map((child) => ({ to: String(child.url), label: child.title }))
        for (const child of nested) seen.add(child.to)
        if (nested.length > 0) {
          groups.push({ label: item.title, items: nested })
        }
      }
    }
  }

  for (const extra of COMMAND_EXTRAS) {
    if (role < extra.minRole) continue
    for (const item of extra.items) {
      const existing = groups
        .flatMap((group) => group.items)
        .find((entry) => entry.to === item.to)
      if (existing) {
        existing.aliases = item.aliases
        continue
      }
      const group = groups.find((entry) => entry.label === extra.label)
      if (group) group.items.push({ ...item })
      else groups.push({ label: extra.label, items: [{ ...item }] })
      seen.add(item.to)
    }
  }

  return groups
}
