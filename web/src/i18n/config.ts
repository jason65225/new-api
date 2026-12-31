/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'

import {
  parsePublicLocalePath,
  urlLocaleToI18n,
} from '@/lib/public-locale'

import { convertDetectedLanguage } from './languages'

type LocaleModule = { default: { translation: Record<string, string> } }

const publicLoaders: Record<string, () => Promise<LocaleModule>> = {
  en: () => import('./locales/public/en.json'),
  zhCN: () => import('./locales/public/zh.json'),
  es: () => import('./locales/public/es.json'),
  fr: () => import('./locales/public/fr.json'),
  ru: () => import('./locales/public/ru.json'),
  ja: () => import('./locales/public/ja.json'),
  vi: () => import('./locales/public/vi.json'),
  zhTW: () => import('./locales/public/zh-TW.json'),
}

const appLoaders: Record<string, () => Promise<LocaleModule>> = {
  en: () => import('./locales/app/en.json'),
  zhCN: () => import('./locales/app/zh.json'),
  es: () => import('./locales/app/es.json'),
  fr: () => import('./locales/app/fr.json'),
  ru: () => import('./locales/app/ru.json'),
  ja: () => import('./locales/app/ja.json'),
  vi: () => import('./locales/app/vi.json'),
  zhTW: () => import('./locales/app/zh-TW.json'),
}

const loadedPublic = new Set<string>()
const loadedApp = new Set<string>()
let languageListenerRegistered = false

function localeCode(language?: string | null): string {
  const detected = convertDetectedLanguage(language || 'en')
  if (detected in publicLoaders) return detected
  return 'en'
}

async function addBundle(
  language: string,
  loader: () => Promise<LocaleModule>
) {
  const mod = await loader()
  const translation = mod.default?.translation || (mod as unknown as { translation: Record<string, string> }).translation
  i18n.addResourceBundle(language, 'translation', translation, true, true)
}

export async function loadPublicLanguage(language?: string | null) {
  const code = localeCode(language)
  let added = false
  if (!loadedPublic.has(code)) {
    await addBundle(code, publicLoaders[code])
    loadedPublic.add(code)
    added = true
  }
  if (code !== 'en' && !loadedPublic.has('en')) {
    await addBundle('en', publicLoaders.en)
    loadedPublic.add('en')
    added = true
  }
  await applyLanguage(code, added)
}

// i18next emits `languageChanged` on every changeLanguage call, even when the
// language stays the same. The listener below reloads bundles through
// loadPublicLanguage, so calling changeLanguage unconditionally re-enters the
// listener forever (RangeError: Maximum call stack size exceeded) and freezes
// the console. Only switch when the normalized language actually differs, and
// never re-enter while a switch is already in flight.
let applyingLanguage = false

async function applyLanguage(code: string, bundleAdded = false) {
  if (applyingLanguage) return
  const current = localeCode(i18n.resolvedLanguage || i18n.language)
  // Already on this language: only re-apply when a bundle was just added, so
  // mounted components re-render with the new translations.
  if (i18n.language && current === code && !bundleAdded) return
  applyingLanguage = true
  try {
    await i18n.changeLanguage(code)
  } finally {
    applyingLanguage = false
  }
}

export async function loadAppLanguage(language?: string | null) {
  const code = localeCode(language || i18n.language)
  await loadPublicLanguage(code)
  if (!loadedApp.has(code)) {
    await addBundle(code, appLoaders[code])
    loadedApp.add(code)
    // Components re-render on `languageChanged`; the language itself did not
    // change here, so re-apply it once to pick up the newly added bundle.
    if (
      !applyingLanguage &&
      localeCode(i18n.resolvedLanguage || i18n.language) === code
    ) {
      applyingLanguage = true
      try {
        await i18n.changeLanguage(code)
      } finally {
        applyingLanguage = false
      }
    }
  }
}

export async function ensureI18n() {
  if (!i18n.isInitialized) {
    await i18n
      .use(LanguageDetector)
      .use(initReactI18next)
      .init({
        resources: {},
        fallbackLng: 'en',
        supportedLngs: ['en', 'zhCN', 'es', 'fr', 'ru', 'ja', 'vi', 'zhTW'],
        load: 'currentOnly',
        nsSeparator: false,
        debug: import.meta.env.DEV,
        interpolation: {
          escapeValue: false,
        },
        detection: {
          order: ['localStorage', 'navigator'],
          caches: [],
          convertDetectedLanguage,
        },
      })
  }
  const initialPublic =
    typeof window !== 'undefined'
      ? parsePublicLocalePath(window.location.pathname)
      : null
  const initialLang = initialPublic?.isPublic
    ? urlLocaleToI18n(initialPublic.locale)
    : i18n.resolvedLanguage || i18n.language
  await loadPublicLanguage(initialLang)
  if (!languageListenerRegistered) {
    languageListenerRegistered = true
    i18n.on('languageChanged', (language) => {
      void loadPublicLanguage(language)
      if (loadedApp.size > 0) void loadAppLanguage(language)
    })
  }
}

export default i18n
