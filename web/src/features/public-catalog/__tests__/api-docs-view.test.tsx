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

import { ApiDocsView } from '../api-docs-view'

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
  useNavigate: () => () => Promise.resolve(),
  useRouterState: ({ select }: { select: (s: { location: { pathname: string } }) => string }) => select({ location: { pathname: '/docs' } }),
}))

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('ApiDocsView', () => {
  test('shows one selected document and switches when a capability is chosen', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({
      data: {
        success: true,
        data: [
          {
            public_id: 'nocto-chat',
            name: 'Nocto Chat',
            description: 'Chat with a language model',
            name_i18n: { en: 'Nocto Chat' },
            description_i18n: { en: 'Chat with a language model' },
            category: 'llm',
            icon_url: '',
            cover_type: '',
            cover_url: '',
            endpoint_path: '/v1/chat/completions',
            http_method: 'POST',
            is_async: false,
            billing_mode: 'per_token',
            price_unit: 'token',
            price_per_unit: 0,
            input_price: 0.001,
            output_price: 0.002,
            pricing_tiers: {},
            sku_match_key: '',
            sku_prices: [],
            is_free: false,
            doc_schema: {},
            protocol_type: 'openai_standard',
          },
        ],
      },
    })
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const { container } = render(
      <QueryClientProvider client={client}>
        <ApiDocsView />
      </QueryClientProvider>
    )

    expect(
      await screen.findByRole('heading', { name: 'Quick Start' })
    ).toBeInTheDocument()
    expect(
      await screen.findByRole('link', { name: 'Nocto Chat' })
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Nocto Chat' })
    ).not.toBeInTheDocument()
    const layout = container.querySelector('.nocto-docs-layout')
    expect(layout?.children).toHaveLength(2)
    expect(screen.getByText(/curl --location/)).toBeInTheDocument()
    expect(screen.getByText('Glossary')).toBeInTheDocument()
    expect(
      screen.getAllByRole('link', { name: 'CLI tool' }).length
    ).toBeGreaterThan(0)

    const user = userEvent.setup()
    await user.click(screen.getAllByRole('link', { name: 'CLI tool' })[0])
    expect(
      screen.getByRole('heading', { name: 'CLI tool' })
    ).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Nocto Chat' }))
    expect(
      screen.getByRole('heading', { name: 'Nocto Chat' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Request parameters' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Sample code' }).closest('.nocto-docs-main')
    ).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Go' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Java' })).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Quick Start' })
    ).not.toBeInTheDocument()
  })
})
