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
import { useStatus } from '@/hooks/use-status'

function normalizeBaseUrl(value?: string | null): string {
  return (value || '').trim().replace(/\/+$/, '')
}

function readStatusString(
  status: Record<string, unknown> | null | undefined,
  key: string
): string {
  if (!status) return ''
  const direct = status[key]
  if (typeof direct === 'string') return direct
  const nested = status.data
  if (nested && typeof nested === 'object') {
    const value = (nested as Record<string, unknown>)[key]
    if (typeof value === 'string') return value
  }
  return ''
}

export function resolvePublicApiBaseUrl(
  serverAddress?: string | null,
  apiBaseUrl?: string | null
): string {
  const configuredApi = normalizeBaseUrl(apiBaseUrl)
  if (configuredApi) return configuredApi
  const configuredServer = normalizeBaseUrl(serverAddress)
  if (configuredServer) return configuredServer
  if (typeof window !== 'undefined') return window.location.origin
  return ''
}

export function resolvePublicApiBaseUrlFromStatus(
  status: Record<string, unknown> | null | undefined
): string {
  return resolvePublicApiBaseUrl(
    readStatusString(status, 'server_address') ||
      readStatusString(status, 'serverAddress'),
    readStatusString(status, 'api_base_url') ||
      readStatusString(status, 'apiBaseUrl')
  )
}

export function usePublicApiBaseUrl(): string {
  const { status } = useStatus()
  return resolvePublicApiBaseUrlFromStatus(
    status as Record<string, unknown> | null
  )
}
