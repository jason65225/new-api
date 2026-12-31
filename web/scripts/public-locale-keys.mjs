import fs from 'node:fs/promises'
import path from 'node:path'
import { parse } from '@babel/parser'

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

const parsedSources = new Map()

function walkAst(node, visit) {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) {
    for (const child of node) walkAst(child, visit)
    return
  }
  if (typeof node.type === 'string') visit(node)
  for (const key of Object.keys(node)) {
    if (key === 'loc' || key === 'extra' || key === 'comments' || key === 'tokens') continue
    const child = node[key]
    if (child && typeof child === 'object') walkAst(child, visit)
  }
}

function unwrap(node) {
  while (
    node &&
    ['ParenthesizedExpression', 'TSAsExpression', 'TSSatisfiesExpression', 'TSNonNullExpression'].includes(node.type)
  ) {
    node = node.expression
  }
  return node
}

// Return possible literal values, including choices made inside t(...).
function literalValues(input) {
  const node = unwrap(input)
  if (!node) return []
  if (node.type === 'StringLiteral') return [node.value]
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) {
    return [node.quasis[0].value.cooked ?? node.quasis[0].value.raw]
  }
  if (node.type === 'ConditionalExpression') {
    return [...literalValues(node.consequent), ...literalValues(node.alternate)]
  }
  if (node.type === 'LogicalExpression') {
    return [...literalValues(node.left), ...literalValues(node.right)]
  }
  if (node.type === 'BinaryExpression' && node.operator === '+') {
    const left = literalValues(node.left)
    const right = literalValues(node.right)
    return left.flatMap((a) => right.map((b) => a + b))
  }
  return []
}

function isTranslationCall(node) {
  if (node.type !== 'CallExpression' && node.type !== 'OptionalCallExpression') return false
  const callee = node.callee
  if (!callee) return false
  let name = ''
  if (callee.type === 'Identifier') name = callee.name
  else if (callee.type === 'MemberExpression' || callee.type === 'OptionalMemberExpression') {
    if (!callee.computed && callee.property.type === 'Identifier') name = callee.property.name
    else if (callee.computed && callee.property.type === 'StringLiteral') name = callee.property.value
  }
  return name === 't' || name === '$t' || /^t[A-Z]/.test(name) || (/[a-z]T$/.test(name) && !name.endsWith('FixedT'))
}

function analyzeSource(source, filename = 'source.tsx') {
  const key = filename + '\0' + source
  if (parsedSources.has(key)) return parsedSources.get(key)
  const ast = parse(source, {
    sourceType: 'module',
    sourceFilename: filename,
    plugins: ['typescript', 'jsx'],
  })
  const values = []
  const calls = []
  walkAst(ast, (node) => {
    if (node.type === 'StringLiteral') values.push(node.value)
    if (node.type === 'TemplateLiteral') {
      if (node.expressions.length === 0) values.push(...literalValues(node))
      else {
        for (const quasi of node.quasis) {
          const text = quasi.value.cooked ?? quasi.value.raw
          if (text) values.push(text)
        }
      }
    }
    if (isTranslationCall(node)) {
      const line = node.loc?.start.line ?? 0
      for (const value of literalValues(node.arguments[0])) {
        if (value) calls.push({ key: value, line, filename })
      }
    }
  })
  const result = { values, calls }
  parsedSources.set(key, result)
  return result
}

export function extractStringLiterals(source, filename = 'source.tsx') {
  const result = analyzeSource(source, filename)
  return [...result.values, ...result.calls.map((call) => call.key)]
}

async function publicSourceFiles(srcRoot) {
  const result = new Set()
  for (const rel of PUBLIC_ROOTS) {
    const files = await walk(path.join(srcRoot, rel))
    for (const file of files) {
      if (!file.includes(path.sep + '_authenticated')) result.add(file)
    }
  }

  return [...result]
}

export async function collectPublicTranslationCalls(srcRoot) {
  const calls = []
  for (const file of await publicSourceFiles(srcRoot)) {
    const source = await fs.readFile(file, 'utf8')
    calls.push(...analyzeSource(source, file).calls)
  }
  return calls
}

export async function collectPublicLocaleKeys(srcRoot, localeKeys) {
  const known = new Set(localeKeys)
  const found = new Set(DYNAMIC_KEY_ALLOWLIST.filter((key) => known.has(key)))
  for (const file of await publicSourceFiles(srcRoot)) {
    const source = await fs.readFile(file, 'utf8')
    const result = analyzeSource(source, file)
    for (const literal of result.values) {
      if (known.has(literal)) found.add(literal)
    }
    for (const call of result.calls) found.add(call.key)
  }
  return found
}
