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
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'

import { SettingsSection } from '../components/settings-section'
import { useUpdateOption } from '../hooks/use-update-option'

function isUsdAmount(value: string): boolean {
  return /^\d+(?:\.\d{1,2})?$/.test(value.trim()) && Number(value) > 0
}

function validateNoctoWalletField(key: string, value: string): string | null {
  if (key === 'NoctoWalletMinTopup') {
    return isUsdAmount(value)
      ? null
      : 'Minimum top-up amount must be a USD value with at most 2 decimal places'
  }
  if (key === 'NoctoWalletTopupPresets') {
    const parts = value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
    if (parts.length === 0 || parts.some((item) => !isUsdAmount(item))) {
      return 'Preset top-up amounts must be USD values with at most 2 decimal places'
    }
  }
  return null
}

export type NoctoSettingField = {
  key: string
  label: string
  description?: string
  type?: 'text' | 'textarea' | 'switch'
  placeholder?: string
}

type NoctoSettingsSectionProps = {
  title: string
  intro?: string
  fields: NoctoSettingField[]
  values: Record<string, string>
}

export function NoctoSettingsSection(props: NoctoSettingsSectionProps) {
  const { t } = useTranslation()
  const updateOption = useUpdateOption()
  const [draft, setDraft] = useState(props.values)

  useEffect(() => {
    setDraft(props.values)
  }, [props.values])

  const save = async () => {
    for (const field of props.fields) {
      const next = draft[field.key] ?? ''
      if (next === (props.values[field.key] ?? '')) continue
      const invalid = validateNoctoWalletField(field.key, next)
      if (invalid) {
        toast.error(t(invalid))
        return
      }
      await updateOption.mutateAsync({ key: field.key, value: next })
    }
  }

  return (
    <SettingsSection title={t(props.title)}>
      {props.intro ? (
        <p className='text-muted-foreground text-sm'>{t(props.intro)}</p>
      ) : null}
      <div className='grid gap-4'>
        {props.fields.map((field) => (
          <div key={field.key} className='grid gap-2'>
            <Label>{t(field.label)}</Label>
            {field.type === 'switch' ? (
              <Switch
                checked={draft[field.key] === 'true'}
                onCheckedChange={(checked) =>
                  setDraft((prev) => ({
                    ...prev,
                    [field.key]: checked ? 'true' : 'false',
                  }))
                }
              />
            ) : field.type === 'textarea' ? (
              <Textarea
                value={draft[field.key] ?? ''}
                placeholder={field.placeholder}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    [field.key]: event.target.value,
                  }))
                }
              />
            ) : (
              <Input
                value={draft[field.key] ?? ''}
                placeholder={field.placeholder}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    [field.key]: event.target.value,
                  }))
                }
              />
            )}
            {field.description ? (
              <p className='text-muted-foreground text-xs'>
                {t(field.description)}
              </p>
            ) : null}
          </div>
        ))}
      </div>
      <Button
        className='w-fit px-6'
        onClick={() => void save()}
        disabled={updateOption.isPending}
      >
        {t('Save')}
      </Button>
    </SettingsSection>
  )
}
