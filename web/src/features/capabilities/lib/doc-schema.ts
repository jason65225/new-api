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
import type { CapabilityI18n } from '../types'

export type DocSchemaParameter = {
  id: string
  name: string
  type: string
  required: boolean
  example: string
  description: string
  description_i18n: CapabilityI18n
  in?: string
  children?: DocSchemaParameter[]
}

export type DocSchemaResponseField = {
  id: string
  name: string
  type: string
  description: string
  description_i18n: CapabilityI18n
}

export type CapabilityDocSchema = {
  endpoint: string
  method: string
  execution_mode: 'sync' | 'async'
  summary: string
  summary_i18n: CapabilityI18n
  notes: string
  notes_i18n: CapabilityI18n
  parameters: DocSchemaParameter[]
  response_fields: DocSchemaResponseField[]
  example_request: string
  example_response: string
  extra: Record<string, unknown>
}

const KNOWN_SCHEMA_KEYS = new Set([
  'endpoint',
  'endpoint_path',
  'method',
  'http_method',
  'execution_mode',
  'is_async',
  'summary',
  'summary_i18n',
  'notes',
  'notes_i18n',
  'parameters',
  'response_fields',
  'example_request',
  'example_response',
  'lifecycle',
])

export function emptyDocSchema(): CapabilityDocSchema {
  return {
    endpoint: '',
    method: 'POST',
    execution_mode: 'sync',
    summary: '',
    summary_i18n: {},
    notes: '',
    notes_i18n: {},
    parameters: [],
    response_fields: [],
    example_request: '',
    example_response: '',
    extra: {},
  }
}

export function parseDocSchema(raw: unknown): {
  schema: CapabilityDocSchema
  error: string
} {
  if (raw == null || raw === '') {
    return { schema: emptyDocSchema(), error: '' }
  }
  let value: unknown = raw
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (!trimmed) return { schema: emptyDocSchema(), error: '' }
    try {
      value = JSON.parse(trimmed) as unknown
    } catch {
      return {
        schema: emptyDocSchema(),
        error: 'Doc schema must be valid JSON',
      }
    }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {
      schema: emptyDocSchema(),
      error: 'Doc schema must be a JSON object',
    }
  }
  return {
    schema: normalizeDocSchema(value as Record<string, unknown>),
    error: '',
  }
}

export function stringifyDocSchema(schema: CapabilityDocSchema): string {
  const payload: Record<string, unknown> = { ...schema.extra }
  if (schema.endpoint) payload.endpoint = schema.endpoint
  if (schema.method) payload.method = schema.method
  payload.execution_mode = schema.execution_mode
  payload.is_async = schema.execution_mode === 'async'
  if (hasLocaleText(schema.summary_i18n) || schema.summary) {
    payload.summary_i18n = compactLocaleMap(schema.summary_i18n, schema.summary)
  }
  if (hasLocaleText(schema.notes_i18n) || schema.notes) {
    payload.notes_i18n = compactLocaleMap(schema.notes_i18n, schema.notes)
  }
  payload.parameters = schema.parameters
    .filter((item) => item.name.trim())
    .map((item) => ({
      id: item.id,
      name: item.name.trim(),
      type: item.type || 'string',
      in: item.in || 'body',
      required: item.required,
      example: item.example || undefined,
      description_i18n: compactLocaleMap(
        item.description_i18n,
        item.description
      ),
      ...(item.children && item.children.length > 0
        ? {
            children: item.children
              .filter((child) => child.name.trim())
              .map((child) => ({
                id: child.id,
                name: child.name.trim(),
                type: child.type || 'string',
                in: child.in || 'body',
                required: child.required,
                example: child.example || undefined,
                description_i18n: compactLocaleMap(
                  child.description_i18n,
                  child.description
                ),
              })),
          }
        : {}),
    }))
  if (schema.response_fields.length > 0) {
    payload.response_fields = schema.response_fields
      .filter((item) => item.name.trim())
      .map((item) => ({
        id: item.id,
        name: item.name.trim(),
        type: item.type || 'string',
        description_i18n: compactLocaleMap(
          item.description_i18n,
          item.description
        ),
      }))
  }
  const requestExample = parseJsonOrText(schema.example_request)
  if (requestExample !== undefined) payload.example_request = requestExample
  const responseExample = parseJsonOrText(schema.example_response)
  if (responseExample !== undefined) payload.example_response = responseExample
  return JSON.stringify(payload, null, 2)
}

