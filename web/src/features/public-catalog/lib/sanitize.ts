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
  /xingjian/gi,
  /\bxj\//gi,
  /upstream[_-]?model/gi,
  /平台白標任務 ID/g,
  /平台白标任务 ID/g,
  /平台白標/g,
]

export function sanitizePublicText(value: string): string {
  let next = value
  for (const pattern of BLOCKED_PUBLIC_PATTERNS) {
    next = next.replaceAll(pattern, '')
  }
  return next.replaceAll(/\s{2,}/g, ' ').trim()
}

export function isVideoMediaUrl(url: string, coverType?: string): boolean {
  if (coverType === 'video') return true
  return /\.(mp4|webm|ogg)(\?|#|$)/i.test(url)
}
