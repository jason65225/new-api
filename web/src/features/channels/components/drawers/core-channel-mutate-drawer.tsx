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
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import {
  sideDrawerFooterClassName,
  sideDrawerFormClassName,
  sideDrawerHeaderClassName,
} from '@/components/drawer-layout'
import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'

import { getChannel, getCoreChannelTypes } from '../../api'
import { CHANNEL_TYPE_XINGJIAN } from '../../constants'
import { useChannelMutateForm } from '../../hooks/use-channel-mutate-form'
import {
  CHANNEL_FORM_DEFAULT_VALUES,
  channelFormSchema,
  channelsQueryKeys,
  transformChannelToFormDefaults,
  type ChannelFormValues,
} from '../../lib'
import type { Channel } from '../../types'
import '@/features/capabilities/nocto-admin.css'

type CoreChannelMutateDrawerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: Channel | null
}

export function CoreChannelMutateDrawer(props: CoreChannelMutateDrawerProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const isEditing = Boolean(props.currentRow)
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const form = useForm<ChannelFormValues>({
    resolver: zodResolver(channelFormSchema),
    defaultValues: {
      ...CHANNEL_FORM_DEFAULT_VALUES,
      type: CHANNEL_TYPE_XINGJIAN,
    },
  })
  const coreTypesQuery = useQuery({
    queryKey: ['core-channel-types'],
    queryFn: getCoreChannelTypes,
    enabled: props.open,
  })
  const channelQuery = useQuery({
    queryKey: ['core-channel-detail', props.currentRow?.id],
    queryFn: async () => {
      if (!props.currentRow) return null
      const result = await getChannel(props.currentRow.id)
      return result.data ?? null
    },
    enabled: props.open && Boolean(props.currentRow?.id),
  })
  const mutation = useChannelMutateForm({
    currentRow: props.currentRow,
    isEditing,
    isMultiKeyChannel: Boolean(props.currentRow?.channel_info?.is_multi_key),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: channelsQueryKeys.lists(),
      })
      props.onOpenChange(false)
    },
  })

  useEffect(() => {
    if (!props.open) return
    if (channelQuery.data) {
      form.reset(transformChannelToFormDefaults(channelQuery.data))
      return
    }
    if (!isEditing) {
      const xingjian = (coreTypesQuery.data || []).find(
        (item) => item.type === CHANNEL_TYPE_XINGJIAN
      )
      form.reset({
        ...CHANNEL_FORM_DEFAULT_VALUES,
        type: CHANNEL_TYPE_XINGJIAN,
        base_url: xingjian?.default_base_url || 'https://nova.miaojiang.ai',
        models: xingjian?.default_models || '',
      })
    }
  }, [channelQuery.data, coreTypesQuery.data, form, isEditing, props.open])

  const selectedType = useWatch({ control: form.control, name: 'type' })
  const selectedCoreType = (coreTypesQuery.data || []).find(
    (item) => item.type === selectedType
  )

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="nocto-admin-modal sm:max-w-[680px] max-h-[88vh] overflow-hidden p-0">
        <DialogHeader className={sideDrawerHeaderClassName()}>
          <DialogTitle>
            {isEditing ? t('Edit Channel') : t('Create Channel')}
          </DialogTitle>
          <DialogDescription>{t('Core / Custom Upstream')}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            className={sideDrawerFormClassName()}
            onSubmit={form.handleSubmit((values) => {
              const keys = String(values.key || '')
                .split('\n')
                .map((item) => item.trim())
                .filter(Boolean)
              mutation.mutate({
                ...values,
                multi_key_mode:
                  keys.length > 1 ? 'multi_to_single' : values.multi_key_mode,
                multi_key_type: values.multi_key_type || 'polling',
              })
            })}
          >
            <div className='grid gap-3'>
              <FormField
                control={form.control}
                name='name'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('Channel name')}</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='type'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('Upstream type')}</FormLabel>
                    <FormControl>
                      <NativeSelect
                        className='w-full'
                        value={String(field.value)}
                        onChange={(event) => {
                          const nextType = Number(event.target.value)
                          field.onChange(nextType)
                          const next = (coreTypesQuery.data || []).find(
                            (item) => item.type === nextType
                          )
                          if (!isEditing && next?.default_base_url) {
                            form.setValue('base_url', next.default_base_url)
                          }
                          if (!isEditing && next?.default_models) {
                            form.setValue('models', next.default_models)
                          }
                        }}
                      >
                        {(coreTypesQuery.data || []).map((item) => (
                          <option key={item.type} value={String(item.type)}>
                            {item.name}
                          </option>
                        ))}
                      </NativeSelect>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='base_url'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('Base URL')}</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder={
                          selectedCoreType?.default_base_url ||
                          'https://nova.miaojiang.ai'
                        }
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='key'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('API Key')}</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        placeholder={
                          isEditing
                            ? t('Leave blank to keep the current key')
                            : t('One API key per line')
                        }
                      />
                    </FormControl>
                    <p className='text-muted-foreground text-xs'>
                      {t(
                        'Enter one key per line to enable native multi-key rotation and per-key failover'
                      )}
                    </p>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='models'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('Upstream capability ID')}</FormLabel>
                    <FormControl>
                      <Textarea {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
                <CollapsibleTrigger
                  render={
                    <Button
                      type='button'
                      variant='outline'
                      className='w-full'
                    />
                  }
                >
                  {t('Advanced Settings')}
                </CollapsibleTrigger>
                <CollapsibleContent className='mt-3 grid gap-3'>
                  <FormField
                    control={form.control}
                    name='model_mapping'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('Model Mapping')}</FormLabel>
                        <FormControl>
                          <Textarea {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name='priority'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('Priority')}</FormLabel>
                        <FormControl>
                          <Input
                            type='number'
                            value={field.value ?? 0}
                            onChange={(event) =>
                              field.onChange(Number(event.target.value) || 0)
                            }
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name='weight'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('Weight')}</FormLabel>
                        <FormControl>
                          <Input
                            type='number'
                            value={field.value ?? 0}
                            onChange={(event) =>
                              field.onChange(Number(event.target.value) || 0)
                            }
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name='remark'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('Remark')}</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CollapsibleContent>
              </Collapsible>
            </div>
            <DialogFooter className={sideDrawerFooterClassName()}>
              <Button
                type='button'
                variant='outline'
                onClick={() => props.onOpenChange(false)}
              >
                {t('Cancel')}
              </Button>
              <Button type='submit' disabled={mutation.isPending}>
                {isEditing ? t('Save') : t('Create Channel')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
