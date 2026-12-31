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

export const PUBLIC_LOCALES = [
  'en',
  'zh-TW',
  'ja',
  'fr',
  'ru',
  'vi',
  'es',
] as const

export type PublicLocale = (typeof PUBLIC_LOCALES)[number]

const LOCALE_BY_LOWER: Record<string, PublicLocale> = {
  en: 'en',
  'zh-tw': 'zh-TW',
  ja: 'ja',
  fr: 'fr',
  ru: 'ru',
  vi: 'vi',
  es: 'es',
}

const STATIC_PUBLIC_PATHS = new Set([
  '/',
  '/capabilities',
  '/docs',
  '/pricing',
  '/contact',
  '/privacy',
  '/terms',
  '/about',
  '/rankings',
  '/privacy-policy',
  '/user-agreement',
])

export function isPublicInternalPath(pathname: string): boolean {
  const clean =
    pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname || '/'
  if (STATIC_PUBLIC_PATHS.has(clean)) return true
  if (clean.startsWith('/docs/')) {
    const rest = clean.slice('/docs/'.length)
    return rest.length > 0 && !rest.includes('/')
  }
  if (clean.startsWith('/pricing/')) {
    return true
  }
  return false
}

export function urlLocaleToI18n(locale: PublicLocale): string {
  return locale === 'zh-TW' ? 'zhTW' : locale
}

export function i18nToUrlLocale(language?: string | null): PublicLocale {
  if (!language) return 'en'
  const lower = language.trim().replaceAll('_', '-').toLowerCase()
  if (
    lower === 'zh' ||
    lower === 'zhcn' ||
    lower === 'zhtw' ||
    lower.startsWith('zh-')
  ) {
    return 'zh-TW'
  }
  if (lower === 'ja' || lower.startsWith('ja-')) return 'ja'
  if (lower === 'fr' || lower.startsWith('fr-')) return 'fr'
  if (lower === 'ru' || lower.startsWith('ru-')) return 'ru'
  if (lower === 'vi' || lower.startsWith('vi-')) return 'vi'
  if (lower === 'es' || lower.startsWith('es-')) return 'es'
  return 'en'
}

export type ParsedPublicPath = {
  locale: PublicLocale
  internalPath: string
  isPublic: boolean
  hasLocalePrefix: boolean
}

export function parsePublicLocalePath(pathname: string): ParsedPublicPath {
  const raw = pathname || '/'
  const clean = raw.length > 1 ? raw.replace(/\/+$/, '') : raw
  if (clean === '/') {
    return { locale: 'en', internalPath: '/', isPublic: true, hasLocalePrefix: false }
  }
  const parts = clean.slice(1).split('/')
  const firstLower = (parts[0] || '').toLowerCase()
  const matchedLocale =
    firstLower === 'zh-cn' || firstLower === 'zh-hans' || firstLower === 'zh'
      ? ('zh-TW' as PublicLocale)
      : LOCALE_BY_LOWER[firstLower]

  if (matchedLocale) {
    const rest = parts.length > 1 ? `/${parts.slice(1).join('/')}` : '/'
    if (isPublicInternalPath(rest)) {
      return {
        locale: matchedLocale,
        internalPath: rest,
        isPublic: true,
        hasLocalePrefix: true,
      }
    }
  }

  return {
    locale: 'en',
    internalPath: clean,
    isPublic: isPublicInternalPath(clean),
    hasLocalePrefix: false,
  }
}

export function localizePublicPath(
  internalPath: string,
  locale: PublicLocale
): string {
  const normalized = internalPath.startsWith('/')
    ? internalPath
    : `/${internalPath}`
  const [pathOnly, suffix] = splitPathSuffix(normalized)
  const parsed = parsePublicLocalePath(pathOnly)
  if (!parsed.isPublic) {
    return normalized
  }
  const clean = parsed.internalPath
  if (locale === 'en') {
    return `${clean}${suffix}`
  }
  if (clean === '/') {
    return `/${locale}${suffix}`
  }
  return `/${locale}${clean}${suffix}`
}

function splitPathSuffix(href: string): [string, string] {
  const qIdx = href.indexOf('?')
  const hIdx = href.indexOf('#')
  let cut = -1
  if (qIdx >= 0 && hIdx >= 0) cut = Math.min(qIdx, hIdx)
  else if (qIdx >= 0) cut = qIdx
  else if (hIdx >= 0) cut = hIdx
  if (cut < 0) return [href, '']
  return [href.slice(0, cut), href.slice(cut)]
}

let activePublicLocale: PublicLocale =
  typeof window !== 'undefined'
    ? parsePublicLocalePath(window.location.pathname).locale
    : 'en'

export function getActivePublicLocale(): PublicLocale {
  if (typeof window !== 'undefined') {
    const parsed = parsePublicLocalePath(window.location.pathname)
    if (parsed.isPublic) {
      activePublicLocale = parsed.locale
    }
  }
  return activePublicLocale
}

export function setActivePublicLocale(locale: PublicLocale) {
  activePublicLocale = locale
}

export function rewritePublicInput(url: URL): URL {
  const parsed = parsePublicLocalePath(url.pathname)
  if (parsed.isPublic) {
    activePublicLocale = parsed.locale
    const next = new URL(url.href)
    next.pathname = parsed.internalPath
    return next
  }
  return url
}

