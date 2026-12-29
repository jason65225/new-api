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

export function moderationRequest(): Record<string, unknown> {
  return {
    model: MODERATION_CAPABILITY_ID,
    input: SAMPLE_IMAGE_URL,
  }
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
  baseUrl: string
): string {
  const root = trimApiBaseUrl(baseUrl)
  if (endpoint === 'moderation') {
    return homepageModerationSample(lang, root)
  }
  return homepageVideoSample(lang, root)
}

function homepageVideoSample(
  lang: 'curl' | 'python' | 'node' | 'cli',
  baseUrl: string
): string {
  const body = videoWatermarkRequest()
  if (lang === 'cli') {
    return [
      'nocto run video-watermark-remove \\',
      `  --base-url ${baseUrl} \\`,
      `  --api-key ${PUBLIC_API_KEY_PLACEHOLDER} \\`,
      `  --data '${JSON.stringify(body)}'`,
    ].join('\n')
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
  baseUrl: string
): string {
  const body = moderationRequest()
  if (lang === 'cli') {
    return [
      'nocto run moderation-multimodal \\',
      `  --base-url ${baseUrl} \\`,
      `  --api-key ${PUBLIC_API_KEY_PLACEHOLDER} \\`,
      `  --data '${JSON.stringify(body)}'`,
    ].join('\n')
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
  endpoint: string
): { fileName: string; filePath: string; blobHint: string } {
  const name = fieldName.toLowerCase()
  const path = endpoint.toLowerCase()
  if (name.includes('image') || path.includes('/images/')) {
    return {
      fileName: SAMPLE_IMAGE_FILE,
      filePath: `/path/to/${SAMPLE_IMAGE_FILE}`,
      blobHint: 'IMAGE_BYTES',
    }
  }
  if (name.includes('video') || path.includes('/videos')) {
    return {
      fileName: SAMPLE_VIDEO_FILE,
      filePath: `/path/to/${SAMPLE_VIDEO_FILE}`,
      blobHint: 'VIDEO_BYTES',
    }
  }
  return {
    fileName: SAMPLE_AUDIO_FILE,
    filePath: `/path/to/${SAMPLE_AUDIO_FILE}`,
    blobHint: 'AUDIO_BYTES',
  }
}
