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
import fs from 'node:fs/promises'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const catalogDir = path.join(root, 'service/capability/docsdata')
const locales = ['zh-TW', 'zh-CN', 'en', 'es', 'fr', 'ru', 'ja', 'vi']
const failures = []

function fail(message) {
  failures.push(message)
}

function hasAllLocales(map, label) {
  for (const locale of locales) {
    if (!map || typeof map[locale] !== 'string' || !map[locale].trim()) {
      fail(`${label} missing locale ${locale}`)
    }
  }
}

function scanForbidden(text, label) {
  const patterns = [
    [/星鉴|星鑑|xingjian/i, 'upstream name'],
    [/\bxj\//i, 'xj/ prefix'],
    [/\bsku\b/i, 'sku'],
    [/\bnova\b|\bmiaojiang\b|\btitan\b/i, 'upstream host or vendor'],
  ]
  for (const [pattern, name] of patterns) {
    if (pattern.test(text)) fail(`${label} contains forbidden ${name}`)
  }
}

async function loadPlugin() {
  const pluginPath = path.join(root, 'plugins/tasks/xingjian/plugin.js')
  return import(pathToFileURL(pluginPath).href)
}

function decodeVideoExample(plugin, publicId, example) {
  const upstream = {
    'video-watermark-remove': 'xj/video_remove_watermark',
    'video-watermark-remove-audit': 'xj/video_remove_watermark_audit',
    'video-watermark-remove-vsr': 'xj/video_remove_watermark_vsr',
    'video-upscale': 'xj/video_upscale',
    'video-subtitle-render': 'xj/xingjian_subtitle_render',
  }[publicId]
  if (!upstream) return
  plugin.protocols.openai_video.decodeRequest({
    model: publicId,
    upstreamModel: upstream,
    body: { kind: 'json', value: example },
  })
}

function checkPython(code, label) {
  const result = spawnSync('python3', ['-c', 'import ast,sys; ast.parse(sys.stdin.read())'], {
    input: code,
    encoding: 'utf8',
  })
  if (result.status !== 0) {
    fail(`${label} Python syntax: ${result.stderr.trim()}`)
  }
}

const plugin = await loadPlugin()
const files = (await fs.readdir(catalogDir)).filter((name) => name.endsWith('.json'))
if (files.length !== 10) fail(`expected 10 catalog files, found ${files.length}`)

for (const file of files) {
  const raw = await fs.readFile(path.join(catalogDir, file), 'utf8')
  scanForbidden(raw, file)
  const entry = JSON.parse(raw)
  const schema = entry.doc_schema || {}
  hasAllLocales(entry.name_i18n, `${file} name`)
  hasAllLocales(entry.description_i18n, `${file} description`)
  hasAllLocales(schema.summary_i18n, `${file} summary`)
  const notes = schema.notes_i18n
  const notesFilled =
    notes &&
    typeof notes === 'object' &&
    locales.some((locale) => typeof notes[locale] === 'string' && notes[locale].trim())
  if (notesFilled) {
    hasAllLocales(notes, `${file} notes`)
  }
  hasAllLocales(schema.input_limits_i18n, `${file} input limits`)
  for (const parameter of schema.parameters || []) {
    hasAllLocales(parameter.description_i18n, `${file} param ${parameter.name}`)
  }
  for (const field of schema.response_fields || []) {
    hasAllLocales(field.description_i18n, `${file} response ${field.name}`)
  }
  try {
    JSON.stringify(schema.example_request)
    JSON.parse(JSON.stringify(schema.example_request))
  } catch (error) {
    fail(`${file} request example JSON: ${error.message}`)
  }
  try {
    JSON.parse(JSON.stringify(schema.example_response))
  } catch (error) {
    fail(`${file} response example JSON: ${error.message}`)
  }
  const responseText = JSON.stringify(schema.example_response || {})
  if (entry.public_id === 'moderation-multimodal') {
    for (const key of ['flagged', 'categories', 'category_scores', 'summary']) {
      if (!responseText.includes(key)) fail(`${file} response missing ${key}`)
    }
    if (responseText.includes('image_hits') || responseText.includes('reasons')) {
      fail(`${file} response still documents dropped moderation fields`)
    }
  }
  if ((schema.endpoint || '').includes('/v1/videos')) {
    try {
      decodeVideoExample(plugin, entry.public_id, schema.example_request)
    } catch (error) {
      fail(`${file} plugin decode: ${error.message}`)
    }
    if (!responseText.includes('"object":"video"') && !responseText.includes('"object": "video"')) {
      const parsed = schema.example_response
      if (!parsed || parsed.object !== 'video') fail(`${file} response is not a video object`)
    }
  }
  if (entry.public_id === 'image-watermark-remove') {
    const b64 = schema.example_response?.data?.[0]?.b64_json
    if (!b64) fail(`${file} response missing data[0].b64_json`)
  }
}

const localeDir = path.join(root, 'web/src/i18n/locales')
const localeFiles = {
  en: 'en.json',
  'zh-CN': 'zh.json',
  'zh-TW': 'zh-TW.json',
  es: 'es.json',
  fr: 'fr.json',
  ru: 'ru.json',
  ja: 'ja.json',
  vi: 'vi.json',
}
const localeMaps = {}
for (const [locale, file] of Object.entries(localeFiles)) {
  localeMaps[locale] = JSON.parse(await fs.readFile(path.join(localeDir, file), 'utf8')).translation
}

const docsFiles = [
  'web/src/features/public-catalog/api-docs-view.tsx',
  'web/src/features/public-catalog/components/docs-code-panel.tsx',
  'web/src/features/public-catalog/components/docs-example-block.tsx',
  'web/src/features/public-catalog/capability-center-view.tsx',
]
const keyRe = /\bt\(\s*['"]([^'"]+)['"]/g
for (const rel of docsFiles) {
  const source = await fs.readFile(path.join(root, rel), 'utf8')
  const publicCopy = [...source.matchAll(/\bt\(\s*['"]([^'"]+)['"]/g)].map((item) => item[1]).join('\n')
  scanForbidden(publicCopy, rel)
  if (/模型/.test(publicCopy)) fail(`${rel} uses 模型`)
  let match
  while ((match = keyRe.exec(source))) {
    const key = match[1]
    for (const locale of locales) {
      if (!localeMaps[locale][key]) fail(`locale ${locale} missing key: ${key}`)
    }
    const tw = localeMaps['zh-TW'][key] || ''
    if (tw.includes('模型')) fail(`zh-TW copy for "${key}" uses 模型`)
    scanForbidden(tw, `zh-TW:${key}`)
  }
}

const zhTW = JSON.stringify(localeMaps['zh-TW'])
if (zhTW.includes('"Moderation":"審核"') || zhTW.includes('"Moderation": "審核"')) {
  fail('zh-TW Moderation is still 審核; expected 內容審核')
}

const samplePy = `
import requests
response = requests.get("https://example.com", timeout=90)
print(response.json())
`
checkPython(samplePy, 'python smoke')

if (failures.length > 0) {
  console.error(`docs:check failed (${failures.length})`)
  for (const item of failures) console.error(`- ${item}`)
  process.exit(1)
}
console.log('docs:check passed')
