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
import type { PublicCapability } from '@/features/capabilities/types'

import { parseSkuPrices } from './billing'
import {
  PUBLIC_API_KEY_PLACEHOLDER,
  SAMPLE_IMAGE_URL,
  SAMPLE_VIDEO_URL,
  defaultResolutionForCapability,
  imageWatermarkRequest,
  localizedExampleText,
  pythonJsonLiteral,
  sampleFileForField,
} from './public-examples'

export type DocsCodeLang = 'curl' | 'python' | 'node' | 'go' | 'java'

export function capabilityRequestExample(
  schema: CapabilityDocSchema,
  publicId: string,
  capability?: PublicCapability,
  language?: string
): Record<string, unknown> {
  const parsed = parseExampleObject(schema.example_request)
  if (parsed) {
    return normalizeCapabilityExample(
      { ...parsed, model: publicId },
      schema,
      capability,
      language
    )
  }
  const body: Record<string, unknown> = { model: publicId }
  for (const parameter of schema.parameters) {
    if (parameter.name === 'model') continue
    if (parameter.example) {
      body[parameter.name] = parseExampleValue(parameter.example)
      continue
    }
    if (parameter.name === 'video_url') {
      body.video_url = SAMPLE_VIDEO_URL
      continue
    }
    if (parameter.name === 'image_url') {
      body.image_url = SAMPLE_IMAGE_URL
      continue
    }
    if (parameter.name === 'resolution') {
      const resolution = defaultResolutionForCapability({
        publicId,
        category: capability?.category,
        endpoint: schema.endpoint,
        resolutions: capabilityResolutions(capability),
      })
      if (resolution) body.resolution = resolution
      continue
    }
    if (parameter.name === 'messages') {
      body.messages = [
        { role: 'user', content: localizedExampleText(language, 'hello') },
      ]
      continue
    }
    if (parameter.name === 'input') {
      body.input = localizedExampleText(language, 'weather')
      continue
    }
    if (parameter.required) {
      body[parameter.name] = placeholderFor(parameter.name)
    }
  }
  return normalizeCapabilityExample(body, schema, capability, language)
}

export function capabilityRequiresMultipart(
  schema: CapabilityDocSchema
): boolean {
  const endpoint = schema.endpoint.startsWith('/')
    ? schema.endpoint
    : `/${schema.endpoint}`
  if (
    endpoint === '/v1/audio/transcriptions' ||
    endpoint === '/v1/audio/subtitles'
  ) {
    return true
  }
  const hasImageUrl = schema.parameters.some(
    (parameter) => parameter.name === 'image_url'
  )
  if (endpoint === '/v1/images/edits' && hasImageUrl) {
    return false
  }
  return schema.parameters.some((parameter) =>
    parameter.type.toLowerCase().includes('file')
  )
}

