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

import { NoctoContainer } from './nocto-container'
import { legalDocCopy } from './nocto-legal-copy'

type NoctoLegalViewProps = {
  kind: 'terms' | 'privacy'
}

export function NoctoLegalView(props: NoctoLegalViewProps) {
  const { i18n } = useTranslation()
  const copy = legalDocCopy(props.kind, i18n.resolvedLanguage || i18n.language)

  return (
    <NoctoContainer className='nocto-legal-layout'>
      <nav className='nocto-legal-toc' aria-label={copy.title}>
        {copy.sections.map((section) => (
          <a key={section.id} href={`#${section.id}`}>
            {section.title}
          </a>
        ))}
      </nav>
      <article className='nocto-legal-article'>
        <h1>{copy.title}</h1>
        <p className='nocto-legal-callout'>{copy.summary}</p>
        {copy.sections.map((section) => (
          <section key={section.id} id={section.id}>
            <h2>{section.title}</h2>
            <p>{section.body}</p>
          </section>
        ))}
      </article>
    </NoctoContainer>
  )
}
