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
  // Billed by the source video resolution; the request takes no resolution.
  if (publicId === 'video-watermark-remove-vsr') {
    return null
  }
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

export function videoLifecycleSamples(
  baseUrl: string,
  publicId: string
): Record<'curl' | 'python' | 'node' | 'go' | 'java', string> {
  const root = trimApiBaseUrl(baseUrl)
  const body = videoWatermarkRequest(publicId)
  const json = JSON.stringify(body)
  return {
    curl: videoCurlLifecycle(root, json),
    python: videoPythonLifecycle(root, publicId),
    node: videoNodeLifecycle(root, publicId),
    go: videoGoLifecycle(root, json),
    java: videoJavaLifecycle(root, json),
  }
}

function videoPythonLifecycle(baseUrl: string, publicId: string): string {
  return [
    '# pip install requests',
    'import time',
    'import requests',
    '',
    `BASE = "${baseUrl}"`,
    'HEADERS = {"Authorization": "Bearer YOUR_API_KEY"}',
    '',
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

function videoCurlLifecycle(baseUrl: string, json: string): string {
  return [
    `BASE="${baseUrl}"`,
    `AUTH="Authorization: Bearer ${PUBLIC_API_KEY_PLACEHOLDER}"`,
    `TASK=$(curl --silent --show-error --max-time 90 --location "\${BASE}/v1/videos" \\`,
    '  --header "${AUTH}" \\',
    '  --header "Content-Type: application/json" \\',
    `  --data '${json.replaceAll("'", "'\\''")}')`,
    `TASK_ID=$(printf '%s' "\${TASK}" | python3 -c 'import json,sys; print(json.load(sys.stdin)["id"])')`,
    'while true; do',
    `  STATUS=$(curl --silent --show-error --max-time 90 --location "\${BASE}/v1/videos/\${TASK_ID}" \\`,
    '    --header "${AUTH}")',
    `  STATE=$(printf '%s' "\${STATUS}" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("status",""))')`,
    '  if [ "${STATE}" = "failed" ]; then',
    '    printf "%s\\n" "${STATUS}" >&2',
    '    exit 1',
    '  fi',
    '  if [ "${STATE}" = "completed" ]; then',
    '    break',
    '  fi',
    '  sleep 8',
    'done',
    `curl --silent --show-error --max-time 90 --location "\${BASE}/v1/videos/\${TASK_ID}/content" \\`,
    '  --header "${AUTH}" \\',
    '  --output result.mp4',
  ].join('\n')
}

function videoNodeLifecycle(baseUrl: string, publicId: string): string {
  return [
    'import { writeFile } from "node:fs/promises"',
    '',
    `const BASE = "${baseUrl}"`,
    `const headers = { Authorization: "Bearer ${PUBLIC_API_KEY_PLACEHOLDER}" }`,
    '',
    'const submit = await fetch(`${BASE}/v1/videos`, {',
    '  method: "POST",',
    '  headers: { ...headers, "Content-Type": "application/json" },',
    '  body: JSON.stringify({',
    `    model: "${publicId}",`,
    '    video_url: "https://cdn.example.com/sample.mp4",',
    '    resolution: "480p",',
    '  }),',
    '  signal: AbortSignal.timeout(90_000),',
    '})',
    'const task = await submit.json()',
    'const taskId = task.id',
    '',
    'while (true) {',
    '  const statusRes = await fetch(`${BASE}/v1/videos/${taskId}`, {',
    '    headers,',
    '    signal: AbortSignal.timeout(90_000),',
    '  })',
    '  const status = await statusRes.json()',
    '  if (status.status === "failed") {',
    '    throw new Error(JSON.stringify(status.error))',
    '  }',
    '  if (status.status === "completed") break',
    '  await new Promise((resolve) => setTimeout(resolve, 8000))',
    '}',
    '',
    'const video = await fetch(`${BASE}/v1/videos/${taskId}/content`, {',
    '  headers,',
    '  signal: AbortSignal.timeout(90_000),',
    '})',
    'if (!video.ok) throw new Error(`download failed: ${video.status}`)',
    'await writeFile("result.mp4", Buffer.from(await video.arrayBuffer()))',
  ].join('\n')
}

function videoGoLifecycle(baseUrl: string, json: string): string {
  return [
    'package main',
    '',
    'import (',
    '  "bytes"',
    '  "encoding/json"',
    '  "fmt"',
    '  "io"',
    '  "net/http"',
    '  "os"',
    '  "time"',
    ')',
    '',
    'func main() {',
    `  base := "${baseUrl}"`,
    '  client := &http.Client{Timeout: 90 * time.Second}',
    `  body := []byte(\`${json.replaceAll('`', '')}\`)`,
    '  req, err := http.NewRequest(http.MethodPost, base+"/v1/videos", bytes.NewBuffer(body))',
    '  if err != nil {',
    '    panic(err)',
    '  }',
    `  req.Header.Set("Authorization", "Bearer ${PUBLIC_API_KEY_PLACEHOLDER}")`,
    '  req.Header.Set("Content-Type", "application/json")',
    '  resp, err := client.Do(req)',
    '  if err != nil {',
    '    panic(err)',
    '  }',
    '  data, err := io.ReadAll(resp.Body)',
    '  resp.Body.Close()',
    '  if err != nil {',
    '    panic(err)',
    '  }',
    '  var task map[string]any',
    '  if err := json.Unmarshal(data, &task); err != nil {',
    '    panic(err)',
    '  }',
    '  taskID, _ := task["id"].(string)',
    '',
    '  for {',
    '    pollReq, err := http.NewRequest(http.MethodGet, base+"/v1/videos/"+taskID, nil)',
    '    if err != nil {',
    '      panic(err)',
    '    }',
    `    pollReq.Header.Set("Authorization", "Bearer ${PUBLIC_API_KEY_PLACEHOLDER}")`,
    '    pollResp, err := client.Do(pollReq)',
    '    if err != nil {',
    '      panic(err)',
    '    }',
    '    pollData, err := io.ReadAll(pollResp.Body)',
    '    pollResp.Body.Close()',
    '    if err != nil {',
    '      panic(err)',
    '    }',
    '    var status map[string]any',
    '    if err := json.Unmarshal(pollData, &status); err != nil {',
    '      panic(err)',
    '    }',
    '    state, _ := status["status"].(string)',
    '    if state == "failed" {',
    '      panic(fmt.Sprintf("%v", status["error"]))',
    '    }',
    '    if state == "completed" {',
    '      break',
    '    }',
    '    time.Sleep(8 * time.Second)',
    '  }',
    '',
    '  downloadReq, err := http.NewRequest(http.MethodGet, base+"/v1/videos/"+taskID+"/content", nil)',
    '  if err != nil {',
    '    panic(err)',
    '  }',
    `  downloadReq.Header.Set("Authorization", "Bearer ${PUBLIC_API_KEY_PLACEHOLDER}")`,
    '  downloadResp, err := client.Do(downloadReq)',
    '  if err != nil {',
    '    panic(err)',
    '  }',
    '  defer downloadResp.Body.Close()',
    '  if downloadResp.StatusCode >= 300 {',
    '    panic(downloadResp.Status)',
    '  }',
    '  video, err := io.ReadAll(downloadResp.Body)',
    '  if err != nil {',
    '    panic(err)',
    '  }',
    '  if err := os.WriteFile("result.mp4", video, 0o644); err != nil {',
    '    panic(err)',
    '  }',
    '}',
  ].join('\n')
}

function videoJavaLifecycle(baseUrl: string, json: string): string {
  return [
    'import java.net.URI;',
    'import java.net.http.HttpClient;',
    'import java.net.http.HttpRequest;',
    'import java.net.http.HttpResponse;',
    'import java.nio.file.Files;',
    'import java.nio.file.Path;',
    'import java.time.Duration;',
    '',
    'public class VideoLifecycle {',
    '  public static void main(String[] args) throws Exception {',
    `    String base = "${baseUrl}";`,
    '    HttpClient client = HttpClient.newBuilder()',
    '        .connectTimeout(Duration.ofSeconds(90))',
    '        .build();',
    '    String body = """',
    `      ${json}`,
    '      """;',
    '    HttpRequest submit = HttpRequest.newBuilder()',
    '        .uri(URI.create(base + "/v1/videos"))',
    `        .header("Authorization", "Bearer ${PUBLIC_API_KEY_PLACEHOLDER}")`,
    '        .header("Content-Type", "application/json")',
    '        .timeout(Duration.ofSeconds(90))',
    '        .POST(HttpRequest.BodyPublishers.ofString(body))',
    '        .build();',
    '    String taskJson = client.send(submit, HttpResponse.BodyHandlers.ofString()).body();',
    '    String taskId = jsonString(taskJson, "id");',
    '',
    '    while (true) {',
    '      HttpRequest poll = HttpRequest.newBuilder()',
    '          .uri(URI.create(base + "/v1/videos/" + taskId))',
    `          .header("Authorization", "Bearer ${PUBLIC_API_KEY_PLACEHOLDER}")`,
    '          .timeout(Duration.ofSeconds(90))',
    '          .GET()',
    '          .build();',
    '      String statusJson = client.send(poll, HttpResponse.BodyHandlers.ofString()).body();',
    '      String state = jsonString(statusJson, "status");',
    '      if ("failed".equals(state)) {',
    '        throw new IllegalStateException(statusJson);',
    '      }',
    '      if ("completed".equals(state)) {',
    '        break;',
    '      }',
    '      Thread.sleep(8000);',
    '    }',
    '',
    '    HttpRequest download = HttpRequest.newBuilder()',
    '        .uri(URI.create(base + "/v1/videos/" + taskId + "/content"))',
    `        .header("Authorization", "Bearer ${PUBLIC_API_KEY_PLACEHOLDER}")`,
    '        .timeout(Duration.ofSeconds(90))',
    '        .GET()',
    '        .build();',
    '    HttpResponse<byte[]> video = client.send(download, HttpResponse.BodyHandlers.ofByteArray());',
    '    if (video.statusCode() >= 300) {',
    '      throw new IllegalStateException("download failed: " + video.statusCode());',
    '    }',
    '    Files.write(Path.of("result.mp4"), video.body());',
    '  }',
    '',
    '  private static String jsonString(String json, String key) {',
    '    String needle = "\\"" + key + "\\"";',
    '    int keyAt = json.indexOf(needle);',
    '    int colon = json.indexOf(\':\', keyAt + needle.length());',
    '    int start = json.indexOf(\'"\', colon + 1) + 1;',
    '    int end = json.indexOf(\'"\', start);',
    '    return json.substring(start, end);',
    '  }',
    '}',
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
