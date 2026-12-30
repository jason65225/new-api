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
import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import * as z from 'zod'

import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'

import { SettingsForm } from '../components/settings-form-layout'
import { SettingsPageFormActions } from '../components/settings-page-context'
import { SettingsSection } from '../components/settings-section'
import { useUpdateOption } from '../hooks/use-update-option'

const schema = z.object({
  enabled: z.boolean(),
  spend_multiplier: z.number().finite().min(1.5).max(20),
  baseline_days: z.number().int().min(7).max(60),
  min_days: z.number().int().min(3),
}).refine((values) => values.min_days <= values.baseline_days, {
  path: ['min_days'],
  message: 'Minimum days cannot exceed the baseline window',
})

type FormValues = z.output<typeof schema>

type KeyAlertSectionProps = {
  defaultValues: {
    'key_alert_setting.enabled': boolean
    'key_alert_setting.spend_multiplier': number
    'key_alert_setting.baseline_days': number
    'key_alert_setting.min_days': number
  }
}

export function KeyAlertSection(props: KeyAlertSectionProps) {
  const { t } = useTranslation()
  const updateOption = useUpdateOption()
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      enabled: props.defaultValues['key_alert_setting.enabled'],
      spend_multiplier: props.defaultValues['key_alert_setting.spend_multiplier'],
      baseline_days: props.defaultValues['key_alert_setting.baseline_days'],
      min_days: props.defaultValues['key_alert_setting.min_days'],
    },
  })

  useEffect(() => {
    form.reset({
      enabled: props.defaultValues['key_alert_setting.enabled'],
      spend_multiplier: props.defaultValues['key_alert_setting.spend_multiplier'],
      baseline_days: props.defaultValues['key_alert_setting.baseline_days'],
      min_days: props.defaultValues['key_alert_setting.min_days'],
    })
  }, [form, props.defaultValues])

  const onSubmit = async (values: FormValues) => {
    const next = {
      'key_alert_setting.enabled': values.enabled,
      'key_alert_setting.spend_multiplier': values.spend_multiplier,
      'key_alert_setting.baseline_days': values.baseline_days,
      'key_alert_setting.min_days': values.min_days,
    } as const
    for (const key of Object.keys(next) as (keyof typeof next)[]) {
      if (next[key] !== props.defaultValues[key]) {
        await updateOption.mutateAsync({ key, value: next[key] })
      }
    }
  }

  return (
    <SettingsSection title={t('Key anomaly alerts')}>
      <Form {...form}>
        <SettingsForm onSubmit={form.handleSubmit(onSubmit)}>
          <SettingsPageFormActions
            onSave={form.handleSubmit(onSubmit)}
            isSaving={updateOption.isPending}
            saveLabel='Save key anomaly alerts'
          />
          <FormField
            control={form.control}
            name='enabled'
            render={({ field }) => (
              <FormItem className='flex items-center justify-between gap-4'>
                <div>
                  <FormLabel>{t('Enable key anomaly alerts')}</FormLabel>
                  <FormDescription>
                    {t(
                      'Email the key owner when a key is used from a new country and daily spend exceeds the baseline. Keys are not frozen automatically.'
                    )}
                  </FormDescription>
                </div>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name='spend_multiplier'
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Spend multiplier')}</FormLabel>
                <FormControl>
                  <Input
                    type='number'
                    min={1.5}
                    max={20}
                    step={0.1}
                    value={field.value}
                    onChange={(event) =>
                      field.onChange(Number(event.target.value) || 1)
                    }
                  />
                </FormControl>
                <FormDescription>
                  {t('Alert when today spend is greater than baseline times this value. Default 3.')}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name='baseline_days'
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Baseline window (days)')}</FormLabel>
                <FormControl>
                  <Input
                    type='number'
                    min={7}
                    max={60}
                    step={1}
                    value={field.value}
                    onChange={(event) =>
                      field.onChange(Number.parseInt(event.target.value, 10) || 7)
                    }
                  />
                </FormControl>
                <FormDescription>
                  {t('Average daily spend over this many days, excluding today. Default 14.')}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name='min_days'
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Minimum days of data')}</FormLabel>
                <FormControl>
                  <Input
                    type='number'
                    min={3}
                    step={1}
                    value={field.value}
                    onChange={(event) =>
                      field.onChange(Number.parseInt(event.target.value, 10) || 3)
                    }
                  />
                </FormControl>
                <FormDescription>
                  {t('Keys with fewer days of spend data are treated as new and skipped. Default 7.')}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </SettingsForm>
      </Form>
    </SettingsSection>
  )
}
