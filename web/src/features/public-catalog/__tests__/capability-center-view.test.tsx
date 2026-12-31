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

import { api } from '@/lib/api'

import { CapabilityCenterView } from '../capability-center-view'

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
    params,
    onClick,
    ...props
  }: {
    children: React.ReactNode
    to: string
    params?: Record<string, string>
    onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void
  }) => {
    const base = typeof to === 'string' ? to : '/'
    const href = params
      ? Object.entries(params).reduce(
          (acc, [k, v]) => acc.replace('$' + k, v),
          base
        )
      : base
    return (
      <a
        href={href}
        onClick={(e) => {
          e.preventDefault()
          onClick?.(e)
        }}
        {...props}
      >
        {children}
      </a>
    )
  },
  useNavigate: () => () => undefined,
}))

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('CapabilityCenterView', () => {
  test('renders live capability cards and filters them by search text', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({
      data: {
        success: true,
        data: [
          {
            public_id: 'video-watermark-remove',
            name: 'Video watermark removal',
            description: 'Remove watermarks from a video',
            name_i18n: { en: 'Video watermark removal' },
            description_i18n: { en: 'Remove watermarks from a video' },
            category: 'video',
            icon_url: '',
            cover_type: '',
            cover_url: '',
            endpoint_path: '/v1/videos',
            http_method: 'POST',
            is_async: true,
            billing_mode: 'per_second',
            price_unit: 'second',
            price_per_unit: 0.02,
            input_price: 0,
            output_price: 0,
            pricing_tiers: {},
            sku_match_key: '',
            sku_prices: [],
            is_free: false,
            doc_schema: {},
            protocol_type: 'tool_async',
          },
        ],
      },
    })
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={client}>
        <CapabilityCenterView />
      </QueryClientProvider>
    )
    expect(
      await screen.findByRole('heading', { name: 'Video watermark removal' })
    ).toBeInTheDocument()
    expect(screen.getByText('video-watermark-remove')).toBeInTheDocument()
    expect(screen.getByText('Transparent billing')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /API Docs/ })).toHaveAttribute(
      'href',
      '/docs/video-watermark-remove'
    )
    expect(
      screen.queryByRole('link', { name: 'Start Integrating' })
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument()
    const user = userEvent.setup()
    await user.type(screen.getByPlaceholderText('Search capabilities'), 'chat')
    expect(screen.getByText('No capabilities found')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Reset filters' })
    ).toBeInTheDocument()
  })
})
