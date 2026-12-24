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
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { toast } from 'sonner'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { api } from '@/lib/api'

import { uploadMediaAsset } from '../api'
import { MediaLibrary } from '../index'

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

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

  it('shows the filename and percent while an upload is in progress', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({
      data: { success: true, data: { items: [], total: 0 } },
    })
    let finishUpload: ((value: unknown) => void) | undefined
    vi.spyOn(api, 'post').mockImplementation((_url, _data, config) => {
      config?.onUploadProgress?.({
        loaded: 40,
        total: 100,
        bytes: 40,
        lengthComputable: true,
      })
      return new Promise((resolve) => {
        finishUpload = resolve
      })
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
    const input = document.querySelector('input[type=file]')
    expect(input).toBeInstanceOf(HTMLInputElement)
    await user.upload(
      input as HTMLInputElement,
      new File(['png-bytes'], 'mark.png', { type: 'image/png' })
    )

    expect(await screen.findByText('mark.png')).toBeInTheDocument()
    expect(screen.getByText('40%')).toBeInTheDocument()
    finishUpload?.({
      data: {
        success: true,
        data: {
          id: 3,
          url: '/api/media/3',
          original_name: 'mark.png',
          media_kind: 'image',
        },
      },
    })
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalled()
    })
  })

  it('shows the backend message when an upload is rejected', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({
      data: { success: true, data: { items: [], total: 0 } },
    })
    vi.spyOn(api, 'post').mockResolvedValue({
      data: {
        success: false,
        message: 'Unsupported file type for this media kind',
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
    const input = document.querySelector('input[type=file]') as HTMLInputElement
    await user.upload(
      input,
      new File(['nope'], 'bad.exe', { type: 'application/octet-stream' })
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unsupported file type for this media kind'
    )
    expect(toast.error).toHaveBeenCalledWith(
      'Unsupported file type for this media kind'
    )
  })
})

describe('media upload api', () => {
  it('reports 413 size-limit failures with a readable message', async () => {
    const error = new AxiosError('Request failed')
    error.response = {
      status: 413,
      data: {},
      statusText: 'Payload Too Large',
      headers: new AxiosHeaders(),
      config: { headers: new AxiosHeaders() },
    }
    vi.spyOn(api, 'post').mockRejectedValue(error)

    await expect(
      uploadMediaAsset(
        new File(['png'], 'huge.png', { type: 'image/png' }),
        'icon'
      )
    ).resolves.toEqual({
      success: false,
      message: 'File exceeds the size limit for this media kind',
    })
  })
})
