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
import { useTranslation } from 'react-i18next'

import { toIntlLocale } from '@/i18n/languages'

export type TokenSourceIp = {
  ip: string
  country: string
  asn: number
  as_org: string
  count: number
  last_seen: number
  token_id?: number
  token_name?: string
}

function countryFlag(code: string): string {
  const iso = code.trim().toUpperCase()
  if (!/^[A-Z]{2}$/.test(iso)) return ''
  return String.fromCodePoint(
    ...[...iso].map((char) => 127397 + char.charCodeAt(0))
  )
}

function countryLabel(code: string, locale?: string): string {
  const iso = code.trim().toUpperCase()
  if (!iso) return ''
  try {
    const name = new Intl.DisplayNames(locale ? [locale] : undefined, {
      type: 'region',
    }).of(iso)
    return name ? `${iso} ${name}` : iso
  } catch {
    return iso
  }
}

function formatLastSeen(unix: number): string {
  if (!unix) return '—'
  return `${new Date(unix * 1000).toISOString().slice(0, 16).replace('T', ' ')} UTC`
}

export function SourceIpTable(props: {
  rows: TokenSourceIp[]
  showKeyName?: boolean
}) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)

  if (props.rows.length === 0) {
    return (
      <p className='text-muted-foreground text-sm'>{t('No source IPs recorded yet')}</p>
    )
  }

  return (
    <div className='overflow-x-auto'>
      <table className='w-full text-left text-sm'>
        <thead>
          <tr className='text-muted-foreground'>
            {props.showKeyName ? (
              <th className='py-2 pr-3 font-medium'>{t('Name')}</th>
            ) : null}
            <th className='py-2 pr-3 font-medium'>{t('IP')}</th>
            <th className='py-2 pr-3 font-medium'>{t('Country')}</th>
            <th className='py-2 pr-3 font-medium'>{t('Network')}</th>
            <th className='py-2 pr-3 font-medium'>{t('Usage count')}</th>
            <th className='py-2 font-medium'>{t('Last used')}</th>
          </tr>
        </thead>
        <tbody>
          {props.rows.map((row) => (
            <tr
              key={`${row.token_id ?? 0}-${row.ip}`}
              className='border-t border-white/10'
            >
              {props.showKeyName ? (
                <td className='py-2 pr-3'>{row.token_name || '—'}</td>
              ) : null}
              <td className='py-2 pr-3 font-mono'>{row.ip}</td>
              <td className='py-2 pr-3'>
                {row.country
                  ? `${countryFlag(row.country)} ${countryLabel(row.country, locale)}`.trim()
                  : '—'}
              </td>
              <td className='py-2 pr-3'>{row.as_org || (row.asn ? `AS${row.asn}` : '—')}</td>
              <td className='py-2 pr-3'>{row.count}</td>
              <td className='py-2'>{formatLastSeen(row.last_seen)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
