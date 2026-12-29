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
import { Fragment, type MouseEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { useStatus } from '@/hooks/use-status'

/**
 * Default number of hours a result file is guaranteed to stay available,
 * counted from task completion. The live value comes from the
 * `NoctoResultRetentionHours` option (exposed as
 * `nocto_retention_hours` on /api/status), so it can be changed
 * without a code change.
 */
export const DEFAULT_RESULT_RETENTION_HOURS = 72

/**
 * Reserved slot for a "completion callback" subsection in the async docs.
 * Kept off until upstream callback support is confirmed and the Nocto
 * callback relay is built. Do not enable without that work.
 */
export const SHOW_ASYNC_TASK_CALLBACK_DOCS = false

function readStatusValue(
  status: Record<string, unknown> | null | undefined,
  key: string
): unknown {
  if (!status) return undefined
  if (status[key] !== undefined) return status[key]
  const nested = status.data
  if (nested && typeof nested === 'object') {
    return (nested as Record<string, unknown>)[key]
  }
  return undefined
}

export function resolveResultRetentionHours(value: unknown): number {
  let parsed = Number.NaN
  if (typeof value === 'number') parsed = value
  else if (typeof value === 'string') parsed = Number.parseInt(value.trim(), 10)
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_RESULT_RETENTION_HOURS
  }
  return Math.floor(parsed)
}

export function useResultRetentionHours(): number {
  const { status } = useStatus()
  return resolveResultRetentionHours(
    readStatusValue(
      status as Record<string, unknown> | null,
      'nocto_retention_hours'
    )
  )
}

/** Renders paired inline backticks as <code> chips; text stays React nodes. */
export function renderInlineCode(text: string): ReactNode[] {
  const parts = text.split('`')
  // An odd number of backticks means at least one is unclosed: show as-is.
  if (parts.length % 2 === 0) return [text]
  return parts.map((part, index) =>
    index % 2 === 1 ? (
      <code key={index}>{part}</code>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    )
  )
}

type NotesBlock =
  | { kind: 'paragraph'; lines: string[] }
  | { kind: 'list'; items: string[] }

export function parseNotesBlocks(notes: string): NotesBlock[] {
  const blocks: NotesBlock[] = []
  for (const rawLine of notes.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line) continue
    if (line.startsWith('- ')) {
      const item = line.slice(2).trim()
      if (!item) continue
      const last = blocks.at(-1)
      if (last && last.kind === 'list') last.items.push(item)
      else blocks.push({ kind: 'list', items: [item] })
      continue
    }
    const last = blocks.at(-1)
    if (last && last.kind === 'paragraph') last.lines.push(line)
    else blocks.push({ kind: 'paragraph', lines: [line] })
  }
  return blocks
}

export function notesUseListFormat(notes: string): boolean {
  return notes.split(/\r?\n/).some((line) => line.trim().startsWith('- '))
}

export function NotesContent(props: { notes: string }) {
  const blocks = parseNotesBlocks(props.notes)
  return (
    <>
      {blocks.map((block, index) =>
        block.kind === 'list' ? (
          <ul key={index} className='nocto-docs-notes-list'>
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>{renderInlineCode(item)}</li>
            ))}
          </ul>
        ) : (
          <p key={index} className='nocto-docs-notes-paragraph'>
            {block.lines.map((line, lineIndex) => (
              <Fragment key={lineIndex}>
                {lineIndex > 0 ? <br /> : null}
                {renderInlineCode(line)}
              </Fragment>
            ))}
          </p>
        )
      )}
    </>
  )
}

export function ResultRetentionNotice(props: { hours: number }) {
  const { t } = useTranslation()
  return (
    <div className='nocto-docs-retention' role='note'>
      <svg
        width='18'
        height='18'
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        strokeWidth='1.8'
        strokeLinecap='round'
        strokeLinejoin='round'
        aria-hidden='true'
      >
        <circle cx='12' cy='12' r='9' />
        <path d='M12 7v5l3 2' />
      </svg>
      <div>
        <div className='nocto-docs-retention-title'>
          {t('Validity: after task completion')}{' '}
          <strong>{t('{{hours}} hours', { hours: props.hours })}</strong>
        </div>
        <div className='nocto-docs-retention-text'>
          {t(
            'Result files are guaranteed to stay available for this period. After that they may be deleted, so download and save them yourself promptly after the task completes.'
          )}
        </div>
      </div>
    </div>
  )
}

/** Reserved callback subsection; renders nothing while the flag is off. */
export function AsyncTaskCallbackSlot() {
  const { t } = useTranslation()
  if (!SHOW_ASYNC_TASK_CALLBACK_DOCS) return null
  return (
    <section className='nocto-docs-notes-callback' data-docs-slot='callback'>
      <h3>{t('Completion callback')}</h3>
    </section>
  )
}

export function AsyncTaskGuide(props: {
  endpoint: string
  apiBaseUrl: string
  onOpenPolling?: () => void
}) {
  const { t } = useTranslation()
  const endpoint = (props.endpoint || '/v1/videos').replace(/\/+$/, '')
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!props.onOpenPolling) return
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    props.onOpenPolling()
  }
  return (
    <div className='nocto-docs-notes-async'>
      <div className='nocto-docs-notes-head'>
        <span>{t('Async Task Polling')}</span>
        <a href='#async-task-polling' onClick={handleClick}>
          {t('Full example →')}
        </a>
      </div>
      <ol className='nocto-docs-notes-steps'>
        <li>
          <span className='nocto-docs-notes-num'>1</span>
          <div className='nocto-docs-notes-step'>
            <strong>{t('Submit the task')}</strong>
            <div>
              {renderInlineCode(
                t('Keep the task `id` returned after submission')
              )}
            </div>
          </div>
        </li>
        <li>
          <span className='nocto-docs-notes-num'>2</span>
          <div className='nocto-docs-notes-step'>
            <strong>{t('Poll status')}</strong>
            <div>
              <code>{`GET ${endpoint}/{id}`}</code>
              <span>{t('Every 5–10 seconds')}</span>
            </div>
          </div>
        </li>
        <li>
          <span className='nocto-docs-notes-num'>3</span>
          <div className='nocto-docs-notes-step'>
            <strong>{t('Download the result')}</strong>
            <div>
              <code>{`GET ${endpoint}/{id}/content`}</code>
              <span>
                {renderInlineCode(
                  t('Send `Authorization: Bearer`, otherwise 401')
                )}
              </span>
            </div>
          </div>
        </li>
      </ol>
      <p className='nocto-docs-notes-retention-link'>
        <a href='#async-task-polling' onClick={handleClick}>
          {t('Result file retention is described in Async Task Polling.')}
        </a>
      </p>
      <p className='nocto-docs-notes-gotchas'>
        <span>
          {renderInlineCode(
            t('`url` is a relative path (prefix it with `{{baseUrl}}`)', {
              baseUrl: props.apiBaseUrl,
            })
          )}
        </span>
        <span>{renderInlineCode(t('`seconds` is a string'))}</span>
        <span>{renderInlineCode(t('`progress` is a number'))}</span>
      </p>
      <AsyncTaskCallbackSlot />
    </div>
  )
}
