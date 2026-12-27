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

import './nocto-contact.css'

function statusText(status: unknown, key: string, fallback = ''): string {
  const root = status as { data?: Record<string, unknown> } | Record<string, unknown> | null
  const data =
    root && typeof root === 'object' && 'data' in root && root.data
      ? root.data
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

  const loaded = Boolean(status)
  const email = loaded
    ? statusText(status, 'nocto_contact_email')
    : 'support@noctoapi.com'
  const telegram = loaded
    ? statusText(status, 'nocto_contact_telegram')
    : '@noctoapi'
  const github = loaded
    ? statusText(status, 'nocto_contact_github')
    : 'github.com/noctoapi'
  const discord = loaded
    ? statusText(status, 'nocto_contact_discord')
    : 'discord.gg/noctoapi'
  const x = loaded ? statusText(status, 'nocto_contact_x') : '@noctoapi'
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
            {t('Contact')} <em>{t('us')}</em>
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
                <span className='badge cool'>✉</span>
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
                <span className='badge cool'>✈</span>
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
                <span className='badge cool'>GH</span>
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
                <span className='badge cool'>DC</span>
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
                <span className='badge cool'>X</span>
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
                <span className='badge'>▣</span>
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
                    'Custom video, image, audio or LLM onboarding and upstream model partnerships. Tell us your use case and expected volume.'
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