export function capabilityCodeSample(
  lang: DocsCodeLang,
  schema: CapabilityDocSchema,
  publicId: string,
  baseUrl: string,
  capability?: PublicCapability,
  language?: string,
  forceMultipart?: boolean
): string {
  const path = schema.endpoint.startsWith('/')
    ? schema.endpoint
    : `/${schema.endpoint}`
  const url = `${baseUrl}${path}`
  const method = (schema.method || 'POST').toUpperCase()
  if (forceMultipart || capabilityRequiresMultipart(schema)) {
    return multipartCodeSample(
      lang,
      schema,
      publicId,
      url,
      method,
      capability,
      language
    )
  }
  const body = capabilityRequestExample(schema, publicId, capability, language)
  const json = JSON.stringify(body, null, 2)

  if (lang === 'python') {
    return [
      '# pip install requests',
      'import requests',
      '',
      `response = requests.${method.toLowerCase()}(`,
      `    "${url}",`,
      '    headers={',
      `        "Authorization": "Bearer ${PUBLIC_API_KEY_PLACEHOLDER}",`,
      '        "Content-Type": "application/json",',
      '    },',
      `    json=${pythonJsonLiteral(body, 4)},`,
      '    timeout=90,',
      ')',
      'payload = response.json()',
      'print(payload)',
      pythonResultHint(schema.endpoint),
    ].join('\n')
  }

  if (lang === 'node') {
    return [
      `const response = await fetch("${url}", {`,
      `  method: "${method}",`,
      '  headers: {',
      `    Authorization: "Bearer ${PUBLIC_API_KEY_PLACEHOLDER}",`,
      '    "Content-Type": "application/json",',
      '  },',
      `  body: JSON.stringify(${indentJson(json, 2)}),`,
      '})',
      'const data = await response.json()',
      'console.log(data)',
      nodeResultHint(schema.endpoint),
    ].join('\n')
  }

  if (lang === 'go') {
    return [
      'package main',
      '',
      'import (',
      '  "bytes"',
      '  "fmt"',
      '  "io"',
      '  "net/http"',
      ')',
      '',
      'func main() {',
      `  body := []byte(\`${json.replaceAll('`', '')}\`)`,
      `  req, err := http.NewRequest("${method}", "${url}", bytes.NewBuffer(body))`,
      '  if err != nil {',
      '    panic(err)',
      '  }',
      '  req.Header.Set("Authorization", "Bearer YOUR_API_KEY")',
      '  req.Header.Set("Content-Type", "application/json")',
      '  resp, err := http.DefaultClient.Do(req)',
      '  if err != nil {',
      '    panic(err)',
      '  }',
      '  defer resp.Body.Close()',
      '  data, _ := io.ReadAll(resp.Body)',
      '  fmt.Println(string(data))',
      '}',
    ].join('\n')
  }

  if (lang === 'java') {
    return [
      'import java.net.URI;',
      'import java.net.http.HttpClient;',
      'import java.net.http.HttpRequest;',
      'import java.net.http.HttpResponse;',
      '',
      'public class Request {',
      '  public static void main(String[] args) throws Exception {',
      '    String body = """',
      indentJson(json, 6),
      '      """;',
      '    HttpRequest request = HttpRequest.newBuilder()',
      `        .uri(URI.create("${url}"))`,
      '        .header("Authorization", "Bearer YOUR_API_KEY")',
      '        .header("Content-Type", "application/json")',
      `        .${method === 'GET' ? 'GET()' : `method("${method}", HttpRequest.BodyPublishers.ofString(body))`}`,
      '        .build();',
      '    HttpResponse<String> response = HttpClient.newHttpClient()',
      '        .send(request, HttpResponse.BodyHandlers.ofString());',
      '    System.out.println(response.body());',
      '  }',
      '}',
    ].join('\n')
  }

  return [
    `curl --location '${url}' \\`,
    `  --header 'Authorization: Bearer YOUR_API_KEY' \\`,
    `  --header 'Content-Type: application/json' \\`,
    `  --data '${json.replaceAll("'", "'\\''")}'`,
  ].join('\n')
}

function multipartFileParams(schema: CapabilityDocSchema): string[] {
  const names = schema.parameters
    .filter((parameter) => parameter.type.toLowerCase().includes('file'))
    .map((parameter) => parameter.name)
    .filter((name) => name && name !== 'model')
  if (names.length > 0) return names
  return ['file']
}

function multipartFormFields(
  schema: CapabilityDocSchema,
  publicId: string,
  capability?: PublicCapability,
  language?: string
): Array<[string, string]> {
  const fileNames = new Set(multipartFileParams(schema))
  const body = capabilityRequestExample(schema, publicId, capability, language)
  const fields: Array<[string, string]> = []
  for (const [name, value] of Object.entries(body)) {
    if (fileNames.has(name)) continue
    fields.push([name, formFieldValue(value)])
  }
  if (!fields.some(([name]) => name === 'model')) {
    fields.unshift(['model', publicId])
  }
  return fields
}

function formFieldValue(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  if (value == null) return ''
  return JSON.stringify(value)
}

