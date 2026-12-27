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
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'

import { NoctoHome } from '../nocto-home'

function renderHome() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <NoctoHome />
    </QueryClientProvider>
  )
}

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
    search: _search,
    ...props
  }: {
    children: React.ReactNode
    to: string
    search?: unknown
  }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useRouterState: ({
    select,
  }: {
    select: (state: { location: { pathname: string } }) => string
  }) => select({ location: { pathname: '/' } }),
}))

HTMLCanvasElement.prototype.getContext = () => null

afterEach(() => {
  cleanup()
})

describe('Nocto homepage', () => {
  test('renders locked module 3 cards and browse-all link', () => {
    renderHome()
    expect(screen.getByText('Featured')).toBeInTheDocument()
    expect(
      screen.getAllByText('Multimodal Content Moderation').length
    ).toBeGreaterThan(0)
    expect(screen.getByText('Browse all capabilities →')).toBeInTheDocument()
  })

  test('keeps module 3 resting titles, category pills, and browse-all hairline visible', () => {
    renderHome()
    const restingTitles = screen.getAllByText('Multimodal Content Moderation')
    expect(restingTitles.length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText('MODERATION')).toHaveStyle({
      border: '1px solid rgba(255,176,120,0.35)',
      borderRadius: '999px',
    })
    const browse = screen.getByText('Browse all capabilities →')
    expect(browse.parentElement).toHaveStyle({
      padding: '1px',
      borderRadius: '999px',
    })
    expect(browse.parentElement?.getAttribute('style') ?? '').toContain(
      'linear-gradient(90deg, rgba(255, 255, 255, 0.16), rgba(255, 107, 26, 0.7), rgba(255, 255, 255, 0.12))'
    )
  })

  test('before/after slider updates when dragged', async () => {
    renderHome()
    const slider = screen.getByRole('slider', {
      name: 'Before / after watermark removal',
    })
    expect(slider).toHaveAttribute('aria-valuenow', '50')
    slider.getBoundingClientRect = () =>
      ({
        left: 0,
        width: 200,
        top: 0,
        height: 100,
        right: 200,
        bottom: 100,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect
    const user = userEvent.setup()
    await user.pointer([
      {
        keys: '[MouseLeft>]',
        target: slider,
        coords: { clientX: 40, clientY: 20 },
      },
      { coords: { clientX: 150, clientY: 20 } },
      { keys: '[/MouseLeft]' },
    ])
    expect(Number(slider.getAttribute('aria-valuenow'))).toBeGreaterThan(50)
  })

  test('shows the language globe and chevron beside the current language label', () => {
    renderHome()
    const languageButton = screen.getByRole('button', { name: 'English' })
    expect(languageButton.querySelectorAll('svg')).toHaveLength(2)
    expect(languageButton).toHaveStyle({ fontSize: '13.5px' })
  })

  test('anchors previous and next arrows to the hero rail', async () => {
    renderHome()
    const prev = screen.getByRole('button', { name: 'Previous slide' })
    const next = screen.getByRole('button', { name: 'Next slide' })
    const pause = screen.getByRole('button', { name: 'Pause autoplay' })
    const readout = pause.closest('.nocto-hero-readout')
    const arrowRail = prev.closest('.nocto-hero-arrow-rail')
    expect(readout).not.toBeNull()
    expect(readout).not.toContainElement(prev)
    expect(readout).not.toContainElement(next)
    expect(arrowRail).not.toBeNull()
    expect(arrowRail).toContainElement(next)
    expect(prev).toHaveClass('nocto-hero-arrow-prev')
    expect(next).toHaveClass('nocto-hero-arrow-next')
    const user = userEvent.setup()
    await user.click(next)
    expect(screen.getByText('02 / 04 · OWL-WINGS')).toBeInTheDocument()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByText('01 / 04 · OWL-GAZE')).toBeInTheDocument()
  })

  test('restarts the active pagination progress pill after a manual slide change', async () => {
    renderHome()
    const firstProgress = document.querySelector('.nocto-hero-progress')
    expect(firstProgress).not.toBeNull()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Next slide' }))
    const nextProgress = document.querySelector('.nocto-hero-progress')
    expect(nextProgress).not.toBeNull()
    expect(nextProgress).not.toBe(firstProgress)
  })
})
