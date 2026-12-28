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
import type { ReactNode } from 'react'

export type CodeLang = 'curl' | 'python' | 'node' | 'cli'
export type EndpointId = 'video' | 'moderation' | 'llm'

export const CODE_LANGS: { id: CodeLang; label: string }[] = [
  { id: 'curl', label: 'cURL (Postman)' },
  { id: 'python', label: 'Python' },
  { id: 'node', label: 'Node.js' },
  { id: 'cli', label: 'CLI & Skill' },
]

export function codeSample(
  lang: CodeLang,
  endpoint: EndpointId,
  baseUrl: string
): string {
  const apiRoot = `${baseUrl.replace(/\/+$/, '')}/v1`
  if (lang === 'cli') {
    if (endpoint === 'moderation') {
      return [
        'nocto moderations create \\',
        `  --base-url ${apiRoot} \\`,
        '  --api-key YOUR_NOCTO_API_KEY \\',
        '  --model moderation-multimodal \\',
        '  --image-url https://cdn.example.com/frame.jpg',
      ].join('\n')
    }
    if (endpoint === 'llm') {
      return [
        'nocto chat create \\',
        `  --base-url ${apiRoot} \\`,
        '  --api-key YOUR_NOCTO_API_KEY \\',
        '  --model YOUR_MODEL_ID \\',
        '  --message "Hello from Nocto"',
      ].join('\n')
    }
    return [
      'nocto tasks create \\',
      `  --base-url ${apiRoot} \\`,
      '  --api-key YOUR_NOCTO_API_KEY \\',
      '  --model video-watermark-remove \\',
      '  --video-url https://cdn.example.com/sample.mp4',
    ].join('\n')
  }
  if (endpoint === 'video') {
    if (lang === 'curl') {
      return [
        `curl --location '${apiRoot}/tasks' \\`,
        "  --header 'Authorization: Bearer YOUR_NOCTO_API_KEY' \\",
        "  --header 'Content-Type: application/json' \\",
        "  --data '{",
        '    "model": "video-watermark-remove",',
        '    "sku": "1080p",',
        '    "input": {',
        '      "video_url": "https://cdn.example.com/sample.mp4"',
        '    }',
        "  }'",
      ].join('\n')
    }
    if (lang === 'python') {
      return [
        'import requests',
        '',
        'response = requests.post(',
        `    "${apiRoot}/tasks",`,
        '    headers={"Authorization": "Bearer YOUR_NOCTO_API_KEY"},',
        '    json={',
        '        "model": "video-watermark-remove",',
        '        "sku": "1080p",',
        '        "input": {"video_url": "https://cdn.example.com/sample.mp4"},',
        '    },',
        ')',
        'print(response.json())',
      ].join('\n')
    }
    return [
      `const res = await fetch("${apiRoot}/tasks", {`,
      '  method: "POST",',
      '  headers: {',
      '    Authorization: "Bearer YOUR_NOCTO_API_KEY",',
      '    "Content-Type": "application/json",',
      '  },',
      '  body: JSON.stringify({',
      '    model: "video-watermark-remove",',
      '    sku: "1080p",',
      '    input: { video_url: "https://cdn.example.com/sample.mp4" },',
      '  }),',
      '});',
      'console.log(await res.json());',
    ].join('\n')
  }
  if (endpoint === 'moderation') {
    if (lang === 'curl') {
      return [
        `curl --location '${apiRoot}/moderations' \\`,
        "  --header 'Authorization: Bearer YOUR_NOCTO_API_KEY' \\",
        "  --header 'Content-Type: application/json' \\",
        "  --data '{",
        '    "model": "moderation-multimodal",',
        '    "input": {',
        '      "image_url": "https://cdn.example.com/frame.jpg",',
        '      "text": "sample caption"',
        '    }',
        "  }'",
      ].join('\n')
    }
    if (lang === 'python') {
      return [
        'import requests',
        '',
        'response = requests.post(',
        `    "${apiRoot}/moderations",`,
        '    headers={"Authorization": "Bearer YOUR_NOCTO_API_KEY"},',
        '    json={',
        '        "model": "moderation-multimodal",',
        '        "input": {',
        '            "image_url": "https://cdn.example.com/frame.jpg",',
        '            "text": "sample caption",',
        '        },',
        '    },',
        ')',
        'print(response.json())',
      ].join('\n')
    }
    return [
      `const res = await fetch("${apiRoot}/moderations", {`,
      '  method: "POST",',
      '  headers: {',
      '    Authorization: "Bearer YOUR_NOCTO_API_KEY",',
      '    "Content-Type": "application/json",',
      '  },',
      '  body: JSON.stringify({',
      '    model: "moderation-multimodal",',
      '    input: {',
      '      image_url: "https://cdn.example.com/frame.jpg",',
      '      text: "sample caption",',
      '    },',
      '  }),',
      '});',
      'console.log(await res.json());',
    ].join('\n')
  }
  if (lang === 'curl') {
    return [
      `curl --location '${apiRoot}/chat/completions' \\`,
      "  --header 'Authorization: Bearer YOUR_NOCTO_API_KEY' \\",
      "  --header 'Content-Type: application/json' \\",
      "  --data '{",
      '    "model": "YOUR_MODEL_ID",',
      '    "messages": [',
      '      {"role": "user", "content": "Hello from Nocto"}',
      '    ]',
      "  }'",
    ].join('\n')
  }
  if (lang === 'python') {
    return [
      'from openai import OpenAI',
      '',
      'client = OpenAI(',
      '    api_key="YOUR_NOCTO_API_KEY",',
      `    base_url="${apiRoot}",`,
      ')',
      'completion = client.chat.completions.create(',
      '    model="YOUR_MODEL_ID",',
      '    messages=[{"role": "user", "content": "Hello from Nocto"}],',
      ')',
      'print(completion.choices[0].message.content)',
    ].join('\n')
  }
  return [
    'import OpenAI from "openai";',
    '',
    'const client = new OpenAI({',
    '  apiKey: "YOUR_NOCTO_API_KEY",',
    `  baseURL: "${apiRoot}",`,
    '});',
    'const completion = await client.chat.completions.create({',
    '  model: "YOUR_MODEL_ID",',
    '  messages: [{ role: "user", content: "Hello from Nocto" }],',
    '});',
    'console.log(completion.choices[0].message.content);',
  ].join('\n')
}

export function highlightLine(line: string): ReactNode {
  const parts: ReactNode[] = []
  const re =
    /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:curl|import|from|const|await|print|requests|fetch|console|nocto)\b|https?:\/\/[^\s"']+|--[a-z-]+)/g
  let last = 0
  let m: RegExpExecArray | null
  let k = 0
  while ((m = re.exec(line))) {
    if (m.index > last) parts.push(line.slice(last, m.index))
    const tok = m[0]
    let color = '#E7EDF5'
    if (tok.startsWith('"') || tok.startsWith("'")) color = '#FFD2B0'
    else if (tok.startsWith('http')) color = '#9ED0FF'
    else if (tok.startsWith('--')) color = '#FF9A55'
    else color = '#FFB27A'
    parts.push(
      <span key={k++} style={{ color }}>
        {tok}
      </span>
    )
    last = m.index + tok.length
  }
  if (last < line.length) parts.push(line.slice(last))
  return parts
}
