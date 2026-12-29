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

import { CopyButton } from '@/components/copy-button'

type DocsExampleBlockProps = {
  code: string
}

export function DocsExampleBlock(props: DocsExampleBlockProps) {
  const { t } = useTranslation()
  return (
    <div className='nocto-docs-example-wrap'>
      <div className='nocto-docs-example-toolbar'>
        <CopyButton
          value={props.code}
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
      <pre className='nocto-docs-example'>
        <code>{props.code}</code>
      </pre>
    </div>
  )
}
