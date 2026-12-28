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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Dialog } from '@/components/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'

import { CAPABILITY_PUBLIC_LOCALES } from '../lib/i18n-fields'
import type { CapabilityI18n } from '../types'

const LOCALE_LABELS: Record<
  (typeof CAPABILITY_PUBLIC_LOCALES)[number],
  string
> = {
  'zh-TW': '繁體中文',
  en: 'English',
  es: 'Español',
  fr: 'Français',
  ru: 'Русский',
  ja: '日本語',
  vi: 'Tiếng Việt',
}

type CapabilityI18nModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  names: CapabilityI18n
  descriptions: CapabilityI18n
  onSave: (next: {
    names: CapabilityI18n
    descriptions: CapabilityI18n
  }) => void
}

export function CapabilityI18nModal(props: CapabilityI18nModalProps) {
  const { t } = useTranslation()
  const [names, setNames] = useState(props.names)
  const [descriptions, setDescriptions] = useState(props.descriptions)

  return (
    <Dialog
      open={props.open}
      onOpenChange={(open) => {
        if (open) {
          setNames(props.names)
          setDescriptions(props.descriptions)
        }
        props.onOpenChange(open)
      }}
      title={t('Multilingual Config (6 languages)')}
      description={t('Edit the public name and description for each language')}
      footer={
        <>
          <Button variant='outline' onClick={() => props.onOpenChange(false)}>
            {t('Cancel')}
          </Button>
          <Button
            onClick={() => {
              props.onSave({ names, descriptions })
              props.onOpenChange(false)
            }}
          >
            {t('Save')}
          </Button>
        </>
      }
    >
      <Tabs defaultValue='zh-TW'>
        <TabsList className='flex h-auto w-full flex-wrap'>
          {CAPABILITY_PUBLIC_LOCALES.map((locale) => (
            <TabsTrigger key={locale} value={locale}>
              {LOCALE_LABELS[locale]}
            </TabsTrigger>
          ))}
        </TabsList>
        {CAPABILITY_PUBLIC_LOCALES.map((locale) => (
          <TabsContent key={locale} value={locale} className='grid gap-3 pt-3'>
            <Label>{t('Name')}</Label>
            <Input
              value={names[locale] || ''}
              onChange={(event) =>
                setNames((prev) => ({ ...prev, [locale]: event.target.value }))
              }
            />
            <Label>{t('Description')}</Label>
            <Textarea
              value={descriptions[locale] || ''}
              onChange={(event) =>
                setDescriptions((prev) => ({
                  ...prev,
                  [locale]: event.target.value,
                }))
              }
            />
          </TabsContent>
        ))}
      </Tabs>
    </Dialog>
  )
}
