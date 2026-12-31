export type DocsSeoState = {
  title: string
  description: string
  capabilityName?: string
} | null

let docsSeo: DocsSeoState = null
const listeners = new Set<() => void>()

export function getDocsSeo(): DocsSeoState {
  return docsSeo
}

export function setDocsSeo(next: DocsSeoState) {
  docsSeo = next
  for (const listener of listeners) listener()
}

export function subscribeDocsSeo(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
