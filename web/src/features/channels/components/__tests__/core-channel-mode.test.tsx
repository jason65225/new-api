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
import { afterEach, describe, expect, it, vi } from 'vitest'

import { api } from '@/lib/api'

import { CoreChannelMutateDrawer } from '../drawers/core-channel-mutate-drawer'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('core channel mode', () => {
  it('shows the streamlined core fields and backend-driven upstream types', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/channel/core_types') {
        return {
          data: {
            success: true,
            data: [
              {
                type: 64,
                name: 'Media tools',
                default_base_url: 'https://upstream.example',
                default_models: 'moderation',
              },
              {
                type: 1,
                name: 'OpenAI Compatible',
                default_base_url: 'https://api.openai.com',
              },
            ],
          },
        }
      }
      throw new Error(`Unexpected GET ${url}`)
    })

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={client}>
        <CoreChannelMutateDrawer open onOpenChange={() => undefined} />
      </QueryClientProvider>
    )

    expect(
      await screen.findByText('Core / Custom Upstream')
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Channel name')).toBeInTheDocument()
    expect(screen.getByLabelText('Upstream type')).toBeInTheDocument()
    expect(screen.getByLabelText('Base URL')).toBeInTheDocument()
    expect(screen.getByLabelText('API Key')).toBeInTheDocument()
    expect(screen.getByLabelText('Upstream capability ID')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Enter one key per line to enable native multi-key rotation and per-key failover'
      )
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Advanced Settings' })
    ).toBeInTheDocument()
    expect(
      await screen.findByRole('option', { name: 'Media tools' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('option', { name: 'OpenAI Compatible' })
    ).toBeInTheDocument()
  })
})
