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
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/native-select'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'

import {
  parseDocSchema,
  stringifyDocSchema,
  type CapabilityDocSchema,
  type DocSchemaParameter,
  type DocSchemaResponseField,
} from '../lib/doc-schema'

type CapabilityDocSchemaEditorProps = {
  value: string
  onChange: (value: string) => void
}

export function CapabilityDocSchemaEditor(
  props: CapabilityDocSchemaEditorProps
) {
  const { t } = useTranslation()
  const parsed = useMemo(() => parseDocSchema(props.value), [props.value])
  const [mode, setMode] = useState('visual')
  const [rawError, setRawError] = useState('')

  const updateSchema = (schema: CapabilityDocSchema) => {
    props.onChange(stringifyDocSchema(schema))
    setRawError('')
  }

  return (
    <div className='grid gap-3'>
      <Label>{t('Doc schema')}</Label>
      <Tabs value={mode} onValueChange={setMode}>
        <TabsList>
          <TabsTrigger value='visual'>{t('Visual Editor')}</TabsTrigger>
          <TabsTrigger value='raw'>{t('Raw JSON')}</TabsTrigger>
        </TabsList>
        <TabsContent value='visual'>
          {parsed.error ? (
            <p className='text-destructive text-sm'>{t(parsed.error)}</p>
          ) : (
            <VisualDocSchemaForm
              schema={parsed.schema}
              onChange={updateSchema}
            />
          )}
        </TabsContent>
        <TabsContent value='raw'>
          <Textarea
            value={props.value}
            onChange={(event) => {
              const next = event.target.value
              props.onChange(next)
              setRawError(parseDocSchema(next).error)
            }}
          />
          {rawError || parsed.error ? (
            <p className='text-destructive mt-2 text-sm'>
              {t(rawError || parsed.error)}
            </p>
          ) : null}
        </TabsContent>
      </Tabs>
    </div>
  )
}

function VisualDocSchemaForm(props: {
  schema: CapabilityDocSchema
  onChange: (schema: CapabilityDocSchema) => void
}) {
  const { t } = useTranslation()
  const schema = props.schema
  return (
    <div className='grid gap-3'>
      <Label>{t('Endpoint path')}</Label>
      <Input
        value={schema.endpoint}
        onChange={(event) =>
          props.onChange({ ...schema, endpoint: event.target.value })
        }
      />
      <Label>{t('HTTP method')}</Label>
      <NativeSelect
        className='w-full'
        value={schema.method}
        onChange={(event) =>
          props.onChange({ ...schema, method: event.target.value })
        }
      >
        <option value='POST'>POST</option>
        <option value='GET'>GET</option>
      </NativeSelect>
      <Label>{t('Execution Mode')}</Label>
      <NativeSelect
        className='w-full'
        value={schema.execution_mode}
        onChange={(event) =>
          props.onChange({
            ...schema,
            execution_mode: event.target.value === 'async' ? 'async' : 'sync',
          })
        }
      >
        <option value='sync'>{t('Sync')}</option>
        <option value='async'>{t('Async Task')}</option>
      </NativeSelect>
      <Label>{t('Summary')}</Label>
      <Textarea
        value={schema.summary_i18n.en || schema.summary}
        onChange={(event) =>
          props.onChange({
            ...schema,
            summary: event.target.value,
            summary_i18n: { ...schema.summary_i18n, en: event.target.value },
          })
        }
      />
      <Label>{t('Notes')}</Label>
      <Textarea
        value={schema.notes_i18n.en || schema.notes}
        onChange={(event) =>
          props.onChange({
            ...schema,
            notes: event.target.value,
            notes_i18n: { ...schema.notes_i18n, en: event.target.value },
          })
        }
      />
      <div className='flex items-center justify-between'>
        <Label>{t('Request Parameters')}</Label>
        <Button
          type='button'
          variant='outline'
          onClick={() =>
            props.onChange({
              ...schema,
              parameters: [...schema.parameters, emptyParameter()],
            })
          }
        >
          {t('Add parameter')}
        </Button>
      </div>
      {schema.parameters.map((parameter, index) => (
        <ParameterRow
          key={parameter.id}
          parameter={parameter}
          onChange={(next) => {
            const parameters = [...schema.parameters]
            parameters[index] = next
            props.onChange({ ...schema, parameters })
          }}
          onMove={(direction) => {
            const target = index + direction
            if (target < 0 || target >= schema.parameters.length) return
            const parameters = [...schema.parameters]
            const current = parameters[index]
            parameters[index] = parameters[target]
            parameters[target] = current
            props.onChange({ ...schema, parameters })
          }}
          onDelete={() =>
            props.onChange({
              ...schema,
              parameters: schema.parameters.filter((_, item) => item !== index),
            })
          }
        />
      ))}
      <div className='flex items-center justify-between'>
        <Label>{t('Response Fields')}</Label>
        <Button
          type='button'
          variant='outline'
          onClick={() =>
            props.onChange({
              ...schema,
              response_fields: [
                ...schema.response_fields,
                emptyResponseField(),
              ],
            })
          }
        >
          {t('Add response field')}
        </Button>
      </div>
      {schema.response_fields.map((field, index) => (
        <div key={field.id} className='grid gap-2 rounded-md border p-3'>
          <Input
            value={field.name}
            placeholder={t('Field')}
            onChange={(event) => {
              const response_fields = [...schema.response_fields]
              response_fields[index] = { ...field, name: event.target.value }
              props.onChange({ ...schema, response_fields })
            }}
          />
          <Input
            value={field.type}
            placeholder={t('Type')}
            onChange={(event) => {
              const response_fields = [...schema.response_fields]
              response_fields[index] = { ...field, type: event.target.value }
              props.onChange({ ...schema, response_fields })
            }}
          />
          <Input
            value={field.description_i18n.en || field.description}
            placeholder={t('Description')}
            onChange={(event) => {
              const response_fields = [...schema.response_fields]
              response_fields[index] = {
                ...field,
                description: event.target.value,
                description_i18n: {
                  ...field.description_i18n,
                  en: event.target.value,
                },
              }
              props.onChange({ ...schema, response_fields })
            }}
          />
          <Button
            type='button'
            variant='outline'
            onClick={() =>
              props.onChange({
                ...schema,
                response_fields: schema.response_fields.filter(
                  (_, item) => item !== index
                ),
              })
            }
          >
            {t('Delete')}
          </Button>
        </div>
      ))}
      <Label>{t('Example request')}</Label>
      <Textarea
        value={schema.example_request}
        onChange={(event) =>
          props.onChange({ ...schema, example_request: event.target.value })
        }
      />
      <Label>{t('Example response')}</Label>
      <Textarea
        value={schema.example_response}
        onChange={(event) =>
          props.onChange({ ...schema, example_response: event.target.value })
        }
      />
    </div>
  )
}

