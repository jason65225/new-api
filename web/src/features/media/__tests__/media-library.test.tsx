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
import { afterEach, describe, expect, it, vi } from 'vitest'

import { api } from '@/lib/api'

import { MediaLibrary } from '../index'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('media library', () => {
  it('warns when deleting a file that capabilities still reference', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({
      data: {
        success: true,
        data: {
          items: [
            {
              id: 9,
              filename: 'mark.png',
              original_name: 'mark.png',
              mime_type: 'image/png',
              media_kind: 'icon',
              size_bytes: 12,
              created_by: 1,
              created_time: 1,
            },
          ],
          total: 1,
        },
      },
    })
    vi.spyOn(api, 'delete').mockResolvedValue({
      data: {
        success: false,
        message: 'Media is still used by capabilities',
        references: [{ id: 7, public_id: 'audio-asr', name: 'Audio' }],
      },
    })

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={client}>
        <MediaLibrary />
      </QueryClientProvider>
    )

    const user = userEvent.setup()
    expect(await screen.findByText('mark.png')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(
      await screen.findByText(
        'This file is used by audio-asr. Delete it anyway?'
      )
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Force delete' })
    ).toBeInTheDocument()
  })
})
