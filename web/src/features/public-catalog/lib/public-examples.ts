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
export const PUBLIC_API_KEY_PLACEHOLDER = 'YOUR_API_KEY'
export const DEFAULT_VIDEO_RESOLUTION = '480p'
export const SAMPLE_VIDEO_URL = 'https://cdn.example.com/sample.mp4'
export const SAMPLE_IMAGE_URL = 'https://cdn.example.com/sample.png'
export const SAMPLE_AUDIO_FILE = 'sample.mp3'
export const SAMPLE_IMAGE_FILE = 'sample.png'
export const SAMPLE_VIDEO_FILE = 'sample.mp4'

export const VIDEO_WATERMARK_CAPABILITY_ID = 'video-watermark-remove'
export const IMAGE_WATERMARK_CAPABILITY_ID = 'image-watermark-remove'
export const MODERATION_CAPABILITY_ID = 'moderation-multimodal'

const RESOLUTION_ORDER = ['480p', '720p', '1080p', '1440p', '2160p']

export function trimApiBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, '')
}

export function videoWatermarkRequest(
  publicId = VIDEO_WATERMARK_CAPABILITY_ID
): Record<string, unknown> {
  return {
    model: publicId,
    video_url: SAMPLE_VIDEO_URL,
    resolution: DEFAULT_VIDEO_RESOLUTION,
  }
}

export function imageWatermarkRequest(
  publicId = IMAGE_WATERMARK_CAPABILITY_ID
): Record<string, unknown> {
  return {
    model: publicId,
    image_url: SAMPLE_IMAGE_URL,
  }
}

export function localizedExampleText(
  language: string | undefined,
  kind: 'hello' | 'weather'
): string {
  const locale = (language || 'en').toLowerCase()
  if (kind === 'hello') {
    if (
      locale.startsWith('zh-tw') ||
      locale === 'zhtw' ||
      locale === 'zh-hant'
    ) {
      return '你好，歡迎使用 Nocto。'
    }
    if (locale.startsWith('zh')) return '你好，欢迎使用 Nocto。'
    return 'Hello from Nocto'
  }
  if (locale.startsWith('zh-tw') || locale === 'zhtw' || locale === 'zh-hant') {
    return '今天天氣不錯'
  }
  if (locale.startsWith('zh')) return '今天天气不错'
  return 'The weather is nice today.'
}

export function moderationRequest(language?: string): Record<string, unknown> {
  return {
    model: MODERATION_CAPABILITY_ID,
    input: localizedExampleText(language, 'weather'),
  }
}

export function supportedResolutions(values: string[]): string[] {
  const unique = [
    ...new Set(values.map((value) => value.trim()).filter(Boolean)),
  ]
  return unique.sort((left, right) => {
    const leftIndex = RESOLUTION_ORDER.indexOf(left)
    const rightIndex = RESOLUTION_ORDER.indexOf(right)
    if (leftIndex === -1 && rightIndex === -1) return left.localeCompare(right)
    if (leftIndex === -1) return 1
    if (rightIndex === -1) return -1
    return leftIndex - rightIndex
  })
}

export function defaultResolutionForCapability(options: {
  publicId: string
  category?: string
  endpoint?: string
  resolutions: string[]
}): string | null {
  const publicId = options.publicId.toLowerCase()
  const endpoint = (options.endpoint || '').toLowerCase()
  const category = (options.category || '').toLowerCase()
  if (
    publicId.includes('subtitle') ||
    category === 'audio' ||
    endpoint.includes('/audio/')
  ) {
    return null
  }
  const resolutions = supportedResolutions(options.resolutions)
  if (resolutions.length > 0) {
    if (resolutions.includes(DEFAULT_VIDEO_RESOLUTION)) {
      return DEFAULT_VIDEO_RESOLUTION
    }
    return resolutions[0]
  }
  if (publicId.includes('upscale')) return '1080p'
  if (endpoint === '/v1/videos' || endpoint.startsWith('/v1/videos/')) {
    return DEFAULT_VIDEO_RESOLUTION
  }
  return null
}

export function cliRunSample(
  capabilityId: string,
  body: Record<string, unknown>,
  baseUrl: string
): string {
  return [
    `export NOCTO_BASE_URL=${trimApiBaseUrl(baseUrl)}`,
    `export NOCTO_API_KEY=${PUBLIC_API_KEY_PLACEHOLDER}`,
    `nocto run ${capabilityId} --data '${JSON.stringify(body)}'`,
  ].join('\n')
}

