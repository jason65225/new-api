import fs from 'node:fs/promises'
import path from 'node:path'

import { LOCALES, collectPublicLocaleKeys } from './public-locale-keys.mjs'

const root = path.resolve('src')
const localesDir = path.join(root, 'i18n/locales')
const en = JSON.parse(await fs.readFile(path.join(localesDir, 'en.json'), 'utf8'))
const required = await collectPublicLocaleKeys(root, Object.keys(en.translation || {}))

let failed = false
for (const locale of LOCALES) {
  const file = path.join(localesDir, 'public', `${locale}.json`)
  const json = JSON.parse(await fs.readFile(file, 'utf8'))
  const translation = json.translation || {}
  const missing = [...required].filter((key) => !(key in translation))
  if (missing.length > 0) {
    failed = true
    console.error(`${locale}: ${missing.length} public keys missing`)
    for (const key of missing.slice(0, 20)) console.error(`  ${key}`)
  }
}

if (failed) process.exit(1)
console.log(`public locale check passed for ${required.size} keys`)
