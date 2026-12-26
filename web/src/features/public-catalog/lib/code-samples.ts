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
import type { CapabilityDocSchema } from '@/features/capabilities/lib/doc-schema'

export const NOCTO_API_BASE_URL = 'https://run.noctoapi.com'
export type DocsCodeLang = 'curl' | 'python' | 'node'

export function capabilityRequestExample(
  schema: CapabilityDocSchema,
  publicId: string
): Record<string, unknown> {
  const parsed = parseExampleObject(schema.example_request)
  if (parsed) {
    return { ...parsed, model: publicId }
  }
  const body: Record<string, unknown> = { model: publicId }
  for (const parameter of schema.parameters) {
    if (parameter.name === 'model') continue
    if (parameter.example) {
      body[parameter.name] = parseExampleValue(parameter.example)
      continue
    }
    if (parameter.name === 'messages') {
      body.messages = [{ role: 'user', content: 'Hello from Nocto' }]
      continue
    }
    if (parameter.required) {
      body[parameter.name] = placeholderFor(parameter.name)
    }
  }
  return body
}

export function capabilityCodeSample(
  lang: DocsCodeLang,
  schema: CapabilityDocSchema,
  publicId: string
): string {
  const path = schema.endpoint.startsWith('/')
    ? schema.endpoint
    : `/${schema.endpoint}`
  const url = `${NOCTO_API_BASE_URL}${path}`
  const method = (schema.method || 'POST').toUpperCase()
  const body = capabilityRequestExample(schema, publicId)
  const json = JSON.stringify(body, null, 2)

  if (lang === 'python') {
    return [
      'import requests',
      '',
      `response = requests.${method.toLowerCase()}(`,
      `    "${url}",`,
      '    headers={',
      '        "Authorization": "Bearer YOUR_NOCTO_API_KEY",',
      '        "Content-Type": "application/json",',
      '    },',
      `    json=${indentJson(json, 4)},`,
      ')',
      'print(response.json())',
    ].join('\n')
  }

  if (lang === 'node') {
    return [
      `const response = await fetch("${url}", {`,
      `  method: "${method}",`,
      '  headers: {',
      '    Authorization: "Bearer YOUR_NOCTO_API_KEY",',
      '    "Content-Type": "application/json",',
      '  },',
      `  body: JSON.stringify(${indentJson(json, 2)}),`,
      '})',
      'const data = await response.json()',
      'console.log(data)',
    ].join('\n')
  }

  return [
    `curl --location '${url}' \\`,
    `  --header 'Authorization: Bearer YOUR_NOCTO_API_KEY' \\`,
    `  --header 'Content-Type: application/json' \\`,
    `  --data '${json.replaceAll("'", "'\\''")}'`,
  ].join('\n')
}

function parseExampleObject(raw: string): Record<string, unknown> | null {
  if (!raw.trim()) return null
  try {
    const parsed = JSON.parse(raw) as unknown
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
  } catch {
    return null
  }
  return null
}

function parseExampleValue(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return raw
  }
}

function placeholderFor(name: string): string {
  if (name.includes('url')) return 'https://example.com/input.mp4'
  if (name.includes('file')) return 'https://example.com/input.mp4'
  return `YOUR_${name.toUpperCase()}`
}

function indentJson(json: string, spaces: number): string {
  const pad = ' '.repeat(spaces)
  return json
    .split('\n')
    .map((line, index) => (index === 0 ? line : `${pad}${line}`))
    .join('\n')
}
