import fs from 'node:fs/promises'
import path from 'node:path'

import {
  LOCALES,
  collectPublicLocaleKeys,
  collectPublicTranslationCalls,
} from './public-locale-keys.mjs'

const root = path.resolve('src')
const localesDir = path.join(root, 'i18n/locales')
const en = JSON.parse(await fs.readFile(path.join(localesDir, 'en.json'), 'utf8'))
const required = await collectPublicLocaleKeys(root, Object.keys(en.translation || {}))
const calls = await collectPublicTranslationCalls(root)

let failed = false
for (const locale of LOCALES) {
  const file = path.join(localesDir, 'public', locale + '.json')
  const json = JSON.parse(await fs.readFile(file, 'utf8'))
  const translation = json.translation || {}
  const has = (key) => Object.prototype.hasOwnProperty.call(translation, key)
  const missing = [...required].filter((key) => !has(key))
  if (missing.length > 0) {
    failed = true
    console.error(locale + ': ' + missing.length + ' public keys missing')
    for (const key of missing) console.error('  ' + key)
  }
}

const missingCalls = new Map()
const bundles = await Promise.all(
  LOCALES.map(async (locale) => {
    const json = JSON.parse(
      await fs.readFile(path.join(localesDir, 'public', locale + '.json'), 'utf8')
    )
    return { locale, translation: json.translation || {} }
  })
)
for (const call of calls) {
  for (const { locale, translation } of bundles) {
    const value = translation[call.key]
    if (
      !Object.prototype.hasOwnProperty.call(translation, call.key) ||
      typeof value !== 'string' ||
      value.trim() === ''
    ) {
      const id = call.filename + ':' + call.line + ':' + call.key
      if (!missingCalls.has(id)) missingCalls.set(id, { call, locales: [] })
      missingCalls.get(id).locales.push(locale)
    }
  }
}
if (missingCalls.size > 0) {
  failed = true
  console.error(missingCalls.size + ' literal translation calls missing from public locale bundles')
  for (const { call, locales } of missingCalls.values()) {
    console.error(
      '  ' + path.relative(root, call.filename) + ':' + call.line +
      ' ' + JSON.stringify(call.key) + ' [' + locales.join(', ') + ']'
    )
  }
}

if (failed) process.exit(1)
console.log('public locale check passed for ' + required.size + ' keys and ' + calls.length + ' translation calls')