export function invalidKeyCurl(baseUrl: string): string {
  const url = `${trimApiBaseUrl(baseUrl)}/v1/key`
  return [
    `curl --location '${url}' \\`,
    `  --header 'Authorization: Bearer YOUR_API_KEY'`,
  ].join('\n')
}

export function videoPollCurl(baseUrl: string): string {
  const url = `${trimApiBaseUrl(baseUrl)}/v1/videos/TASK_ID`
  return [
    `curl --location '${url}' \\`,
    `  --header 'Authorization: Bearer ${PUBLIC_API_KEY_PLACEHOLDER}'`,
  ].join('\n')
}

export function videoDownloadCurl(baseUrl: string): string {
  const url = `${trimApiBaseUrl(baseUrl)}/v1/videos/TASK_ID/content`
  return [
    `curl --location '${url}' \\`,
    `  --header 'Authorization: Bearer ${PUBLIC_API_KEY_PLACEHOLDER}' \\`,
    `  --output result.mp4`,
  ].join('\n')
}

export function videoPythonLifecycle(baseUrl: string, publicId: string): string {
  const root = trimApiBaseUrl(baseUrl)
  return [
    '# pip install requests',
    'import time',
    'import requests',
    '',
    `BASE = "${root}"`,
    'HEADERS = {"Authorization": "Bearer YOUR_API_KEY"}',
    '',
    '# This submit step is charged.',
    'submit = requests.post(',
    '    f"{BASE}/v1/videos",',
    '    headers={**HEADERS, "Content-Type": "application/json"},',
    '    json={',
    `        "model": "${publicId}",`,
    '        "video_url": "https://cdn.example.com/sample.mp4",',
    '        "resolution": "480p",',
    '    },',
    '    timeout=90,',
    ')',
    'task = submit.json()',
    'task_id = task["id"]',
    '',
    'while True:',
    '    status = requests.get(f"{BASE}/v1/videos/{task_id}", headers=HEADERS, timeout=90).json()',
    '    if status.get("status") == "failed":',
    '        raise SystemExit(status.get("error"))',
    '    if status.get("status") == "completed":',
    '        break',
    '    time.sleep(8)',
    '',
    'video = requests.get(f"{BASE}/v1/videos/{task_id}/content", headers=HEADERS, timeout=90)',
    'video.raise_for_status()',
    'open("result.mp4", "wb").write(video.content)',
  ].join('\n')
}

export function accountGetCurl(baseUrl: string, path: string): string {
  const url = `${trimApiBaseUrl(baseUrl)}${path}`
  return [
    `curl --location '${url}' \\`,
    `  --header 'Authorization: Bearer ${PUBLIC_API_KEY_PLACEHOLDER}'`,
  ].join('\n')
}

export function jsonPostCurl(
  baseUrl: string,
  path: string,
  body: Record<string, unknown>
): string {
  const url = `${trimApiBaseUrl(baseUrl)}${path}`
  const json = JSON.stringify(body, null, 2)
  return [
    `curl --location '${url}' \\`,
    `  --header 'Authorization: Bearer ${PUBLIC_API_KEY_PLACEHOLDER}' \\`,
    "  --header 'Content-Type: application/json' \\",
    `  --data '${json.replaceAll("'", "'\\''")}'`,
  ].join('\n')
}

export function pythonJsonLiteral(value: unknown, indent = 0): string {
  const pad = ' '.repeat(indent)
  const inner = ' '.repeat(indent + 4)
  if (value === true) return 'True'
  if (value === false) return 'False'
  if (value == null) return 'None'
  if (typeof value === 'number') return String(value)
  if (typeof value === 'string') return JSON.stringify(value)
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]'
    const items = value
      .map((item) => `${inner}${pythonJsonLiteral(item, indent + 4)}`)
      .join(',\n')
    return `[\n${items},\n${pad}]`
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
    if (entries.length === 0) return '{}'
    const items = entries
      .map(
        ([key, item]) =>
          `${inner}${JSON.stringify(key)}: ${pythonJsonLiteral(item, indent + 4)}`
      )
      .join(',\n')
    return `{\n${items},\n${pad}}`
  }
  return JSON.stringify(value)
}

