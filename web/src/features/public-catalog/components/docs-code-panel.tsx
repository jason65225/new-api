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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { CopyButton } from '@/components/copy-button'
import type { CapabilityDocSchema } from '@/features/capabilities/lib/doc-schema'
import type { PublicCapability } from '@/features/capabilities/types'

import { capabilityCodeSample, type DocsCodeLang } from '../lib/code-samples'

type DocsCodePanelProps = {
  schema: CapabilityDocSchema
  publicId: string
  baseUrl: string
  capability?: PublicCapability
}

const LANGS: { id: DocsCodeLang; label: string; file: string }[] = [
  { id: 'curl', label: 'cURL', file: 'request.sh' },
  { id: 'python', label: 'Python', file: 'request.py' },
  { id: 'node', label: 'Node.js', file: 'request.js' },
  { id: 'go', label: 'Go', file: 'request.go' },
  { id: 'java', label: 'Java', file: 'Request.java' },
]

export function DocsCodePanel(props: DocsCodePanelProps) {
  const { t, i18n } = useTranslation()
  const [lang, setLang] = useState<DocsCodeLang>('curl')
  const code = capabilityCodeSample(
    lang,
    props.schema,
    props.publicId,
    props.baseUrl,
    props.capability,
    i18n.resolvedLanguage || i18n.language
  )
  const fileName = LANGS.find((item) => item.id === lang)?.file || 'request.sh'

  return (
    <section className='nocto-docs-code'>
      <h3>{t('Request example')}</h3>
      <div className='nocto-docs-code-card'>
        <div className='nocto-docs-code-tabs'>
          <div className='nocto-docs-code-lang'>
            {LANGS.map((item) => (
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
          >
            {t('Copy')}
          </CopyButton>
        </div>
        <div className='nocto-docs-code-file'>
          <span className='nocto-docs-code-dot' aria-hidden='true' />
          {fileName}
        </div>
        <pre className='nocto-docs-code-body'>
          <code>{code}</code>
        </pre>
        <div className='nocto-docs-code-foot'>
          <span>{t('Postman importable')}</span>
          <span>HTTPS · JSON</span>
        </div>
      </div>
    </section>
  )
}
