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
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { EmptyState } from '@/components/empty-state'
import { SectionPageLayout } from '@/components/layout'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { handleServerError } from '@/lib/handle-server-error'
import { createServerError } from '@/lib/server-error-message'

import { deleteCapability, getAdminCapabilities, updateCapability } from './api'
import { CapabilityMutateDrawer } from './components/capability-mutate-drawer'
import { capabilityDisplayName } from './lib/i18n-fields'
import type { Capability } from './types'

export function Capabilities() {
  const { t, i18n } = useTranslation()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [currentRow, setCurrentRow] = useState<Capability | undefined>()
  const [deleteRow, setDeleteRow] = useState<Capability | undefined>()

  const query = useQuery({
    queryKey: ['admin-capabilities'],
    queryFn: async () => {
      const result = await getAdminCapabilities({ p: 1, page_size: 100 })
      if (!result.success) {
        throw createServerError(result, t('Failed to load capabilities'))
      }
      return result.data?.items || []
    },
  })

  const refresh = () => {
    void query.refetch()
  }

  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>{t('Capability Management')}</SectionPageLayout.Title>
      <SectionPageLayout.Actions>
        <Button
          size='sm'
          onClick={() => {
            setCurrentRow(undefined)
            setDrawerOpen(true)
          }}
        >
          {t('Create capability')}
        </Button>
      </SectionPageLayout.Actions>
      <SectionPageLayout.Content>
        {query.data && query.data.length === 0 ? (
          <EmptyState title={t('No capabilities yet')} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('Name')}</TableHead>
                <TableHead>{t('Public ID')}</TableHead>
                <TableHead>{t('Category')}</TableHead>
                <TableHead>{t('Protocol template')}</TableHead>
                <TableHead>{t('Enabled')}</TableHead>
                <TableHead>{t('Actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(query.data || []).map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    {capabilityDisplayName(item.name_i18n, i18n.language)}
                  </TableCell>
                  <TableCell>{item.public_id}</TableCell>
                  <TableCell>{item.category}</TableCell>
                  <TableCell>{item.protocol_type}</TableCell>
                  <TableCell>
                    {item.enabled ? t('Enabled') : t('Disabled')}
                  </TableCell>
                  <TableCell className='flex gap-2'>
                    <Button
                      size='sm'
                      variant='outline'
                      onClick={() => {
                        setCurrentRow(item)
                        setDrawerOpen(true)
                      }}
                    >
                      {t('Edit')}
                    </Button>
                    <Button
                      size='sm'
                      variant='outline'
                      onClick={() => {
                        void updateCapability(item.id, {
                          ...item,
                          enabled: !item.enabled,
                        })
                          .then((res) => {
                            if (!res.success) {
                              toast.error(res.message || t('Save failed'))
                              return
                            }
                            refresh()
                          })
                          .catch(handleServerError)
                      }}
                    >
                      {item.enabled ? t('Disable') : t('Enable')}
                    </Button>
                    <Button
                      size='sm'
                      variant='destructive'
                      onClick={() => setDeleteRow(item)}
                    >
                      {t('Delete')}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </SectionPageLayout.Content>
      <CapabilityMutateDrawer
        key={currentRow?.id ?? 'create'}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        currentRow={currentRow}
        onSaved={refresh}
      />
      <ConfirmDialog
        destructive
        open={!!deleteRow}
        onOpenChange={(open) => {
          if (!open) setDeleteRow(undefined)
        }}
        title={t('Delete capability')}
        desc={t('This capability will be removed from the catalog.')}
        handleConfirm={() => {
          if (!deleteRow) return
          void deleteCapability(deleteRow.id)
            .then((res) => {
              if (!res.success) {
                toast.error(res.message || t('Delete failed'))
                return
              }
              setDeleteRow(undefined)
              refresh()
            })
            .catch(handleServerError)
        }}
      />
    </SectionPageLayout>
  )
}
