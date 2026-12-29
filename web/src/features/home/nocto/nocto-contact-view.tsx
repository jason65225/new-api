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

import { useStatus } from '@/hooks/use-status'

import { useNoctoPageTitle } from './use-nocto-page-title'

import {
  NOCTO_OFFICIAL_SOCIAL,
  resolveNoctoSocial,
} from './nocto-social'
import './nocto-contact.css'

function ContactIcon(props: { name: 'mail' | 'telegram' | 'github' | 'discord' | 'x' | 'enterprise' }) {
  if (props.name === 'mail') {
    return (
      <svg viewBox='0 0 24 24' fill='none' aria-hidden='true'>
        <rect x='3.5' y='5.5' width='17' height='13' rx='2' stroke='currentColor' strokeWidth='1.6' />
        <path d='M4.2 7.2 12 12.4 19.8 7.2' stroke='currentColor' strokeWidth='1.6' strokeLinecap='round' strokeLinejoin='round' />
      </svg>
    )
  }
  if (props.name === 'telegram') {
    return (
      <svg viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
        <path d='M20.7 4.4 3.8 10.9c-1.1.4-1.1 1.1.1 1.5l4.3 1.3 1.6 5c.2.6.1.8.7.8.4 0 .6-.2.9-.5l2.1-2 4.2 3.1c.8.4 1.3.2 1.5-.7l2.7-12.8c.3-1.2-.5-1.7-1.2-1.2zM8.6 13.3l9-5.6c.4-.3.8-.1.5.2l-7.4 6.7-.3 3-1.8-4.3z' />
      </svg>
    )
  }
  if (props.name === 'github') {
    return (
      <svg viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
        <path d='M12 3.2a8.8 8.8 0 0 0-2.8 17.1c.4.1.6-.2.6-.5v-1.6c-2.5.5-3-1.2-3-1.2-.4-1-.9-1.3-.9-1.3-.8-.5 0-.5 0-.5.9.1 1.4.9 1.4.9.8 1.4 2.1 1 2.6.8.1-.6.3-1 .6-1.3-2-.2-4.1-1-4.1-4.5 0-.9.3-1.7.9-2.4-.1-.3-.4-1.2.1-2.4 0 0 .8-.2 2.5.9a8.6 8.6 0 0 1 4.6 0c1.7-1.1 2.5-.9 2.5-.9.5 1.2.2 2.1.1 2.4.6.7.9 1.5.9 2.4 0 3.5-2.1 4.3-4.1 4.5.3.3.6.8.6 1.6v2.4c0 .3.2.6.6.5A8.8 8.8 0 0 0 12 3.2z' />
      </svg>
    )
  }
  if (props.name === 'discord') {
    return (
      <svg viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
        <path d='M18.6 6.2A14.4 14.4 0 0 0 15 5.2l-.5 1a13.3 13.3 0 0 0-5 0l-.5-1a14.4 14.4 0 0 0-3.6 1C3.2 9.6 2.6 13 2.9 16.3a14.5 14.5 0 0 0 4.4 2.2l.9-1.5a9.4 9.4 0 0 1-1.5-.7l.4-.3a10.3 10.3 0 0 0 8.8 0l.4.3a9.4 9.4 0 0 1-1.5.7l.9 1.5a14.5 14.5 0 0 0 4.4-2.2c.4-3.8-.5-7.1-2.5-10.1zM9.1 14.3c-.8 0-1.5-.8-1.5-1.7s.7-1.7 1.5-1.7 1.5.8 1.5 1.7-.7 1.7-1.5 1.7zm5.8 0c-.8 0-1.5-.8-1.5-1.7s.7-1.7 1.5-1.7 1.5.8 1.5 1.7-.7 1.7-1.5 1.7z' />
      </svg>
    )
  }
  if (props.name === 'x') {
    return (
      <svg viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
        <path d='M16.8 4.2h2.5l-5.5 6.3 6.5 8.6h-5.1l-4-5.2-4.6 5.2H4.1l5.9-6.8L3.8 4.2h5.2l3.6 4.8 4.2-4.8zm-.9 13.4h1.4L7.3 5.6H5.8l10.1 12z' />
      </svg>
    )
  }
  return (
    <svg viewBox='0 0 24 24' fill='none' aria-hidden='true'>
      <path d='M8 7.5V6.2A2.2 2.2 0 0 1 10.2 4h3.6A2.2 2.2 0 0 1 16 6.2v1.3' stroke='currentColor' strokeWidth='1.6' />
      <rect x='3.5' y='7.5' width='17' height='12' rx='2' stroke='currentColor' strokeWidth='1.6' />
      <path d='M3.5 12h17' stroke='currentColor' strokeWidth='1.6' />
    </svg>
  )
}

