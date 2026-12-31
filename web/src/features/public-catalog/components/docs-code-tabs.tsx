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
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { CopyButton } from '@/components/copy-button'

import type { DocsCodeLang } from '../lib/code-samples'

export const DOCS_CODE_LANGS: { id: DocsCodeLang; label: string }[] = [
  { id: 'curl', label: 'cURL' },
  { id: 'python', label: 'Python' },
  { id: 'node', label: 'Node.js' },
  { id: 'go', label: 'Go' },
  { id: 'java', label: 'Java' },
]

type DocsCodeTabsProps = {
  samples: Record<DocsCodeLang, string>
  title: string | ((lang: DocsCodeLang, label: string) => string)
  footerLeft?: ReactNode | ((lang: DocsCodeLang) => ReactNode)
  footerRight?: ReactNode | ((lang: DocsCodeLang) => ReactNode)
  variant?: 'default' | 'capability'
}

export function DocsCodeTabs(props: DocsCodeTabsProps) {
  const { t } = useTranslation()
  const [lang, setLang] = useState<DocsCodeLang>('curl')
  const label = DOCS_CODE_LANGS.find((item) => item.id === lang)?.label || 'cURL'
  const title =
    typeof props.title === 'function' ? props.title(lang, label) : props.title
  const code = props.samples[lang]
  const footerLeft =
    typeof props.footerLeft === 'function'
      ? props.footerLeft(lang)
      : props.footerLeft
  const footerRight =
    typeof props.footerRight === 'function'
      ? props.footerRight(lang)
      : props.footerRight
  const showFooter =
    props.variant !== 'capability' &&
    (footerLeft != null || footerRight != null)

  return (
    <div className='nocto-docs-code-card'>
      <div className='nocto-docs-code-tabs'>
        {props.variant === 'capability' ? null : (
          <span className='nocto-docs-code-title' title={title}>
            {title}
          </span>
        )}
        <div className='nocto-docs-code-lang'>
          {DOCS_CODE_LANGS.map((item) => (
            <button
              key={item.id}
              type='button'
              className={lang === item.id ? 'is-active' : ''}
              onClick={() => setLang(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <CopyButton
          value={code}
          size='sm'
          variant='outline'
          className='nocto-copy-btn'
          notify
          successMessage={t('Copied')}
          aria-label={t('Copy')}
          copiedChildren={t('Copied')}
        >
          {t('Copy')}
        </CopyButton>
      </div>
      <pre className='nocto-docs-code-body'>
        <code>{code}</code>
      </pre>
      {showFooter ? (
        <div className='nocto-docs-code-foot'>
          {footerLeft ?? <span />}
          {footerRight ?? <span />}
        </div>
      ) : null}
    </div>
  )
}
