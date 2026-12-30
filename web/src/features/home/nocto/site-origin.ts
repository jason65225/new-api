export function siteOrigin(status: Record<string, unknown> | undefined): string {
  const server = String(status?.server_address || '').replace(/\/$/, '')
  if (server) return server
  if (typeof window !== 'undefined') return window.location.origin
  return ''
}