let privateLocaleProvider: (() => PublicLocale) | null = null

export function setPrivateLocaleProvider(provider: () => PublicLocale) {
  privateLocaleProvider = provider
}

export function rewritePublicOutput(url: URL): URL {
  const parsed = parsePublicLocalePath(url.pathname)
  if (!parsed.isPublic) {
    return url
  }
  let currentLocale = activePublicLocale
  if (typeof window !== 'undefined') {
    const current = parsePublicLocalePath(window.location.pathname)
    if (current.isPublic) {
      currentLocale = current.locale
    } else if (privateLocaleProvider) {
      currentLocale = privateLocaleProvider()
    }
  }
  const targetLocale = parsed.hasLocalePrefix
    ? parsed.locale
    : currentLocale
  const next = new URL(url.href)
  next.pathname = localizePublicPath(parsed.internalPath, targetLocale)
  return next
}

export function buildLocaleSwitchHref(
  targetLocale: PublicLocale,
  currentPathname?: string,
  currentSearch?: string,
  currentHash?: string
): string {
  const pathname =
    currentPathname ??
    (typeof window !== 'undefined' ? window.location.pathname : '/')
  const search =
    currentSearch ??
    (typeof window !== 'undefined' ? window.location.search : '')
  const hash =
    currentHash ?? (typeof window !== 'undefined' ? window.location.hash : '')
  const parsed = parsePublicLocalePath(pathname)
  if (!parsed.isPublic) {
    return `${pathname}${search}${hash}`
  }
  return `${localizePublicPath(parsed.internalPath, targetLocale)}${search}${hash}`
}

export function detectBrowserSuggestedLocale(): PublicLocale | null {
  if (typeof navigator === 'undefined') return null
  const list =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : navigator.language
        ? [navigator.language]
        : []
  for (const tag of list) {
    if (!tag) continue
    const lower = tag.trim().replaceAll('_', '-').toLowerCase()
    if (lower === 'zh' || lower.startsWith('zh-')) return 'zh-TW'
    if (lower === 'en' || lower.startsWith('en-')) return 'en'
    if (lower === 'ja' || lower.startsWith('ja-')) return 'ja'
    if (lower === 'fr' || lower.startsWith('fr-')) return 'fr'
    if (lower === 'ru' || lower.startsWith('ru-')) return 'ru'
    if (lower === 'vi' || lower.startsWith('vi-')) return 'vi'
    if (lower === 'es' || lower.startsWith('es-')) return 'es'
  }
  return null
}

type LanguageUser = {
  language?: string
  setting?: Record<string, unknown> | string
}

function supportedPreference(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined
  const normalized = value.trim().replaceAll('_', '-').toLowerCase()
  const base = normalized.split('-')[0]
  if (
    !['en', 'zh', 'zhcn', 'zhtw', 'ja', 'fr', 'ru', 'vi', 'es'].includes(base)
  ) {
    return undefined
  }
  return urlLocaleToI18n(i18nToUrlLocale(normalized))
}

export function getSavedPreferredLanguage(
  user?: LanguageUser | null
): string | undefined {
  try {
    const local =
      typeof window !== 'undefined' ? localStorage.getItem('i18nextLng') : null
    const saved = supportedPreference(local)
    if (saved) return saved
  } catch {
    // Storage may be unavailable; fall back to the account preference.
  }
  const account = supportedPreference(user?.language)
  if (account) return account
  if (user?.setting) {
    try {
      const setting =
        typeof user.setting === 'string' ? JSON.parse(user.setting) : user.setting
      return supportedPreference(setting?.language)
    } catch {
      // Ignore invalid account settings.
    }
  }
  return undefined
}

export function persistPreferredLanguage(i18nCode: string) {
  try {
    localStorage.setItem('i18nextLng', i18nCode)
  } catch {
    // Ignore storage failures in restricted contexts.
  }
}

export const LANGUAGE_BANNER_COPY: Record<
  PublicLocale,
  { message: string; switchLabel: string; dismissLabel: string }
> = {
  en: {
    message: 'This page is also available in English.',
    switchLabel: 'Switch to English',
    dismissLabel: 'Dismiss language suggestion',
  },
  'zh-TW': {
    message: '此頁面提供繁體中文版本。',
    switchLabel: '切換至繁體中文',
    dismissLabel: '關閉語言建議',
  },
  ja: {
    message: 'このページは日本語版も利用できます。',
    switchLabel: '日本語に切り替え',
    dismissLabel: '言語の提案を閉じる',
  },
  fr: {
    message: 'Cette page est également disponible en français.',
    switchLabel: 'Passer en français',
    dismissLabel: 'Fermer la suggestion de langue',
  },
  ru: {
    message: 'Эта страница также доступна на русском языке.',
    switchLabel: 'Перейти на русский',
    dismissLabel: 'Закрыть предложение языка',
  },
  vi: {
    message: 'Trang này cũng có phiên bản tiếng Việt.',
    switchLabel: 'Chuyển sang tiếng Việt',
    dismissLabel: 'Đóng gợi ý ngôn ngữ',
  },
  es: {
    message: 'Esta página también está disponible en español.',
    switchLabel: 'Cambiar a español',
    dismissLabel: 'Cerrar sugerencia de idioma',
  },
}
