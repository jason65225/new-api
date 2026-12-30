import fs from 'node:fs/promises'
import path from 'node:path'

export const LOCALES = ['en', 'zh', 'zh-TW', 'es', 'fr', 'ja', 'ru', 'vi']

const PUBLIC_ROOTS = [
  'features/home',
  'features/public-catalog',
  'features/auth',
  'features/errors',
  'features/legal',
  'features/about',
  'features/setup',
  'features/pricing',
  'components',
  'hooks',
  'routes',
  'context',
  'lib',
  'i18n',
]

const DYNAMIC_KEY_ALLOWLIST = [
  'OTP',
  'Sign in',
  'Sign up',
  'Reset password',
  'second',
  'call',
  '1M tokens',
  'Per second',
  'Per call',
  'Per token',
  'LLM',
  'Moderation',
  'Video',
  'Image',
  'Audio',
  'Digital human',
  'Other',
  'Capability free',
  'Price TBD',
]

async function walk(dir) {
  const files = []
  let entries = []
  try {
    entries = await fs.readdir(dir, { withFileTypes: true })
  } catch {
    return files
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (['node_modules', 'locales', '__tests__'].includes(entry.name)) continue
      if (full.includes(`${path.sep}_authenticated`)) continue
      files.push(...(await walk(full)))
    } else if (/\.(tsx?|jsx?)$/.test(entry.name)) {
      files.push(full)
    }
  }
  return files
}

export function extractStringLiterals(source) {
  const values = []
  let i = 0
  while (i < source.length) {
    const ch = source[i]
    if (ch === '/' && source[i + 1] === '/') {
      i = source.indexOf('\n', i)
      if (i < 0) break
      continue
    }
    if (ch === '/' && source[i + 1] === '*') {
      const end = source.indexOf('*/', i + 2)
      i = end < 0 ? source.length : end + 2
      continue
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch
      i += 1
      let value = ''
      let interpolated = false
      while (i < source.length) {
        const cur = source[i]
        if (cur === '\\') {
          value += source[i + 1] ?? ''
          i += 2
          continue
        }
        if (quote === '`' && cur === '$' && source[i + 1] === '{') {
          interpolated = true
        }
        if (cur === quote) {
          i += 1
          break
        }
        value += cur
        i += 1
      }
      if (!interpolated && value) values.push(value)
      continue
    }
    i += 1
  }
  return values
}

export async function collectPublicLocaleKeys(srcRoot, localeKeys) {
  const known = new Set(localeKeys)
  const found = new Set(DYNAMIC_KEY_ALLOWLIST.filter((key) => known.has(key)))
  for (const rel of PUBLIC_ROOTS) {
    const files = await walk(path.join(srcRoot, rel))
    for (const file of files) {
      if (file.includes(`${path.sep}_authenticated`)) continue
      const source = await fs.readFile(file, 'utf8')
      for (const literal of extractStringLiterals(source)) {
        if (known.has(literal)) found.add(literal)
      }
    }
  }
  return found
}
