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

import { NoctoIcon } from '@/components/nocto-icon'

import { brandLocaleSuffix, noctoLocaleFromLanguage } from './nocto-copy'

type NoctoBrandLockupProps = {
  height?: number
}

export function NoctoBrandLockup(props: NoctoBrandLockupProps) {
  const { i18n } = useTranslation()
  const height = props.height ?? 34
  const locale = noctoLocaleFromLanguage(i18n.resolvedLanguage || i18n.language)
  const suffix = brandLocaleSuffix(locale)

  if (locale === 'zh-Hans') {
    return (
      <span
        className='nocto-public-header-logo'
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          color: '#FFFFFF',
        }}
      >
        <NoctoIcon name='horizontal-zh' title='Nocto' height={height} />
      </span>
    )
  }

  if ((locale === 'zh-Hant' || locale === 'ja') && suffix) {
    return (
      <span
        className='nocto-public-header-logo'
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: Math.max(4, Math.round(height * 0.18)),
          color: '#FFFFFF',
        }}
      >
        <NoctoIcon name='mark' title='Nocto' size={Math.round(height * 0.92)} />
        <NoctoIcon
          name='wordmark'
          title='Nocto'
          height={Math.round(height * 0.52)}
        />
        <span
          aria-hidden='true'
          style={{
            display: 'inline-block',
            width: 1,
            height: Math.max(8, Math.round(height * 0.32)),
            background: 'currentColor',
            opacity: 0.55,
            borderRadius: 1,
          }}
        />
        <span
          lang={locale}
          style={{
            fontSize: Math.max(11, Math.round(height * 0.41)),
            fontWeight: 500,
            letterSpacing: '0.06em',
            lineHeight: 1,
            whiteSpace: 'nowrap',
            color: '#FFFFFF',
          }}
        >
          {suffix}
        </span>
      </span>
    )
  }

  return (
    <span
      className='nocto-public-header-logo'
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        color: '#FFFFFF',
      }}
    >
      <NoctoIcon name='horizontal' title='Nocto' height={height} />
    </span>
  )
}