function curlQuote(value: string): string {
  return value.replaceAll("'", "'\\''")
}

function multipartCodeSample(
  lang: DocsCodeLang,
  schema: CapabilityDocSchema,
  publicId: string,
  url: string,
  method: string,
  capability?: PublicCapability,
  language?: string
): string {
  const fields = multipartFormFields(schema, publicId, capability, language)
  const fileParams = multipartFileParams(schema)
  const sampleFor = (name: string) =>
    sampleFileForField(name, schema.endpoint, publicId)

  if (lang === 'python') {
    const dataLines = fields
      .map(
        ([name, value]) =>
          `        ${JSON.stringify(name)}: ${JSON.stringify(value)},`
      )
      .join('\n')
    const fileLines = fileParams
      .map((name) => {
        const sample = sampleFor(name)
        return `        ${JSON.stringify(name)}: open(${JSON.stringify(sample.fileName)}, "rb"),`
      })
      .join('\n')
    return [
      '# pip install requests',
      'import requests',
      '',
      `response = requests.${method.toLowerCase()}(`,
      `    "${url}",`,
      '    headers={"Authorization": "Bearer YOUR_API_KEY"},',
      '    data={',
      dataLines,
      '    },',
      '    files={',
      fileLines,
      '    },',
      '    timeout=90,',
      ')',
      'print(response.json())',
    ].join('\n')
  }

  if (lang === 'node') {
    const appendFields = fields
      .map(
        ([name, value]) =>
          `form.append(${JSON.stringify(name)}, ${JSON.stringify(value)})`
      )
      .join('\n')
    const appendFiles = fileParams
      .map((name) => {
        const sample = sampleFor(name)
        return `form.append(${JSON.stringify(name)}, new Blob([fs.readFileSync(${JSON.stringify(sample.fileName)})]), ${JSON.stringify(sample.fileName)})`
      })
      .join('\n')
    return [
      'import fs from "node:fs"',
      '',
      'const form = new FormData()',
      appendFields,
      appendFiles,
      `const response = await fetch("${url}", {`,
      `  method: "${method}",`,
      '  headers: { Authorization: "Bearer YOUR_API_KEY" },',
      '  body: form,',
      '})',
      'const data = await response.json()',
      'console.log(data)',
    ].join('\n')
  }

  if (lang === 'go') {
    const writeFields = fields
      .map(
        ([name, value]) =>
          `  if err := writer.WriteField(${JSON.stringify(name)}, ${JSON.stringify(value)}); err != nil {\n    panic(err)\n  }`
      )
      .join('\n')
    const writeFiles = fileParams
      .map((name) => {
        const sample = sampleFor(name)
        return `  part, err := writer.CreateFormFile(${JSON.stringify(name)}, ${JSON.stringify(sample.fileName)})\n  if err != nil {\n    panic(err)\n  }\n  file, err := os.Open(${JSON.stringify(sample.fileName)})\n  if err != nil {\n    panic(err)\n  }\n  if _, err := io.Copy(part, file); err != nil {\n    panic(err)\n  }\n  file.Close()`
      })
      .join('\n')
    return [
      'package main',
      '',
      'import (',
      '  "bytes"',
      '  "fmt"',
      '  "io"',
      '  "mime/multipart"',
      '  "net/http"',
      '  "os"',
      ')',
      '',
      'func main() {',
      '  var body bytes.Buffer',
      '  writer := multipart.NewWriter(&body)',
      writeFields,
      writeFiles,
      '  if err := writer.Close(); err != nil {',
      '    panic(err)',
      '  }',
      `  req, err := http.NewRequest("${method}", "${url}", &body)`,
      '  if err != nil {',
      '    panic(err)',
      '  }',
      '  req.Header.Set("Authorization", "Bearer YOUR_API_KEY")',
      '  req.Header.Set("Content-Type", writer.FormDataContentType())',
      '  resp, err := http.DefaultClient.Do(req)',
      '  if err != nil {',
      '    panic(err)',
      '  }',
      '  defer resp.Body.Close()',
      '  data, _ := io.ReadAll(resp.Body)',
      '  fmt.Println(string(data))',
      '}',
    ].join('\n')
  }

  if (lang === 'java') {
    const fieldParts = fields
      .map(
        ([name, value]) =>
          `        + "--" + boundary + "\\r\\n"\n        + "Content-Disposition: form-data; name=\\"${name}\\"\\r\\n\\r\\n"\n        + ${JSON.stringify(value)} + "\\r\\n"`
      )
      .join('\n')
    const fileParts = fileParams
      .map((name) => {
        const sample = sampleFor(name)
        return `        + "--" + boundary + "\\r\\n"\n        + "Content-Disposition: form-data; name=\\"${name}\\"; filename=\\"${sample.fileName}\\"\\r\\n"\n        + "Content-Type: application/octet-stream\\r\\n\\r\\n"\n        + "${sample.blobHint}\\r\\n"`
      })
      .join('\n')
    const fileReads = fileParams
      .map((name) => {
        const sample = sampleFor(name)
        return `    byte[] ${javaIdent(name)}Bytes = Files.readAllBytes(Path.of(${JSON.stringify(sample.fileName)}));`
      })
      .join('\n')
    const fileWrites = fileParams
      .map((name) => {
        const sample = sampleFor(name)
        return [
          '    out.write(("--" + boundary + "\\r\\n").getBytes(StandardCharsets.UTF_8));',
          `    out.write(("Content-Disposition: form-data; name=\\"${name}\\"; filename=\\"${sample.fileName}\\"\\r\\n").getBytes(StandardCharsets.UTF_8));`,
          '    out.write("Content-Type: application/octet-stream\\r\\n\\r\\n".getBytes(StandardCharsets.UTF_8));',
          `    out.write(${javaIdent(name)}Bytes);`,
          '    out.write("\\r\\n".getBytes(StandardCharsets.UTF_8));',
        ].join('\n')
      })
      .join('\n')
    const fieldWrites = fields
      .map(
        ([name, value]) =>
          `    out.write(("--" + boundary + "\\r\\n").getBytes(StandardCharsets.UTF_8));\n    out.write(("Content-Disposition: form-data; name=\\"${name}\\"\\r\\n\\r\\n").getBytes(StandardCharsets.UTF_8));\n    out.write(${JSON.stringify(value)}.getBytes(StandardCharsets.UTF_8));\n    out.write("\\r\\n".getBytes(StandardCharsets.UTF_8));`
      )
      .join('\n')
    return [
      'import java.net.URI;',
      'import java.net.http.HttpClient;',
      'import java.net.http.HttpRequest;',
      'import java.net.http.HttpResponse;',
      'import java.nio.charset.StandardCharsets;',
      'import java.nio.file.Files;',
      'import java.nio.file.Path;',
      'import java.io.ByteArrayOutputStream;',
      '',
      'public class Request {',
      '  public static void main(String[] args) throws Exception {',
      '    String boundary = "----NoctoFormBoundary";',
      fileReads,
      '    ByteArrayOutputStream out = new ByteArrayOutputStream();',
      fieldWrites,
      fileWrites,
      '    out.write(("--" + boundary + "--\\r\\n").getBytes(StandardCharsets.UTF_8));',
      '    HttpRequest request = HttpRequest.newBuilder()',
      `        .uri(URI.create("${url}"))`,
      '        .header("Authorization", "Bearer YOUR_API_KEY")',
      '        .header("Content-Type", "multipart/form-data; boundary=" + boundary)',
      `        .method("${method}", HttpRequest.BodyPublishers.ofByteArray(out.toByteArray()))`,
      '        .build();',
      '    HttpResponse<String> response = HttpClient.newHttpClient()',
      '        .send(request, HttpResponse.BodyHandlers.ofString());',
      '    System.out.println(response.body());',
      '  }',
      '}',
    ].join('\n')
  }

  const formLines = [
    ...fields.map(
      ([name, value]) => `  --form '${curlQuote(`${name}="${value}"`)}' \\`
    ),
    ...fileParams.map((name) => {
      const sample = sampleFor(name)
      return `  --form '${curlQuote(`${name}=@"${sample.filePath}"`)}' \\`
    }),
  ]
  if (formLines.length > 0) {
    const lastIndex = formLines.length - 1
    formLines[lastIndex] = formLines[lastIndex].replace(/ \\$/, '')
  }
  return [
    `curl --location '${url}' \\`,
    `  --header 'Authorization: Bearer YOUR_API_KEY' \\`,
    ...formLines,
  ].join('\n')
}

