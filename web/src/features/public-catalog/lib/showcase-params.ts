const INTERNAL_PARAM = /^(sku.*|upstream.*|channel.*)$/i

export type ShowcaseParamRow = {
  key: string
  value: string
  title: string
}

export function showcaseParamRows(
  params: Record<string, unknown> | undefined
): ShowcaseParamRow[] {
  const rows: ShowcaseParamRow[] = []
  for (const [key, value] of Object.entries(params || {})) {
    if (key === 'model' || INTERNAL_PARAM.test(key)) continue
    if (key === 'prompt') {
      const nested = parsePromptValue(value)
      if (nested) {
        for (const [childKey, childValue] of Object.entries(nested)) {
          if (INTERNAL_PARAM.test(childKey)) continue
          rows.push(formatParamRow(childKey, childValue))
        }
        continue
      }
    }
    rows.push(formatParamRow(key, value))
  }
  return rows
}

function parsePromptValue(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed.startsWith('{')) return null
  try {
    const parsed = JSON.parse(trimmed) as unknown
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
  } catch {
    return null
  }
  return null
}

function formatParamRow(key: string, value: unknown): ShowcaseParamRow {
  let full = ''
  if (typeof value === 'string') full = value
  else if (value != null) full = JSON.stringify(value)
  let display = full
  if (typeof value === 'string' && /^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value)
      const name = url.pathname.split('/').filter(Boolean).at(-1)
      if (name) display = name
    } catch {
      display = value
    }
  }
  return { key, value: display, title: full }
}
