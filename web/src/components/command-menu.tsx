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
import { useNavigate } from '@tanstack/react-router'
import { Laptop, Moon, Sun } from 'lucide-react'
import React from 'react'
import { useTranslation } from 'react-i18next'

import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'
import { useSearch } from '@/context/search-provider'
import { useSidebarConfig } from '@/hooks/use-sidebar-config'
import { useTheme } from '@/context/theme-provider'
import { commandGroupsForRole } from '@/features/nocto-console/nocto-nav'
import { useAuthStore } from '@/stores/auth-store'

import { ScrollArea } from './ui/scroll-area'

export function CommandMenu() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { setTheme } = useTheme()
  const { open, setOpen } = useSearch()
  // Offer the same pages as the sidebar, so search never lists pages the
  // user's role or the sidebar settings hide.
  const role = useAuthStore((state) => state.auth.user?.role ?? 0)
  const roleGroups = commandGroupsForRole(role)
  const commandGroups = useSidebarConfig(
    roleGroups.map((group) => ({
      title: group.label,
      items: group.items.map((item) => ({ title: item.label, url: item.to })),
    }))
  ).map((group) => {
    const source = roleGroups.find((entry) => entry.label === group.title)
    const visible = new Set(
      group.items.flatMap((item) => ('url' in item && item.url ? [String(item.url)] : []))
    )
    return {
      label: group.title,
      items: (source?.items ?? []).filter((item) => visible.has(item.to)),
    }
  })

  function openNavItem(to: string) {
    if (to === '/dashboard/models') {
      return navigate({
        to: '/dashboard/$section',
        params: { section: 'models' },
      })
    }
    if (to === '/usage-logs/common' || to === '/usage-logs/task') {
      return navigate({
        to: '/usage-logs/$section',
        params: { section: to === '/usage-logs/common' ? 'common' : 'task' },
      })
    }
    const settings = to.match(
      /^\/system-settings\/(nocto|site|auth|billing|models|request-policies|security|content|operations)\/([^/]+)$/
    )
    if (settings) {
      const area = settings[1]
      const section = settings[2]
      if (area === 'nocto') {
        if (section === 'contact') {
          return navigate({
            to: '/system-settings/content/$section',
            params: { section: 'contact' },
          })
        }
        if (section === 'wallet') {
          return navigate({
            to: '/system-settings/billing/$section',
            params: { section: 'wallet' },
          })
        }
        if (section === 'access-tokens') {
          return navigate({
            to: '/system-settings/auth/$section',
            params: { section: 'access-tokens' },
          })
        }
        return navigate({
          to: '/system-settings/site/$section',
          params: { section: section === 'brand' ? 'brand' : 'api-base-url' },
        })
      }
      if (area === 'site') {
        return navigate({ to: '/system-settings/site/$section', params: { section } })
      }
      if (area === 'auth') {
        return navigate({ to: '/system-settings/auth/$section', params: { section } })
      }
      if (area === 'billing') {
        return navigate({ to: '/system-settings/billing/$section', params: { section } })
      }
      if (area === 'models') {
        return navigate({ to: '/system-settings/models/$section', params: { section } })
      }
      if (area === 'request-policies') {
        return navigate({
          to: '/system-settings/request-policies/$section',
          params: { section },
        })
      }
      if (area === 'security') {
        return navigate({ to: '/system-settings/security/$section', params: { section } })
      }
      if (area === 'content') {
        return navigate({ to: '/system-settings/content/$section', params: { section } })
      }
      return navigate({
        to: '/system-settings/operations/$section',
        params: { section },
      })
    }
    return navigate({ to: to as '/dashboard' })
  }

  const runCommand = React.useCallback(
    (command: () => unknown) => {
      setOpen(false)
      command()
    },
    [setOpen]
  )

  return (
    <CommandDialog modal open={open} onOpenChange={setOpen}>
      <Command>
        <CommandInput placeholder={t('Type a command or search...')} />
        <CommandList>
          <ScrollArea className='h-72 pe-1'>
            <CommandEmpty>{t('No results found.')}</CommandEmpty>
            {commandGroups.map((group) => (
              <CommandGroup key={group.label} heading={t(group.label)}>
                {group.items.map((item) => (
                  <CommandItem
                    key={item.to}
                    value={`${t(item.label)} ${item.label} ${(item.aliases ?? []).join(' ')} ${item.to}`}
                    onSelect={() => {
                      runCommand(() => openNavItem(item.to))
                    }}
                  >
                    {t(item.label)}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
            <CommandSeparator />
            <CommandGroup heading={t('Theme')}>
              <CommandItem onSelect={() => runCommand(() => setTheme('light'))}>
                <Sun /> <span>{t('Light')}</span>
              </CommandItem>
              <CommandItem onSelect={() => runCommand(() => setTheme('dark'))}>
                <Moon className='scale-90' />
                <span>{t('Dark')}</span>
              </CommandItem>
              <CommandItem
                onSelect={() => runCommand(() => setTheme('system'))}
              >
                <Laptop />
                <span>{t('System')}</span>
              </CommandItem>
            </CommandGroup>
          </ScrollArea>
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
