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
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { publicInterfaceLanguage } from '@/i18n/languages'
import { useAuthStore } from '@/stores/auth-store'

import { NoctoContainer } from './nocto-container'
import { legalDocCopy } from './nocto-legal-copy'
import { useNoctoPageTitle } from './use-nocto-page-title'

type NoctoLegalViewProps = {
  kind: 'terms' | 'privacy'
}

export function NoctoLegalView(props: NoctoLegalViewProps) {
  const { t, i18n } = useTranslation()
  const role = useAuthStore((s) => s.auth.user?.role)
  const copy = legalDocCopy(
    props.kind,
    publicInterfaceLanguage(i18n.resolvedLanguage || i18n.language, role)
  )
  const siblingTo = props.kind === 'terms' ? '/privacy' : '/terms'
  const siblingLabel =
    props.kind === 'terms'
      ? t('View Privacy Policy')
      : t('View Terms of Service')
  useNoctoPageTitle(
    props.kind === 'terms' ? t('User Agreement') : t('Privacy Policy')
  )

  return (
    <>
      <NoctoContainer className='nocto-legal-hero'>
        <p className='nocto-legal-eyebrow'>
          {props.kind === 'terms'
            ? t('LEGAL · TERMS OF SERVICE')
            : t('LEGAL · PRIVACY POLICY')}
        </p>
        <h1>{copy.title}</h1>
        <p className='nocto-legal-subtitle'>{copy.summary}</p>
        <div className='nocto-legal-meta'>
          <span>{t('Last updated: 2026-12-27 · Effective immediately')}</span>
          <Link to={siblingTo} className='nocto-legal-switch'>
            {siblingLabel} →
          </Link>
        </div>
      </NoctoContainer>
      <NoctoContainer className='nocto-legal-layout'>
        <nav className='nocto-legal-toc' aria-label={t('Contents')}>
          <p className='nocto-legal-toc-title'>{t('Contents')}</p>
          {copy.sections.map((section) => (
            <a key={section.id} href={`#${section.id}`}>
              {section.title}
            </a>
          ))}
        </nav>
        <article className='nocto-legal-article'>
          <p className='nocto-legal-callout'>{copy.summary}</p>
          {copy.sections.map((section, index) => (
            <section key={section.id} id={section.id}>
              <h2>
                <span className='nocto-legal-num'>
                  {String(index + 1).padStart(2, '0')}
                </span>
                {section.title}
              </h2>
              <p>{section.body}</p>
            </section>
          ))}
        </article>
      </NoctoContainer>
    </>
  )
}
