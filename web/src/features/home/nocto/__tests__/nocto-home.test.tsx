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
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { api } from '@/lib/api'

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

beforeEach(() => {
  vi.spyOn(api, 'get').mockResolvedValue({ data: { success: true, data: [] } })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('Nocto homepage', () => {
  test('hides the featured section when fewer than three capabilities are configured', () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: { success: true, data: [] } })
    renderHome()
    expect(screen.queryByText('Featured capabilities accent')).not.toBeInTheDocument()
  })

  test('renders the B6 featured coverflow when three or more items are returned', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (String(url).includes('/api/home/featured')) {
        return {
          data: {
            success: true,
            data: [
              { public_id: 'video-watermark-remove', name: 'Video watermark removal', description: 'Remove marks', display_pattern: 'P1', endpoint_path: '/v1/videos', http_method: 'POST' },
              { public_id: 'moderation-multimodal', name: 'Moderation', description: 'Review content', display_pattern: 'P5', endpoint_path: '/v1/moderations', http_method: 'POST' },
              { public_id: 'audio-asr', name: 'ASR', description: 'Transcribe', display_pattern: 'P4', endpoint_path: '/v1/audio/transcriptions', http_method: 'POST' },
            ],
          },
        }
      }
      return { data: { success: true, data: [] } }
    })
    renderHome()
    expect(await screen.findByText('Video watermark removal')).toBeInTheDocument()
    expect(screen.getByText('1 / 3')).toBeInTheDocument()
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
