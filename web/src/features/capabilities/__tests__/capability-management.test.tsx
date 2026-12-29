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
import { toast } from 'sonner'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { api } from '@/lib/api'

import { Capabilities } from '../index'
import type { Capability } from '../types'

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

const capability: Capability = {
  id: 7,
  public_id: 'audio-asr',
  upstream_model: 'xj/audio_subtitles_asr',
  channel_id: 0,
  protocol_type: 'xingjian_sync_tool',
  category: 'audio',
  endpoint_path: '/v1/audio/transcriptions',
  http_method: 'POST',
  is_async: false,
  name_i18n:
    '{"zh-CN":"音频转写","zh-TW":"音訊轉寫","en":"Audio transcription"}',
  description_i18n: '{}',
  doc_schema: '{}',
  icon_url: '',
  cover_type: '',
  cover_url: '',
  billing_mode: 'per_call',
  price_unit: 'call',
  price_per_unit: 0.02,
  input_price: 0,
  output_price: 0,
  pricing_tiers: '',
  sku_match_key: '',
  sku_prices: '',
  protocol_config: '',
  is_free: false,
  enabled: true,
  sort_order: 70,
}

function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <Capabilities />
    </QueryClientProvider>
  )
}

function mockCatalog() {
  vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
    if (url === '/api/capability/') {
      return {
        data: { success: true, data: { items: [capability], total: 1 } },
      }
    }
    if (url === '/api/capability/protocols') {
      return {
        data: {
          success: true,
          data: [
            {
              key: 'xingjian_sync_tool',
              name: 'Xingjian sync tool',
              endpoint_path: '/v1/audio/transcriptions',
              http_method: 'POST',
              is_async: false,
              default_doc_schema: '{}',
            },
          ],
        },
      }
    }
    if (url === '/api/channel') {
      return {
        data: {
          success: true,
          data: {
            items: [
              {
                id: 3,
                name: 'Xingjian prod',
                type: 64,
                models: 'xj/audio_subtitles_asr,xj/moderation',
              },
            ],
            total: 1,
          },
        },
      }
    }
    if (url === '/api/media/') {
      return {
        data: { success: true, data: { items: [], total: 0 } },
      }
    }
    throw new Error(`Unexpected GET ${url}`)
  })
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('capability management actions', () => {
  it('opens the create drawer when Create capability is clicked', async () => {
    mockCatalog()
    mount()
    const user = userEvent.setup()
    await screen.findByText('audio-asr')
    await user.click(screen.getByRole('button', { name: 'Create capability' }))
    expect(
      await screen.findByRole('heading', { name: 'Create capability' })
    ).toBeInTheDocument()
  })

  it('opens the edit drawer with the selected capability public ID', async () => {
    mockCatalog()
    mount()
    const user = userEvent.setup()
    await screen.findByText('audio-asr')
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(
      await screen.findByRole('heading', { name: 'Edit capability' })
    ).toBeInTheDocument()
    expect(screen.getByDisplayValue('audio-asr')).toBeInTheDocument()
  })

  it('toggles enable state and shows success feedback', async () => {
    mockCatalog()
    const put = vi.spyOn(api, 'put').mockResolvedValue({
      data: { success: true, data: { ...capability, enabled: false } },
    })
    mount()
    const user = userEvent.setup()
    await screen.findByText('audio-asr')
    await user.click(screen.getByRole('button', { name: 'Disable' }))
    await waitFor(() => {
      expect(put).toHaveBeenCalledWith(
        '/api/capability/7',
        expect.objectContaining({ enabled: false })
      )
    })
    expect(toast.success).toHaveBeenCalled()
  })

  it('opens the six-language modal and SKU table from the edit drawer', async () => {
    mockCatalog()
    mount()
    const user = userEvent.setup()
    await screen.findByText('audio-asr')
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(
      await screen.findByRole('button', {
        name: 'Multilingual Config (6 languages)',
      })
    ).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Multilingual Config (6 languages)' })
    )
    expect(
      await screen.findByRole('heading', {
        name: 'Multilingual Config (6 languages)',
      })
    ).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: '繁體中文' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'English' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Français' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(screen.getByText('Tiered unit price'))
    expect(screen.getByText('Tier pricing')).toBeInTheDocument()
    expect(
      screen.getByRole('tab', { name: 'Visual Editor' })
    ).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Raw JSON' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add tier' }))
    expect(
      screen.getAllByRole('button', { name: 'Delete' }).length
    ).toBeGreaterThan(0)
  })

  it('suggests aggregated upstream capability IDs from configured channels', async () => {
    mockCatalog()
    mount()
    const user = userEvent.setup()
    await screen.findByText('audio-asr')
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    const input = await screen.findByPlaceholderText(
      'Select or type an upstream capability ID'
    )
    await user.click(input)
    expect(await screen.findByText('xj/moderation')).toBeInTheDocument()
  })

  it('shows icon and cover previews and syncs cover type from the picked asset', async () => {
    mockCatalog()
    vi.spyOn(api, 'get').mockImplementation(async (url: string, config) => {
      if (url === '/api/capability/') {
        return {
          data: {
            success: true,
            data: {
              items: [
                {
                  ...capability,
                  icon_url: '/api/media/3',
                  cover_type: 'image',
                  cover_url: '/api/media/4',
                },
              ],
              total: 1,
            },
          },
        }
      }
      if (url === '/api/capability/protocols') {
        return {
          data: {
            success: true,
            data: [
              {
                key: 'xingjian_sync_tool',
                name: 'Xingjian sync tool',
                endpoint_path: '/v1/audio/transcriptions',
                http_method: 'POST',
                is_async: false,
                default_doc_schema: '{}',
              },
            ],
          },
        }
      }
      if (url === '/api/channel') {
        return { data: { success: true, data: { items: [], total: 0 } } }
      }
      if (url === '/api/media/') {
        const kind = (config as { params?: { kind?: string } } | undefined)
          ?.params?.kind
        const items =
          kind === 'video'
            ? [
                {
                  id: 11,
                  filename: 'cover.mp4',
                  original_name: 'cover.mp4',
                  mime_type: 'video/mp4',
                  media_kind: 'video',
                  size_bytes: 20,
                  created_by: 1,
                  created_time: 1,
                  url: '/api/media/11',
                },
              ]
            : []
        return {
          data: {
            success: true,
            data: { items, total: items.length },
          },
        }
      }
      throw new Error(`Unexpected GET ${url}`)
    })
    mount()
    const user = userEvent.setup()
    await screen.findByText('audio-asr')
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(await screen.findByAltText('Icon preview')).toHaveAttribute(
      'src',
      '/api/media/3'
    )
    expect(screen.getByAltText('Cover preview')).toHaveAttribute(
      'src',
      '/api/media/4'
    )
    await user.click(
      screen.getAllByRole('button', { name: 'Choose from Media Library' })[1]
    )
    await user.click(await screen.findByRole('button', { name: /cover.mp4/ }))
    expect(await screen.findByLabelText('Cover preview')).toHaveAttribute(
      'src',
      '/api/media/11'
    )
    expect(screen.getByRole('option', { name: 'Video' })).toHaveProperty(
      'selected',
      true
    )
  })

  it('opens the delete confirm dialog for the selected capability', async () => {
    mockCatalog()
    mount()
    const user = userEvent.setup()
    await screen.findByText('audio-asr')
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(
      await screen.findByRole('heading', { name: 'Delete capability' })
    ).toBeInTheDocument()
  })
})