function statusText(status: unknown, key: string, fallback = ''): string {
  const root = status as { data?: Record<string, unknown> } | Record<string, unknown> | null
  const data: Record<string, unknown> | null =
    root && typeof root === 'object' && 'data' in root && root.data
      ? (root.data as Record<string, unknown>)
      : (root as Record<string, unknown> | null)
  const value = data?.[key]
  return typeof value === 'string' ? value.trim() : fallback
}

function telegramHref(value: string): string {
  if (/^https?:\/\//i.test(value)) return value
  return `https://t.me/${value.replace(/^@/, '')}`
}

function webHref(value: string): string {
  if (/^https?:\/\//i.test(value)) return value
  return `https://${value.replace(/^\/+/, '')}`
}

function xHref(value: string): string {
  if (/^https?:\/\//i.test(value)) return value
  return `https://x.com/${value.replace(/^@/, '')}`
}

export function NoctoContactView() {
  const { t } = useTranslation()
  const { status } = useStatus()
  const [toast, setToast] = useState('')
  useNoctoPageTitle(t('Contact us'))

  const loaded = Boolean(status)
  const configuredEmail = loaded
    ? statusText(status, 'nocto_contact_email')
    : 'noctoapi@gmail.com'
  const email =
    configuredEmail === 'support@noctoapi.com'
      ? 'noctoapi@gmail.com'
      : configuredEmail
  const telegram = loaded
    ? resolveNoctoSocial('telegram', statusText(status, 'nocto_contact_telegram'))
    : NOCTO_OFFICIAL_SOCIAL.telegram
  const github = loaded
    ? resolveNoctoSocial('github', statusText(status, 'nocto_contact_github'))
    : NOCTO_OFFICIAL_SOCIAL.github
  const discord = loaded
    ? resolveNoctoSocial('discord', statusText(status, 'nocto_contact_discord'))
    : NOCTO_OFFICIAL_SOCIAL.discord
  const x = loaded
    ? resolveNoctoSocial('x', statusText(status, 'nocto_contact_x'))
    : NOCTO_OFFICIAL_SOCIAL.x
  const enterpriseEmail =
    statusText(status, 'nocto_enterprise_email') || email
  const enterpriseTelegram =
    statusText(status, 'nocto_enterprise_telegram') || telegram

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      const area = document.createElement('textarea')
      area.value = value
      document.body.appendChild(area)
      area.select()
      document.execCommand('copy')
      document.body.removeChild(area)
    }
    setToast(`${t('Copied:')} ${value}`)
    window.setTimeout(() => setToast(''), 1800)
  }

  return (
    <div className='nocto-contact'>
      <div className='rail'>
        <section className='hero'>
          <span className='eyebrow'>
            <i />
            <span>{t('Support and enterprise')}</span>
          </span>
          <h1>
            {t('Contact us')}
          </h1>
          <p>
            {t(
              'Whether you need API technical support, billing and enterprise top-ups, or business partnerships and custom capabilities, reach the Nocto team directly through any channel below.'
            )}
          </p>
          <div className='pills'>
            <span className='pill'>{t('Replies within 2 hours on business days')}</span>
            <span className='pill'>{t('Corporate transfer and large top-ups')}</span>
            <span className='pill'>{t('UTC+0 / UTC+8 dual time-zone support')}</span>
          </div>
        </section>

        <div className='sec-head'>
          <h2>{t('Contact channels')}</h2>
          <span className='sub'>{t('Pick whichever works best. We will get back to you soon.')}</span>
        </div>

        <section className='channels'>
          {email ? (
            <article className='card'>
              <div className='card-top'>
                <span className='badge cool'>
                  <ContactIcon name='mail' />
                </span>
                <div>
                  <h3>{t('Business and technical support')}</h3>
                  <p className='use'>{t('Technical issues, billing questions and general inquiries')}</p>
                </div>
              </div>
              <div className='value'>
                <span>{email}</span>
                <small>EMAIL</small>
              </div>
              <div className='actions'>
                <button type='button' className='abtn grow' onClick={() => void copy(email)}>
                  {t('Copy')}
                </button>
                <a className='abtn grow' href={`mailto:${email}`}>
                  {t('Open mail')}
                </a>
              </div>
            </article>
          ) : null}

          {telegram ? (
            <article className='card'>
              <div className='card-top'>
                <span className='badge cool'>
                  <ContactIcon name='telegram' />
                </span>
                <div>
                  <h3>{t('Telegram live chat')}</h3>
                  <p className='use'>{t('Real-time help with integration and project progress')}</p>
                </div>
              </div>
              <div className='value'>
                <span>{telegram}</span>
                <small>TELEGRAM</small>
              </div>
              <div className='actions'>
                <button type='button' className='abtn grow' onClick={() => void copy(telegram)}>
                  {t('Copy')}
                </button>
                <a className='abtn grow' href={telegramHref(telegram)} target='_blank' rel='noopener noreferrer'>
                  {t('Open Telegram')}
                </a>
              </div>
            </article>
          ) : null}

          {github ? (
            <article className='card'>
              <div className='card-top'>
                <span className='badge cool'>
                  <ContactIcon name='github' />
                </span>
                <div>
                  <h3>{t('GitHub Developer Hub')}</h3>
                  <p className='use'>{t('CLI, Agent Skill, examples and issue reports')}</p>
                </div>
              </div>
              <div className='value'>
                <span>{github}</span>
                <small>GITHUB</small>
              </div>
              <div className='actions'>
                <button type='button' className='abtn grow' onClick={() => void copy(github)}>
                  {t('Copy')}
                </button>
                <a className='abtn grow' href={webHref(github)} target='_blank' rel='noopener noreferrer'>
                  {t('Open GitHub')}
                </a>
              </div>
            </article>
          ) : null}

          {discord ? (
            <article className='card'>
              <div className='card-top'>
                <span className='badge cool'>
                  <ContactIcon name='discord' />
                </span>
                <div>
                  <h3>{t('Discord developer community')}</h3>
                  <p className='use'>{t('Share integration tips and best practices with developers')}</p>
                </div>
              </div>
              <div className='value'>
                <span>{discord}</span>
                <small>DISCORD</small>
              </div>
              <div className='actions'>
                <button type='button' className='abtn' onClick={() => void copy(discord)}>
                  {t('Copy')}
                </button>
                <a className='abtn grow' href={webHref(discord)} target='_blank' rel='noopener noreferrer'>
                  {t('Join community')}
                </a>
              </div>
            </article>
          ) : null}

          {x ? (
            <article className='card'>
              <div className='card-top'>
                <span className='badge cool'>
                  <ContactIcon name='x' />
                </span>
                <div>
                  <h3>X (Twitter)</h3>
                  <p className='use'>{t('Product updates, new capability launches and announcements')}</p>
                </div>
              </div>
              <div className='value'>
                <span>{x}</span>
                <small>X</small>
              </div>
              <div className='actions'>
                <button type='button' className='abtn' onClick={() => void copy(x)}>
                  {t('Copy')}
                </button>
                <a className='abtn grow' href={xHref(x)} target='_blank' rel='noopener noreferrer'>
                  {t('Follow us')}
                </a>
              </div>
            </article>
          ) : null}

          {enterpriseEmail || enterpriseTelegram ? (
            <article className='card ent'>
              <div className='card-top'>
                <span className='badge'>
                  <ContactIcon name='enterprise' />
                </span>
                <div>
                  <span className='tag'>ENTERPRISE</span>
                  <h3>{t('Enterprise top-ups and custom integration')}</h3>
                  <p className='use'>{t('Dedicated plans for enterprises and teams at scale')}</p>
                </div>
              </div>
              <ul className='feats'>
                <li>{t('Corporate transfer, contracts and invoicing')}</li>
                <li>{t('Dedicated concurrency and rate-limit adjustments')}</li>
                <li>{t('Custom AI capability onboarding and upstream partnerships')}</li>
              </ul>
              <div className='actions'>
                {enterpriseEmail ? (
                  <button
                    type='button'
                    className='abtn hot grow'
                    onClick={() => void copy(enterpriseEmail)}
                  >
                    {t('Copy business email')}
                  </button>
                ) : null}
                {enterpriseTelegram ? (
                  <a
                    className='abtn grow'
                    href={telegramHref(enterpriseTelegram)}
                    target='_blank'
                    rel='noopener noreferrer'
                  >
                    {t('Chat on Telegram')}
                  </a>
                ) : null}
              </div>
            </article>
          ) : null}
        </section>

        <section className='guide'>
          <div className='sec-head'>
            <h2>{t('Common inquiries')}</h2>
            <span className='sub'>{t('Include the details below so we can help faster')}</span>
          </div>
          <div className='guides'>
            <div className='g'>
              <span className='num'>01</span>
              <div>
                <h3>{t('Integration / API issues')}</h3>
                <p>
                  {t('Please include the')} <code>Request ID</code>
                  {t(', capability name, request time and error message.')}
                </p>
              </div>
            </div>
            <div className='g'>
              <span className='num'>02</span>
              <div>
                <h3>{t('Billing and enterprise top-ups')}</h3>
                <p>
                  {t(
                    'Corporate bank transfer and invoicing supported; include your account email, amount and invoice details.'
                  )}
                </p>
              </div>
            </div>
            <div className='g'>
              <span className='num'>03</span>
              <div>
                <h3>{t('Custom capabilities and partnerships')}</h3>
                <p>
                  {t(
                    'Custom video, image, audio or moderation onboarding. Tell us your use case and expected volume.'
                  )}
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
      <div className={`toast${toast ? ' show' : ''}`} role='status'>
        <span>{toast}</span>
      </div>
    </div>
  )
}
