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

import type { PublicCapability } from '@/features/capabilities/types'
import {
  capabilityCodeSample,
  capabilityRequestExample,
} from '@/features/public-catalog/lib/code-samples'
import { resolveCapabilityDocSchema } from '@/features/public-catalog/lib/doc-fallback'
import {
  cliRunSample,
  homepageCodeSample,
} from '@/features/public-catalog/lib/public-examples'

export type CodeLang = 'curl' | 'python' | 'node' | 'cli'
export type EndpointId = 'video' | 'moderation'

export const CODE_LANGS: { id: CodeLang; label: string }[] = [
  { id: 'curl', label: 'cURL (Postman)' },
  { id: 'python', label: 'Python' },
  { id: 'node', label: 'Node.js' },
  { id: 'cli', label: 'CLI & Skill' },
]

export function codeSample(
  lang: CodeLang,
  endpoint: EndpointId,
  baseUrl: string,
  capability?: PublicCapability,
  language?: string
): string {
  if (capability) {
    const schema = resolveCapabilityDocSchema(capability)
    if (lang === 'cli') {
      return cliRunSample(
        capability.public_id,
        capabilityRequestExample(
          schema,
          capability.public_id,
          capability,
          language
        ),
        baseUrl
      )
    }
    return capabilityCodeSample(
      lang,
      schema,
      capability.public_id,
      baseUrl,
      capability,
      language
    )
  }
  return homepageCodeSample(lang, endpoint, baseUrl, language)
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
