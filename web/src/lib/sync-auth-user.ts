import { getSelf } from '@/lib/api'
import { useAuthStore, type AuthUser } from '@/stores/auth-store'

let syncGeneration = 0

export function accountDisplayName(user?: {
  display_name?: string
  username?: string
} | null): string {
  const display = user?.display_name?.trim() ?? ''
  if (display && display !== 'Root User') return display
  return user?.username?.trim() || ''
}

export async function syncAuthenticatedUser(
  patch?: Partial<AuthUser>
): Promise<AuthUser | null> {
  const generation = ++syncGeneration
  const current = useAuthStore.getState().auth.user
  if (!current) return null
  if (patch) {
    useAuthStore.getState().auth.setUser({ ...current, ...patch })
  }
  try {
    const response = await getSelf()
    if (generation !== syncGeneration) {
      return useAuthStore.getState().auth.user
    }
    if (!response?.success || !response.data) {
      if (patch) {
        useAuthStore.getState().auth.setUser(current)
      }
      return current
    }
    const next = { ...current, ...(response.data as AuthUser) }
    useAuthStore.getState().auth.setUser(next)
    return next
  } catch {
    if (generation === syncGeneration && patch) {
      useAuthStore.getState().auth.setUser(current)
    }
    return current
  }
}
