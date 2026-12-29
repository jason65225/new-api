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

import type {
  DocSchemaParameter,
  DocSchemaResponseField,
} from '@/features/capabilities/lib/doc-schema'

import { localizedCapabilityText } from '../lib/locale'
import { sanitizePublicText } from '../lib/sanitize'

type DocsParameterTableProps = {
  parameters?: DocSchemaParameter[]
  responseFields?: DocSchemaResponseField[]
}

export function DocsParameterTable(props: DocsParameterTableProps) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage || i18n.language

  if (props.parameters) {
    return (
      <div className='nocto-pricing-table-wrap nocto-docs-table' data-scroll-x='true'>
        <table className='nocto-pricing-table'>
          <thead>
            <tr>
              <th>{t('Field')}</th>
              <th>{t('Type')}</th>
              <th>{t('Required')}</th>
              <th>{t('Description')}</th>
            </tr>
          </thead>
          <tbody>
            {props.parameters.map((parameter) => (
              <tr key={parameter.name}>
                <td>
                  <code>{parameter.name}</code>
                </td>
                <td>{parameter.type || 'string'}</td>
                <td>{parameter.required ? t('Yes') : t('No')}</td>
                <td>
                  {sanitizePublicText(
                    localizedCapabilityText(
                      parameter.description_i18n,
                      language,
                      parameter.description
                    ),
                    language
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  return (
    <div className='nocto-pricing-table-wrap nocto-docs-table' data-scroll-x='true'>
      <table className='nocto-pricing-table'>
        <thead>
          <tr>
            <th>{t('Field')}</th>
            <th>{t('Type')}</th>
            <th>{t('Description')}</th>
          </tr>
        </thead>
        <tbody>
          {(props.responseFields || []).map((field) => (
            <tr key={field.name}>
              <td>
                <code>{field.name}</code>
              </td>
              <td>{field.type || 'string'}</td>
              <td>
                {sanitizePublicText(
                  localizedCapabilityText(
                    field.description_i18n,
                    language,
                    field.description
                  ),
                  language
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
