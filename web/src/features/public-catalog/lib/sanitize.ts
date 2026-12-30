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
const BLOCKED_PUBLIC_PATTERNS = [
  new RegExp(atob('eGluZ2ppYW4='), 'gi'),
  new RegExp(atob('eGov'), 'gi'),
  /upstream[_-]?model/gi,
]

const PUBLIC_TEXT_REPLACEMENTS: Array<[RegExp, string]> = [
  [/平台白標任務 ID/g, '任務 ID'],
  [/平台白标任务 ID/g, '任務 ID'],
  [/平台白標/g, '任務'],
  [/平台白标/g, '任務'],
]

const ZH_TW_SIMPLIFIED_REPLACEMENTS: Array<[RegExp, string]> = [
  [/今天天气不错/g, '今天天氣不錯'],
  [/你好，欢迎使用 Nocto。/g, '你好，歡迎使用 Nocto。'],
  [/视频/g, '影片'],
  [/接口/g, '介面'],
  [/调用/g, '呼叫'],
  [/密钥/g, '金鑰'],
]

export function sanitizePublicText(
  value: string,
  language?: string | null
): string {
  let next = value
  for (const pattern of BLOCKED_PUBLIC_PATTERNS) {
    next = next.replaceAll(pattern, '')
  }
  for (const [pattern, replacement] of PUBLIC_TEXT_REPLACEMENTS) {
    next = next.replaceAll(pattern, replacement)
  }
  const locale = (language || '').toLowerCase()
  if (
    locale === 'zhtw' ||
    locale.startsWith('zh-tw') ||
    locale.startsWith('zh-hant')
  ) {
    for (const [pattern, replacement] of ZH_TW_SIMPLIFIED_REPLACEMENTS) {
      next = next.replaceAll(pattern, replacement)
    }
  }
  return next.replaceAll(/\s{2,}/g, ' ').trim()
}

export function isVideoMediaUrl(url: string, coverType?: string): boolean {
  if (coverType === 'video') return true
  return /\.(mp4|webm|ogg)(\?|#|$)/i.test(url)
}
