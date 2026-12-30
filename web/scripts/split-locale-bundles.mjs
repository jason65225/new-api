import fs from 'node:fs/promises'
import path from 'node:path'

import { LOCALES, collectPublicLocaleKeys } from './public-locale-keys.mjs'

const root = path.resolve('src')
const localesDir = path.join(root, 'i18n/locales')
const publicDir = path.join(localesDir, 'public')
const appDir = path.join(localesDir, 'app')

const en = JSON.parse(await fs.readFile(path.join(localesDir, 'en.json'), 'utf8'))
const publicKeys = await collectPublicLocaleKeys(root, Object.keys(en.translation || {}))

await fs.mkdir(publicDir, { recursive: true })
await fs.mkdir(appDir, { recursive: true })

for (const locale of LOCALES) {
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
