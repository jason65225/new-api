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
import axios from 'axios'

import { api } from '@/lib/api'

import type { MediaAsset, MediaKind, MediaReference } from './types'

export function mediaPublicUrl(id: number): string {
  return `/api/media/${id}`
}

export async function getMediaAssets(params: {
  p?: number
  page_size?: number
  kind?: string
  keyword?: string
}): Promise<{
  success: boolean
  data?: { items?: MediaAsset[]; total?: number }
  message?: string
}> {
  const res = await api.get('/api/media/', { params })
  return res.data
}

export async function uploadMediaAsset(
  file: File,
  kind: MediaKind,
  onUploadProgress?: (percent: number) => void
): Promise<{ success: boolean; data?: MediaAsset; message?: string }> {
  const form = new FormData()
  form.append('file', file)
  form.append('kind', kind)
  try {
    const res = await api.post('/api/media/upload', form, {
      skipErrorHandler: true,
      onUploadProgress: (event) => {
        if (!onUploadProgress) return
        const total = event.total || file.size
        if (!total) {
          onUploadProgress(0)
          return
        }
        onUploadProgress(
          Math.min(100, Math.round((event.loaded / total) * 100))
        )
      },
    })
    return res.data
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const data = error.response?.data
      if (
        data &&
        typeof data === 'object' &&
        typeof (data as { message?: unknown }).message === 'string' &&
        (data as { message: string }).message.trim()
      ) {
        return {
          success: false,
          message: (data as { message: string }).message,
        }
      }
      if (error.response?.status === 413) {
        return {
          success: false,
          message: 'File exceeds the size limit for this media kind',
        }
      }
      if (error.response?.status) {
        return {
          success: false,
          message: 'Upload failed',
        }
      }
    }
    throw error
  }
}

export async function deleteMediaAsset(
  id: number,
  force = false
): Promise<{
  success: boolean
  message?: string
  references?: MediaReference[]
}> {
  try {
    const res = await api.delete(`/api/media/${id}`, {
      params: force ? { force: true } : undefined,
      skipErrorHandler: true,
    })
    return res.data
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.data) {
      return error.response.data
    }
    throw error
  }
}