function capabilityResolutions(capability?: PublicCapability): string[] {
  if (!capability) return []
  const skuPrices = parseSkuPrices(capability.sku_prices)
  if (skuPrices.length > 0) return skuPrices.map((sku) => sku.value)
  return (capability.tiers || []).map((tier) => tier.value).filter(Boolean)
}

const VIDEO_TOP_LEVEL_FIELDS = new Set([
  'model',
  'prompt',
  'video_url',
  'resolution',
  'seconds',
  'duration',
  'sku',
  'input',
])

function parsePromptObject(
  value: unknown
): Record<string, unknown> | string | null {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
  if (typeof value !== 'string') return null
  const prompt = value.trim()
  if (!prompt) return null
  if (prompt.startsWith('{')) {
    try {
      const parsed = JSON.parse(prompt) as unknown
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>
      }
    } catch {
      return null
    }
  }
  if (prompt.startsWith('http://') || prompt.startsWith('https://')) {
    return prompt
  }
  return null
}

function normalizeVideoPrompt(next: Record<string, unknown>) {
  const parsed = parsePromptObject(next.prompt)
  const promptFields: Record<string, unknown> = {}
  if (typeof parsed === 'string') {
    if (next.video_url == null) next.video_url = parsed
  } else if (parsed) {
    Object.assign(promptFields, parsed)
  }

  for (const [key, value] of Object.entries(next)) {
    if (VIDEO_TOP_LEVEL_FIELDS.has(key)) continue
    if (promptFields[key] == null) promptFields[key] = value
    delete next[key]
  }

  if (typeof promptFields.video_url === 'string' && next.video_url == null) {
    next.video_url = promptFields.video_url
  }
  if (typeof promptFields.resolution === 'string' && next.resolution == null) {
    next.resolution = promptFields.resolution
  }
  delete promptFields.resolution
  delete promptFields.video_url

  if (Object.keys(promptFields).length === 0) {
    delete next.prompt
    return
  }
  next.prompt = promptFields
}

