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
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import type { CapabilitySkuPrice } from '../types'

type CapabilitySkuTableProps = {
  matchKey: string
  rows: CapabilitySkuPrice[]
  onMatchKeyChange: (value: string) => void
  onRowsChange: (rows: CapabilitySkuPrice[]) => void
}

export function CapabilitySkuTable(props: CapabilitySkuTableProps) {
  const { t } = useTranslation()

  const updateRow = (index: number, patch: Partial<CapabilitySkuPrice>) => {
    props.onRowsChange(
      props.rows.map((row, rowIndex) =>
        rowIndex === index ? { ...row, ...patch } : row
      )
    )
  }

  return (
    <div className='grid gap-3'>
      <Label>{t('Tier parameter')}</Label>
      <Input
        value={props.matchKey}
        placeholder={t('resolution, quality, size, or tier')}
        onChange={(event) => props.onMatchKeyChange(event.target.value)}
      />
      <div className='flex items-center justify-between'>
        <Label>{t('Tier pricing')}</Label>
        <Button
          type='button'
          variant='outline'
          size='sm'
          onClick={() =>
            props.onRowsChange([
              ...props.rows,
              {
                id: `sku-${Date.now()}`,
                value: '',
                price_per_unit: 0,
                is_default: props.rows.length === 0,
              },
            ])
          }
        >
          {t('Add tier')}
        </Button>
      </div>
      {props.rows.length === 0 ? (
        <p className='text-muted-foreground text-sm'>
          {t('Leave the tier table empty to use the base unit price')}
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('Value')}</TableHead>
              <TableHead>{t('Label')}</TableHead>
              <TableHead>{t('Price (USD / unit)')}</TableHead>
              <TableHead>{t('Default')}</TableHead>
              <TableHead>{t('Actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {props.rows.map((row, index) => (
              <TableRow key={row.id || row.value || 'sku-row'}>
                <TableCell>
                  <Input
                    value={row.value}
                    onChange={(event) =>
                      updateRow(index, { value: event.target.value })
                    }
                  />
                </TableCell>
                <TableCell>
                  <Input
                    value={row.label || ''}
                    onChange={(event) =>
                      updateRow(index, { label: event.target.value })
                    }
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type='number'
                    value={row.price_per_unit}
                    onChange={(event) =>
                      updateRow(index, {
                        price_per_unit: Number(event.target.value) || 0,
                      })
                    }
                  />
                </TableCell>
                <TableCell>
                  <Switch
                    checked={Boolean(row.is_default)}
                    onCheckedChange={(checked) =>
                      props.onRowsChange(
                        props.rows.map((item, rowIndex) => ({
                          ...item,
                          is_default: rowIndex === index ? checked : false,
                        }))
                      )
                    }
                  />
                </TableCell>
                <TableCell>
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    onClick={() =>
                      props.onRowsChange(
                        props.rows.filter((_, rowIndex) => rowIndex !== index)
                      )
                    }
                  >
                    {t('Delete')}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  )
}
