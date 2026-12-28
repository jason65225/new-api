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
import { describe, expect, test } from 'vitest'

import { parseDocSchema, stringifyDocSchema } from '../doc-schema'

describe('capability doc schema', () => {
  test('keeps legacy endpoint and parameter fields when round-tripping stored JSON', () => {
    const raw = JSON.stringify({
      endpoint: '/v1/moderations',
      parameters: [
        {
          name: 'model',
          in: 'body',
          required: true,
          description_i18n: {
            en: 'Capability public ID',
            'zh-TW': '能力公開 ID',
          },
        },
      ],
      example_request: { model: 'moderation-multimodal', input: 'example' },
      lifecycle: ['POST /v1/videos'],
    })
    const parsed = parseDocSchema(raw)
    expect(parsed.error).toBe('')
    expect(parsed.schema.endpoint).toBe('/v1/moderations')
    expect(parsed.schema.parameters[0]?.name).toBe('model')
    const encoded = JSON.parse(stringifyDocSchema(parsed.schema)) as {
      endpoint: string
      lifecycle: string[]
      parameters: { name: string }[]
    }
    expect(encoded.endpoint).toBe('/v1/moderations')
    expect(encoded.parameters[0]?.name).toBe('model')
    expect(encoded.lifecycle).toEqual(['POST /v1/videos'])
  })

  test('reports invalid JSON without throwing', () => {
    expect(parseDocSchema('{').error).toBe('Doc schema must be valid JSON')
  })
})
