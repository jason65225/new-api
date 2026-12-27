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
import { api } from '@/lib/api'

import type { Capability, ProtocolTemplate, PublicCapability } from './types'

export async function getCapabilityProtocols(): Promise<{
  success: boolean
  data?: ProtocolTemplate[]
}> {
  const res = await api.get('/api/capability/protocols')
  return res.data
}

export async function getAdminCapabilities(params: {
  p?: number
  page_size?: number
  keyword?: string
}): Promise<{
  success: boolean
  data?: { items?: Capability[]; total?: number }
}> {
  const res = await api.get('/api/capability/', { params })
  return res.data
}

export async function createCapability(
  data: Partial<Capability>
): Promise<{ success: boolean; data?: Capability; message?: string }> {
  const res = await api.post('/api/capability/', data)
  return res.data
}

export async function updateCapability(
  id: number,
  data: Partial<Capability>
): Promise<{ success: boolean; data?: Capability; message?: string }> {
  const res = await api.put(`/api/capability/${id}`, data)
  return res.data
}

export async function deleteCapability(
  id: number
): Promise<{ success: boolean; message?: string }> {
  const res = await api.delete(`/api/capability/${id}`)
  return res.data
}

export async function getPublicCapabilities(locale?: string): Promise<{
  success: boolean
  data?: PublicCapability[]
}> {
  const res = await api.get('/api/capabilities', {
    params: locale ? { locale } : undefined,
  })
  return res.data
}
