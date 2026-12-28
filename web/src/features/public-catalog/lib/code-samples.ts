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

export type DocsCodeLang = 'curl' | 'python' | 'node' | 'go' | 'java'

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
  return schema.parameters.some((parameter) =>
    parameter.type.toLowerCase().includes('file')
  )
}

export function capabilityCodeSample(
  lang: DocsCodeLang,
  schema: CapabilityDocSchema,
  publicId: string,
  baseUrl: string
): string {
  const path = schema.endpoint.startsWith('/')
    ? schema.endpoint
    : `/${schema.endpoint}`
  const url = `${baseUrl}${path}`
  const method = (schema.method || 'POST').toUpperCase()
  if (capabilityRequiresMultipart(schema)) {
    return multipartCodeSample(lang, schema, publicId, url, method)
  }
  const body = capabilityRequestExample(schema, publicId)
  const json = JSON.stringify(body, null, 2)

  if (lang === 'python') {
    return [
      'import requests',
      '',
      `response = requests.${method.toLowerCase()}(`,
      `    "${url}",`,
      '    headers={',
      '        "Authorization": "Bearer YOUR_API_KEY",',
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
      '    Authorization: "Bearer YOUR_API_KEY",',
      '    "Content-Type": "application/json",',
      '  },',
      `  body: JSON.stringify(${indentJson(json, 2)}),`,
      '})',
      'const data = await response.json()',
      'console.log(data)',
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
  publicId: string
): Array<[string, string]> {
  const fileNames = new Set(multipartFileParams(schema))
  const body = capabilityRequestExample(schema, publicId)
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
  method: string
): string {
  const fields = multipartFormFields(schema, publicId)
  const fileParams = multipartFileParams(schema)
  const fileName = 'sample.mp3'
  const filePath = '/path/to/sample.mp3'

  if (lang === 'python') {
    const dataLines = fields
      .map(([name, value]) => `        ${JSON.stringify(name)}: ${JSON.stringify(value)},`)
      .join('\n')
    const fileLines = fileParams
      .map(
        (name) =>
          `        ${JSON.stringify(name)}: open(${JSON.stringify(fileName)}, "rb"),`
      )
      .join('\n')
    return [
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
      .map(
        (name) =>
          `form.append(${JSON.stringify(name)}, new Blob(["AUDIO_BYTES"]), ${JSON.stringify(fileName)})`
      )
      .join('\n')
    return [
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
      .map(
        (name) =>
          `  part, err := writer.CreateFormFile(${JSON.stringify(name)}, ${JSON.stringify(fileName)})\n  if err != nil {\n    panic(err)\n  }\n  file, err := os.Open(${JSON.stringify(fileName)})\n  if err != nil {\n    panic(err)\n  }\n  if _, err := io.Copy(part, file); err != nil {\n    panic(err)\n  }\n  file.Close()`
      )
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
      .map(
        (name) =>
          `        + "--" + boundary + "\\r\\n"\n        + "Content-Disposition: form-data; name=\\"${name}\\"; filename=\\"${fileName}\\"\\r\\n"\n        + "Content-Type: application/octet-stream\\r\\n\\r\\n"\n        + "AUDIO_BYTES\\r\\n"`
      )
      .join('\n')
    return [
      'import java.net.URI;',
      'import java.net.http.HttpClient;',
      'import java.net.http.HttpRequest;',
      'import java.net.http.HttpResponse;',
      '',
      'public class Request {',
      '  public static void main(String[] args) throws Exception {',
      '    String boundary = "----NoctoFormBoundary";',
      '    String body = ""',
      fieldParts,
      fileParts,
      '        + "--" + boundary + "--\\r\\n";',
      '    HttpRequest request = HttpRequest.newBuilder()',
      `        .uri(URI.create("${url}"))`,
      '        .header("Authorization", "Bearer YOUR_API_KEY")',
      '        .header("Content-Type", "multipart/form-data; boundary=" + boundary)',
      `        .method("${method}", HttpRequest.BodyPublishers.ofString(body))`,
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
    ...fileParams.map(
      (name) => `  --form '${curlQuote(`${name}=@"${filePath}"`)}' \\`
    ),
  ]
  if (formLines.length > 0) {
    formLines[formLines.length - 1] = formLines[formLines.length - 1].replace(
      / \\$/,
      ''
    )
  }
  return [
    `curl --location '${url}' \\`,
    `  --header 'Authorization: Bearer YOUR_API_KEY' \\`,
    ...formLines,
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
