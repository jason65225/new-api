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
import { renderInlineCode } from './docs-notes'

type DocsParameterTableProps = {
  parameters?: DocSchemaParameter[]
  responseFields?: DocSchemaResponseField[]
  variant?: 'default' | 'capability'
}

export function DocsParameterTable(props: DocsParameterTableProps) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage || i18n.language
  const capability = props.variant === 'capability'

  if (props.parameters) {
    const rows = flattenParameters(props.parameters)
    return (
      <div
        className={
          capability
            ? 'nocto-ptable-wrap'
            : 'nocto-pricing-table-wrap nocto-docs-table'
        }
        data-scroll-x='true'
      >
        <table className={capability ? 'nocto-ptable' : 'nocto-pricing-table'}>
          <thead>
            <tr>
              <th>{capability ? t('Parameter') : t('Field')}</th>
              <th>{t('Type')}</th>
              <th>{t('Required')}</th>
              <th>{t('Description')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((parameter) => (
              <tr
                key={`${parameter.nested ? 'n-' : ''}${parameter.name}`}
                className={parameter.nested ? 'nested' : undefined}
              >
                <td>
                  <code>{parameter.name}</code>
                </td>
                <td className={capability ? 'ty' : undefined}>
                  {parameter.type || 'string'}
                </td>
                <td>{requiredCell(capability, parameter.required, t)}</td>
                <td>
                  {renderInlineCode(
                    sanitizePublicText(
                      localizedCapabilityText(
                        parameter.description_i18n,
                        language,
                        parameter.description
                      ),
                      language
                    )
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
    <div
      className={
        capability
          ? 'nocto-ptable-wrap'
          : 'nocto-pricing-table-wrap nocto-docs-table'
      }
      data-scroll-x='true'
    >
      <table className={capability ? 'nocto-ptable' : 'nocto-pricing-table'}>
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
              <td className={capability ? 'ty' : undefined}>
                {field.type || 'string'}
              </td>
              <td>
                {renderInlineCode(
                  sanitizePublicText(
                    localizedCapabilityText(
                      field.description_i18n,
                      language,
                      field.description
                    ),
                    language
                  )
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function requiredCell(
  capability: boolean,
  required: boolean,
  t: (key: string) => string
) {
  if (capability) {
    return (
      <span className={required ? 'req yes' : 'req no'}>
        {required ? t('Required') : t('Optional')}
      </span>
    )
  }
  return required ? t('Yes') : t('No')
}

function flattenParameters(
  parameters: DocSchemaParameter[]
): Array<DocSchemaParameter & { nested?: boolean }> {
  const rows: Array<DocSchemaParameter & { nested?: boolean }> = []
  for (const parameter of parameters) {
    rows.push(parameter)
    for (const child of parameter.children || []) {
      rows.push({ ...child, nested: true })
    }
  }
  return rows
}