function isHelloSampleText(value: string): boolean {
  const text = value.trim()
  if (
    text === 'Hello from Nocto' ||
    text === '你好，欢迎使用 Nocto。' ||
    text === '你好，歡迎使用 Nocto。'
  ) {
    return true
  }
  if (/灵枭|靈梟|霊梟|lingxiao/i.test(text)) return true
  return /你好[，,]/.test(text) && /欢迎使用/.test(text)
}

function parseStructuredJson(value: string): unknown | null {
  const text = value.trim()
  if (!text.startsWith('{') && !text.startsWith('[')) return null
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

function replaceSampleText(value: string, language?: string): string {
  if (isHelloSampleText(value)) {
    return localizedExampleText(language, 'hello')
  }
  if (
    value === '今天天气不错' ||
    value === '今天天氣不錯' ||
    value === 'example' ||
    value === 'The weather is nice today.'
  ) {
    return localizedExampleText(language, 'weather')
  }
  return value
}

function normalizeExampleText(
  value: unknown,
  language?: string,
  structured = false,
  fieldName?: string
): unknown {
  if (typeof value === 'string') {
    const parsed = parseStructuredJson(value)
    if (parsed !== null) {
      return JSON.stringify(
        normalizeExampleText(parsed, language, true, fieldName)
      )
    }
    if (structured && fieldName !== 'text' && fieldName !== 'cue') {
      return value
    }
    return replaceSampleText(value, language)
  }
  if (Array.isArray(value)) {
    return value.map((item) =>
      normalizeExampleText(item, language, structured, fieldName)
    )
  }
  if (value && typeof value === 'object') {
    const next: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(
      value as Record<string, unknown>
    )) {
      next[key] = normalizeExampleText(item, language, structured, key)
    }
    return next
  }
  return value
}

