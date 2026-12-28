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
export const NOCTO_OFFICIAL_SOCIAL = {
  github: 'https://github.com/NoCtoApi',
  telegram: 'https://t.me/noctoapi',
  discord: 'https://discord.gg/er6jfuvgh',
  x: 'https://x.com/noctoapi',
} as const

export type NoctoSocialKind = keyof typeof NOCTO_OFFICIAL_SOCIAL

const PLACEHOLDER_VALUES: Record<NoctoSocialKind, readonly string[]> = {
  github: [
    'github.com/noctoapi',
    'https://github.com/noctoapi',
    'http://github.com/noctoapi',
  ],
  telegram: ['@noctoapi', 't.me/noctoapi', 'https://t.me/noctoapi'],
  discord: [
    'discord.gg/noctoapi',
    'https://discord.gg/noctoapi',
    'http://discord.gg/noctoapi',
  ],
  x: ['@noctoapi', 'x.com/noctoapi', 'https://x.com/noctoapi'],
}

function normalizeSocialValue(value: string): string {
  return value.trim().replace(/\/+$/, '').toLowerCase()
}

export function resolveNoctoSocial(
  kind: NoctoSocialKind,
  value: string
): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  const normalized = normalizeSocialValue(trimmed)
  if (
    PLACEHOLDER_VALUES[kind].some(
      (placeholder) => normalizeSocialValue(placeholder) === normalized
    )
  ) {
    return NOCTO_OFFICIAL_SOCIAL[kind]
  }
  return trimmed
}
