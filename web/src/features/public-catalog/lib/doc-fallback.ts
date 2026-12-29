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
import {
  emptyDocSchema,
  isDocSchemaEmpty,
  parseDocSchema,
  type CapabilityDocSchema,
} from '@/features/capabilities/lib/doc-schema'
import type { PublicCapability } from '@/features/capabilities/types'

export function resolveCapabilityDocSchema(
  capability: PublicCapability
): CapabilityDocSchema {
  const parsed = parseDocSchema(capability.doc_schema)
  const schema = parsed.error ? emptyDocSchema() : parsed.schema
  if (!isDocSchemaEmpty(schema) && schema.parameters.length > 0) {
    return fillSchemaDefaults(schema, capability)
  }
  if (isLlmCapability(capability)) {
    return fillSchemaDefaults(llmFallbackSchema(capability), capability)
  }
  return fillSchemaDefaults(toolFallbackSchema(capability, schema), capability)
}

export function isLlmCapability(capability: PublicCapability): boolean {
  if (capability.category === 'llm') return true
  if (capability.protocol_type === 'openai_standard') return true
  return (capability.endpoint_path || '').includes('/chat/completions')
}

function fillSchemaDefaults(
  schema: CapabilityDocSchema,
  capability: PublicCapability
): CapabilityDocSchema {
  return {
    ...schema,
    endpoint:
      schema.endpoint || capability.endpoint_path || '/v1/chat/completions',
    method: (schema.method || capability.http_method || 'POST').toUpperCase(),
    execution_mode:
      schema.execution_mode === 'async' || capability.is_async
        ? 'async'
        : 'sync',
  }
}

function llmFallbackSchema(capability: PublicCapability): CapabilityDocSchema {
  return {
    ...emptyDocSchema(),
    endpoint: '/v1/chat/completions',
    method: 'POST',
    execution_mode: 'sync',
    summary_i18n: {
      en: 'OpenAI-compatible chat completions for this capability.',
      'zh-TW': '此能力的 OpenAI 相容對話補全介面。',
    },
    parameters: [
      {
        id: 'model',
        name: 'model',
        type: 'string',
        required: true,
        example: capability.public_id,
        description: 'Capability public ID',
        description_i18n: {
          en: 'Capability public ID',
          'zh-TW': '能力公開 ID',
        },
        in: 'body',
      },
      {
        id: 'messages',
        name: 'messages',
        type: 'array',
        required: true,
        example: '[{"role":"user","content":"Hello from Nocto"}]',
        description: 'Chat messages',
        description_i18n: {
          en: 'Chat messages',
          'zh-TW': '對話訊息列表',
        },
        in: 'body',
      },
    ],
    response_fields: [
      {
        id: 'id',
        name: 'id',
        type: 'string',
        description: 'Completion ID',
        description_i18n: { en: 'Completion ID', 'zh-TW': '補全 ID' },
      },
      {
        id: 'choices',
        name: 'choices',
        type: 'array',
        description: 'Generated choices',
        description_i18n: { en: 'Generated choices', 'zh-TW': '產生的結果' },
      },
    ],
    example_request: JSON.stringify(
      {
        model: capability.public_id,
        messages: [{ role: 'user', content: 'Hello from Nocto' }],
      },
      null,
      2
    ),
    example_response: JSON.stringify(
      {
        id: 'chatcmpl-example',
        object: 'chat.completion',
        model: capability.public_id,
      },
      null,
      2
    ),
  }
}

function toolFallbackSchema(
  capability: PublicCapability,
  existing: CapabilityDocSchema
): CapabilityDocSchema {
  const endpoint =
    capability.endpoint_path || existing.endpoint || '/v1/videos'
  return {
    ...existing,
    endpoint,
    method: (capability.http_method || existing.method || 'POST').toUpperCase(),
    execution_mode: capability.is_async ? 'async' : 'sync',
    summary_i18n: existing.summary_i18n.en
      ? existing.summary_i18n
      : {
          en: 'Call this capability with a Nocto API key. Billing follows the published unit price.',
          'zh-TW': '使用 Nocto API 金鑰呼叫此能力，費用依公開單價計算。',
        },
    parameters:
      existing.parameters.length > 0
        ? existing.parameters
        : [
            {
              id: 'model',
              name: 'model',
              type: 'string',
              required: true,
              example: capability.public_id,
              description: 'Capability public ID',
              description_i18n: {
                en: 'Capability public ID',
                'zh-TW': '能力公開 ID',
              },
              in: 'body',
            },
            {
              id: 'video_url',
              name: 'video_url',
              type: 'string',
              required: false,
              example: 'https://cdn.example.com/sample.mp4',
              description: 'Source video URL',
              description_i18n: {
                en: 'Source video URL',
                'zh-TW': '來源影片網址',
              },
              in: 'body',
            },
          ],
    example_request:
      existing.example_request ||
      JSON.stringify(
        {
          model: capability.public_id,
          video_url: 'https://cdn.example.com/sample.mp4',
          resolution: '480p',
        },
        null,
        2
      ),
    example_response:
      existing.example_response ||
      JSON.stringify(
        capability.is_async
          ? {
              id: 'task-example',
              status: 'queued',
              model: capability.public_id,
            }
          : { id: 'result-example', model: capability.public_id },
        null,
        2
      ),
  }
}