function normalizeCapabilityExample(
  body: Record<string, unknown>,
  schema: CapabilityDocSchema,
  capability?: PublicCapability,
  language?: string
): Record<string, unknown> {
  const next = normalizeExampleText({ ...body }, language) as Record<
    string,
    unknown
  >
  const endpoint = (schema.endpoint || '').trim()
  if (endpoint === '/v1/videos' || endpoint.startsWith('/v1/videos/')) {
    if (typeof next.sku === 'string' && next.resolution == null) {
      next.resolution = next.sku
    }
    delete next.sku
    const input = next.input
    if (input && typeof input === 'object' && !Array.isArray(input)) {
      const videoUrl = (input as Record<string, unknown>).video_url
      if (typeof videoUrl === 'string' && next.video_url == null) {
        next.video_url = videoUrl
      }
    }
    delete next.input
    normalizeVideoPrompt(next)
    if (next.video_url == null) {
      next.video_url = SAMPLE_VIDEO_URL
    }
    const resolution = defaultResolutionForCapability({
      publicId: String(next.model || capability?.public_id || ''),
      category: capability?.category,
      endpoint,
      resolutions: capabilityResolutions(capability),
    })
    if (resolution) {
      next.resolution = resolution
    } else {
      delete next.resolution
    }
  }
  if (endpoint === '/v1/images/edits' || endpoint.includes('watermark')) {
    if (endpoint.includes('image') || endpoint === '/v1/images/edits') {
      delete next.image
      delete next.file
      if (typeof next.image_url !== 'string' || !next.image_url.trim()) {
        Object.assign(next, imageWatermarkRequest(String(next.model || '')))
      }
    }
  }
  if (endpoint === '/v1/moderations' && typeof next.input === 'string') {
    next.input = localizedExampleText(language, 'weather')
  }
  return next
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
  if (name.includes('image')) return SAMPLE_IMAGE_URL
  if (name.includes('url')) return SAMPLE_VIDEO_URL
  if (name.includes('file')) return SAMPLE_VIDEO_URL
  return `YOUR_${name.toUpperCase()}`
}

function pythonResultHint(endpoint: string): string {
  if (endpoint === '/v1/images/edits') {
    return [
      'import base64',
      'open("result.png", "wb").write(base64.b64decode(payload["data"][0]["b64_json"]))',
    ].join('\n')
  }
  if (endpoint === '/v1/chat/completions') {
    return [
      'import json',
      'translated = json.loads(payload["choices"][0]["message"]["content"])',
      'print(translated)',
    ].join('\n')
  }
  return ''
}

function nodeResultHint(endpoint: string): string {
  if (endpoint === '/v1/images/edits') {
    return [
      'import fs from "node:fs"',
      'fs.writeFileSync("result.png", Buffer.from(data.data[0].b64_json, "base64"))',
    ].join('\n')
  }
  if (endpoint === '/v1/chat/completions') {
    return 'console.log(JSON.parse(data.choices[0].message.content))'
  }
  return ''
}

function javaIdent(name: string): string {
  return name.replaceAll(/[^A-Za-z0-9]/g, '_')
}

function indentJson(json: string, spaces: number): string {
  const pad = ' '.repeat(spaces)
  return json
    .split('\n')
    .map((line, index) => (index === 0 ? line : `${pad}${line}`))
    .join('\n')
}