export function isDocSchemaEmpty(schema: CapabilityDocSchema): boolean {
  return (
    !schema.endpoint &&
    schema.parameters.length === 0 &&
    schema.response_fields.length === 0 &&
    !schema.example_request &&
    !schema.example_response &&
    !schema.summary &&
    !hasLocaleText(schema.summary_i18n)
  )
}

function normalizeDocSchema(raw: Record<string, unknown>): CapabilityDocSchema {
  const extra: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(raw)) {
    if (!KNOWN_SCHEMA_KEYS.has(key)) extra[key] = value
  }
  if (Array.isArray(raw.lifecycle)) extra.lifecycle = raw.lifecycle

  const parameters = Array.isArray(raw.parameters)
    ? raw.parameters
        .filter((item) => item && typeof item === 'object')
        .map((item) => normalizeParameter(item as Record<string, unknown>))
    : []
  let responseSource: unknown[] = []
  if (Array.isArray(raw.response_fields)) {
    responseSource = raw.response_fields
  } else if (Array.isArray(raw.responses)) {
    responseSource = raw.responses
  }
  const response_fields = responseSource
    .filter((item) => item && typeof item === 'object')
    .map((item) => normalizeResponseField(item as Record<string, unknown>))

  let execution_mode: 'sync' | 'async' = 'sync'
  if (raw.execution_mode === 'async' || raw.is_async === true) {
    execution_mode = 'async'
  }

  return {
    endpoint: stringValue(raw.endpoint) || stringValue(raw.endpoint_path),
    method: (
      stringValue(raw.method) ||
      stringValue(raw.http_method) ||
      'POST'
    ).toUpperCase(),
    execution_mode,
    summary: stringValue(raw.summary),
    summary_i18n: localeMap(raw.summary_i18n, stringValue(raw.summary)),
    notes: stringValue(raw.notes),
    notes_i18n: localeMap(raw.notes_i18n, stringValue(raw.notes)),
    parameters,
    response_fields,
    example_request: stringifyExample(raw.example_request),
    example_response: stringifyExample(raw.example_response),
    extra,
  }
}

function normalizeParameter(raw: Record<string, unknown>): DocSchemaParameter {
  return {
    id: stringValue(raw.id) || crypto.randomUUID(),
    name: stringValue(raw.name),
    type: stringValue(raw.type) || 'string',
    required: raw.required === true,
    example: stringifyExample(raw.example ?? raw.default),
    description: stringValue(raw.description),
    description_i18n: localeMap(
      raw.description_i18n,
      stringValue(raw.description)
    ),
    in: stringValue(raw.in) || 'body',
    children: Array.isArray(raw.children)
      ? raw.children
          .filter((item) => item && typeof item === 'object')
          .map((item) => normalizeParameter(item as Record<string, unknown>))
      : undefined,
  }
}

function normalizeResponseField(
  raw: Record<string, unknown>
): DocSchemaResponseField {
  return {
    id: stringValue(raw.id) || crypto.randomUUID(),
    name: stringValue(raw.name),
    type: stringValue(raw.type) || 'string',
    description: stringValue(raw.description),
    description_i18n: localeMap(
      raw.description_i18n,
      stringValue(raw.description)
    ),
  }
}

function localeMap(raw: unknown, fallback: string): CapabilityI18n {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as CapabilityI18n
  }
  if (fallback) return { en: fallback }
  return {}
}

function compactLocaleMap(
  values: CapabilityI18n,
  fallback: string
): CapabilityI18n {
  const next: CapabilityI18n = { ...values }
  if (fallback && !next.en) next.en = fallback
  return next
}

function hasLocaleText(values: CapabilityI18n): boolean {
  return Object.values(values).some(
    (text) => typeof text === 'string' && text.trim()
  )
}

function stringifyExample(value: unknown): string {
  if (value == null || value === '') return ''
  if (typeof value === 'string') return value
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return ''
  }
}

function parseJsonOrText(value: string): unknown {
  const trimmed = value.trim()
  if (!trimmed) return undefined
  try {
    return JSON.parse(trimmed) as unknown
  } catch {
    return trimmed
  }
}

function stringValue(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}