function ParameterRow(props: {
  parameter: DocSchemaParameter
  onChange: (parameter: DocSchemaParameter) => void
  onMove: (direction: number) => void
  onDelete: () => void
}) {
  const { t } = useTranslation()
  return (
    <div className='grid gap-2 rounded-md border p-3'>
      <Input
        value={props.parameter.name}
        placeholder={t('Field')}
        onChange={(event) =>
          props.onChange({ ...props.parameter, name: event.target.value })
        }
      />
      <Input
        value={props.parameter.type}
        placeholder={t('Type')}
        onChange={(event) =>
          props.onChange({ ...props.parameter, type: event.target.value })
        }
      />
      <div className='flex items-center justify-between'>
        <Label>{t('Required')}</Label>
        <Switch
          checked={props.parameter.required}
          onCheckedChange={(checked) =>
            props.onChange({ ...props.parameter, required: checked })
          }
        />
      </div>
      <Input
        value={props.parameter.example}
        placeholder={t('Default / Example')}
        onChange={(event) =>
          props.onChange({ ...props.parameter, example: event.target.value })
        }
      />
      <Input
        value={
          props.parameter.description_i18n.en || props.parameter.description
        }
        placeholder={t('Description')}
        onChange={(event) =>
          props.onChange({
            ...props.parameter,
            description: event.target.value,
            description_i18n: {
              ...props.parameter.description_i18n,
              en: event.target.value,
            },
          })
        }
      />
      <div className='flex gap-2'>
        <Button
          type='button'
          variant='outline'
          onClick={() => props.onMove(-1)}
        >
          {t('Move up')}
        </Button>
        <Button type='button' variant='outline' onClick={() => props.onMove(1)}>
          {t('Move down')}
        </Button>
        <Button type='button' variant='outline' onClick={props.onDelete}>
          {t('Delete')}
        </Button>
      </div>
    </div>
  )
}

function emptyParameter(): DocSchemaParameter {
  return {
    id: crypto.randomUUID(),
    name: '',
    type: 'string',
    required: false,
    example: '',
    description: '',
    description_i18n: {},
    in: 'body',
  }
}

function emptyResponseField(): DocSchemaResponseField {
  return {
    id: crypto.randomUUID(),
    name: '',
    type: 'string',
    description: '',
    description_i18n: {},
  }
}