export function homepageCodeSample(
  lang: 'curl' | 'python' | 'node' | 'cli',
  endpoint: 'video' | 'moderation',
  baseUrl: string,
  language?: string
): string {
  const root = trimApiBaseUrl(baseUrl)
  if (endpoint === 'moderation') {
    return homepageModerationSample(lang, root, language)
  }
  return homepageVideoSample(lang, root)
}

function homepageVideoSample(
  lang: 'curl' | 'python' | 'node' | 'cli',
  baseUrl: string
): string {
  const body = videoWatermarkRequest()
  if (lang === 'cli') {
    return cliRunSample(VIDEO_WATERMARK_CAPABILITY_ID, body, baseUrl)
  }
  if (lang === 'python') {
    return [
      'import requests',
      '',
      'response = requests.post(',
      `    "${baseUrl}/v1/videos",`,
      '    headers={',
      `        "Authorization": "Bearer ${PUBLIC_API_KEY_PLACEHOLDER}",`,
      '        "Content-Type": "application/json",',
      '    },',
      `    json=${pythonJsonLiteral(body, 4)},`,
      ')',
      'print(response.json())',
    ].join('\n')
  }
  if (lang === 'node') {
    return [
      `const res = await fetch("${baseUrl}/v1/videos", {`,
      '  method: "POST",',
      '  headers: {',
      `    Authorization: "Bearer ${PUBLIC_API_KEY_PLACEHOLDER}",`,
      '    "Content-Type": "application/json",',
      '  },',
      `  body: JSON.stringify(${JSON.stringify(body, null, 2).replaceAll('\n', '\n  ')}),`,
      '});',
      'console.log(await res.json());',
    ].join('\n')
  }
  return jsonPostCurl(baseUrl, '/v1/videos', body)
}

function homepageModerationSample(
  lang: 'curl' | 'python' | 'node' | 'cli',
  baseUrl: string,
  language?: string
): string {
  const body = moderationRequest(language)
  if (lang === 'cli') {
    return cliRunSample(MODERATION_CAPABILITY_ID, body, baseUrl)
  }
  if (lang === 'python') {
    return [
      'import requests',
      '',
      'response = requests.post(',
      `    "${baseUrl}/v1/moderations",`,
      '    headers={',
      `        "Authorization": "Bearer ${PUBLIC_API_KEY_PLACEHOLDER}",`,
      '        "Content-Type": "application/json",',
      '    },',
      `    json=${pythonJsonLiteral(body, 4)},`,
      ')',
      'print(response.json())',
    ].join('\n')
  }
  if (lang === 'node') {
    return [
      `const res = await fetch("${baseUrl}/v1/moderations", {`,
      '  method: "POST",',
      '  headers: {',
      `    Authorization: "Bearer ${PUBLIC_API_KEY_PLACEHOLDER}",`,
      '    "Content-Type": "application/json",',
      '  },',
      `  body: JSON.stringify(${JSON.stringify(body, null, 2).replaceAll('\n', '\n  ')}),`,
      '});',
      'console.log(await res.json());',
    ].join('\n')
  }
  return jsonPostCurl(baseUrl, '/v1/moderations', body)
}

export function sampleFileForField(
  fieldName: string,
  endpoint: string,
  publicId?: string
): { fileName: string; filePath: string; blobHint: string } {
  const name = fieldName.toLowerCase()
  const path = endpoint.toLowerCase()
  if (name.includes('image') || path.includes('/images/')) {
    return {
      fileName: SAMPLE_IMAGE_FILE,
      filePath: SAMPLE_IMAGE_FILE,
      blobHint: 'IMAGE_BYTES',
    }
  }
  if (
    name.includes('video') ||
    path.includes('/videos') ||
    publicId === 'audio-subtitles-auto'
  ) {
    return {
      fileName: SAMPLE_VIDEO_FILE,
      filePath: SAMPLE_VIDEO_FILE,
      blobHint: 'VIDEO_BYTES',
    }
  }
  return {
    fileName: SAMPLE_AUDIO_FILE,
    filePath: SAMPLE_AUDIO_FILE,
    blobHint: 'AUDIO_BYTES',
  }
}
