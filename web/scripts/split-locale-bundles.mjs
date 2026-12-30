import fs from 'node:fs/promises'
import path from 'node:path'

const root = path.resolve('src')
const localesDir = path.join(root, 'i18n/locales')
const publicDir = path.join(localesDir, 'public')
const appDir = path.join(localesDir, 'app')
const locales = ['en', 'zh', 'zh-TW', 'es', 'fr', 'ja', 'ru', 'vi']

const publicRoots = [
  'features/home',
  'features/public-catalog',
  'features/auth',
  'features/errors',
  'features/legal',
  'features/about',
  'components',
  'hooks',
  'routes',
  'context',
  'lib',
  'i18n',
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

function collectKeys(source) {
  const keys = new Set()
  const regex = /\bt\(\s*['"`]([^'"`\n]+?)['"`]/g
  let match
  while ((match = regex.exec(source))) keys.add(match[1])
  return keys
}

const publicKeys = new Set()
for (const rel of publicRoots) {
  const files = await walk(path.join(root, rel))
  for (const file of files) {
    if (file.includes(`${path.sep}_authenticated`)) continue
    const source = await fs.readFile(file, 'utf8')
    for (const key of collectKeys(source)) publicKeys.add(key)
  }
}

await fs.mkdir(publicDir, { recursive: true })
await fs.mkdir(appDir, { recursive: true })

for (const locale of locales) {
  const json = JSON.parse(await fs.readFile(path.join(localesDir, `${locale}.json`), 'utf8'))
  const translation = json.translation || {}
  const pub = {}
  const app = {}
  for (const [key, value] of Object.entries(translation)) {
    if (publicKeys.has(key)) pub[key] = value
    else app[key] = value
  }
  await fs.writeFile(path.join(publicDir, `${locale}.json`), JSON.stringify({ translation: pub }, null, 2) + '\n')
  await fs.writeFile(path.join(appDir, `${locale}.json`), JSON.stringify({ translation: app }, null, 2) + '\n')
  console.log(`${locale}: public ${Object.keys(pub).length}, app ${Object.keys(app).length}`)
}
