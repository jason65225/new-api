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
  const add = (row: ShowcaseParamRow) => rows.push(row)

  for (const [key, value] of Object.entries(params || {})) {
    if (key === 'model' || INTERNAL_PARAM.test(key)) continue
    const parsed = parseStructured(value)
    if (key === 'prompt' && isRecord(parsed)) {
      for (const [childKey, childValue] of Object.entries(parsed)) {
        if (INTERNAL_PARAM.test(childKey)) continue
        appendRows(childKey, childValue, add)
      }
      continue
    }
    appendRows(key, value, add)
  }

  // Keep React keys unique if different parameters flatten to the same name.
  const seen = new Set<string>()
  return rows.map((row) => {
    let key = row.key
    let suffix = 2
    while (seen.has(key)) key = `${row.key} (${suffix++})`
    seen.add(key)
    return key === row.key ? row : { ...row, key }
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function parseStructured(value: unknown): unknown {
  if (typeof value !== 'string') return value
  const trimmed = value.trim()
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return value
  try {
    const parsed: unknown = JSON.parse(trimmed)
    if (parsed && typeof parsed === 'object') return parsed
  } catch {
    // Truncated structured values are handled by readableValue.
  }
  return value
}

function appendRows(
  key: string,
  raw: unknown,
  add: (row: ShowcaseParamRow) => void
): void {
  const value = parseStructured(raw)
  if (key === 'messages' && Array.isArray(value)) {
    for (const message of value) {
      const content = isRecord(message) ? message.content : message
      appendRows('messages', content, add)
    }
    return
  }
  if (key === 'messages' && isRecord(value)) {
    for (const [child, item] of Object.entries(value)) {
      if (!INTERNAL_PARAM.test(child)) appendRows(child, item, add)
    }
    return
  }
  if (isRecord(value)) {
    for (const [child, item] of Object.entries(value)) {
      if (child === 'model' || INTERNAL_PARAM.test(child)) continue
      appendRows(`${key}.${child}`, item, add)
    }
    return
  }
  if (key === 'input') {
    if (Array.isArray(value) && value.some((item) => isRecord(item))) {
      value.forEach((item, index) => {
        if (isRecord(item) && typeof item.text === 'string') {
          add(formatParamRow(index === 0 && value.length === 1 ? key : `${key}[${index + 1}]`, item.text))
        } else if (isRecord(item) && (item.image_url || item.url)) {
          const image = item.image_url || item.url
          const url = isRecord(image) ? image.url : image
          add(formatParamRow(`${key}[${index + 1}]`, url))
        } else {
          appendRows(`${key}[${index + 1}]`, item, add)
        }
      })
      return
    }
  }
  if (key === 'cues' && Array.isArray(value)) {
    const texts = value.map((cue) =>
      isRecord(cue) && typeof cue.text === 'string'
        ? cue.text
        : readableValue(cue)
    )
    add(formatParamRow(key, texts.join(' · ')))
    return
  }
  if (Array.isArray(value)) {
    const values = value.map((item) => readableValue(item))
    const short = values.map((item) => formatParamRow(key, item).value)
    add({ key, value: short.join(', '), title: values.join(', ') })
    return
  }
  add(formatParamRow(key, typeof value === 'string' ? structuredFallback(value) : value))
}

function readableValue(value: unknown): string {
  const parsed = parseStructured(value)
  if (Array.isArray(parsed)) {
    return parsed.map((item) => readableValue(item)).join(', ')
  }
  if (isRecord(parsed)) {
    return Object.entries(parsed)
      .filter(
        ([key, item]) =>
          key !== 'type' &&
          key !== 'model' &&
          !INTERNAL_PARAM.test(key) &&
          item != null
      )
      .map(([key, item]) => {
        const text = readableValue(item)
        return text ? `${key}: ${text}` : ''
      })
      .filter(Boolean)
      .join(' · ')
  }
  if (typeof parsed === 'string') return structuredFallback(parsed)
  return parsed == null ? '' : String(parsed)
}

function structuredFallback(value: string): string {
  const trimmed = value.trim()
  if (/^(\{\s*"|\[\s*[\{\["])/.test(trimmed)) return '…'
  return value
}

function formatParamRow(key: string, value: unknown): ShowcaseParamRow {
  let full = ''
  if (typeof value === 'string') full = value
  else if (value != null) full = String(value)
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
