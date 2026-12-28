#!/usr/bin/env node
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'

const CONFIG_PATH = join(homedir(), '.nocto', 'config.json')

function printHelp() {
  stdout.write(`Nocto CLI

Usage:
  nocto login
  nocto balance
  nocto capabilities [--json]
  nocto run <capability-id> --data '<json>'
  nocto run <capability-id> --input-file <path>
  nocto mcp-config

Environment:
  NOCTO_API_KEY    API key, overrides ~/.nocto/config.json
  NOCTO_BASE_URL   Gateway base URL, overrides ~/.nocto/config.json
`)
}

async function readConfig() {
  try {
    const raw = await readFile(CONFIG_PATH, 'utf8')
    return JSON.parse(raw)
  } catch {
    return {}
  }
}

async function writeConfig(config) {
  await mkdir(dirname(CONFIG_PATH), { recursive: true })
  await writeFile(CONFIG_PATH, `${JSON.stringify(config, null, 2)}\n`, 'utf8')
}

async function resolveAuth() {
  const config = await readConfig()
  const apiKey = process.env.NOCTO_API_KEY || config.apiKey || ''
  const baseUrl = (process.env.NOCTO_BASE_URL || config.baseUrl || '').replace(/\/$/, '')
  if (!apiKey || !baseUrl) {
    throw new Error('Missing API key or base URL. Run `nocto login` or set NOCTO_API_KEY and NOCTO_BASE_URL.')
  }
  return { apiKey, baseUrl }
}

async function request(path, options = {}) {
  const { apiKey, baseUrl } = await resolveAuth()
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })
  const text = await response.text()
  let data = text
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }
  if (!response.ok) {
    const message = typeof data === 'string' ? data : JSON.stringify(data)
    throw new Error(`HTTP ${response.status}: ${message}`)
  }
  return data
}

async function login() {
  const rl = createInterface({ input: stdin, output: stdout })
  const config = await readConfig()
  const baseUrl = (
    await rl.question(`Gateway base URL [${config.baseUrl || 'https://yourdomain.com'}]: `)
  ).trim() || config.baseUrl || 'https://yourdomain.com'
  const apiKey = (await rl.question('API key: ')).trim() || config.apiKey || ''
  rl.close()
  if (!apiKey) {
    throw new Error('API key is required')
  }
  await writeConfig({ apiKey, baseUrl: baseUrl.replace(/\/$/, '') })
  stdout.write(`Saved credentials to ${CONFIG_PATH}\n`)
}

async function balance() {
  const data = await request('/api/usage/token/')
  stdout.write(`${JSON.stringify(data, null, 2)}\n`)
}

async function capabilities(asJson) {
  const { baseUrl } = await resolveAuth()
  const response = await fetch(`${baseUrl}/api/capabilities`)
  const payload = await response.json()
  if (!response.ok || payload?.success === false) {
    throw new Error(payload?.message || `HTTP ${response.status}`)
  }
  const items = Array.isArray(payload?.data) ? payload.data : []
  if (asJson) {
    stdout.write(`${JSON.stringify(items, null, 2)}\n`)
    return
  }
  if (items.length === 0) {
    stdout.write('No enabled capabilities.\n')
    return
  }
  for (const item of items) {
    const price = item.is_free ? 'free' : `${item.price_per_unit ?? ''} ${item.price_unit ?? ''}`.trim()
    stdout.write(`${item.public_id}\t${item.name || ''}\t${item.category || ''}\t${price}\n`)
  }
}

function parseRunArgs(argv) {
  const capabilityId = argv[0]
  let data = ''
  let inputFile = ''
  for (let i = 1; i < argv.length; i++) {
    if (argv[i] === '--data') {
      data = argv[i + 1] || ''
      i++
      continue
    }
    if (argv[i] === '--input-file') {
      inputFile = argv[i + 1] || ''
      i++
    }
  }
  return { capabilityId, data, inputFile }
}

async function runCapability(argv) {
  const { capabilityId, data, inputFile } = parseRunArgs(argv)
  if (!capabilityId) {
    throw new Error('Usage: nocto run <capability-id> --data \'<json>\'')
  }
  let payload = {}
  if (inputFile) {
    payload = JSON.parse(await readFile(inputFile, 'utf8'))
  } else if (data) {
    payload = JSON.parse(data)
  }
  if (!payload.model) payload.model = capabilityId

  const { baseUrl } = await resolveAuth()
  const catalogResponse = await fetch(`${baseUrl}/api/capabilities`)
  const catalog = await catalogResponse.json()
  const items = Array.isArray(catalog?.data) ? catalog.data : []
  const capability = items.find((item) => item.public_id === capabilityId)
  const path = capability?.endpoint_path || '/v1/chat/completions'
  const method = (capability?.http_method || 'POST').toUpperCase()
  const result = await request(path.startsWith('/') ? path : `/${path}`, {
    method,
    body: JSON.stringify(payload),
  })
  stdout.write(`${JSON.stringify(result, null, 2)}\n`)
}

async function mcpConfig() {
  const { apiKey, baseUrl } = await resolveAuth()
  const config = {
    mcpServers: {
      nocto: {
        url: `${baseUrl}/mcp`,
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
      },
    },
  }
  stdout.write(`${JSON.stringify(config, null, 2)}\n`)
}

async function main() {
  const argv = process.argv.slice(2)
  const command = argv[0]
  try {
    if (!command || command === '-h' || command === '--help') {
      printHelp()
      return
    }
    if (command === 'login') {
      await login()
      return
    }
    if (command === 'balance') {
      await balance()
      return
    }
    if (command === 'capabilities') {
      await capabilities(argv.includes('--json'))
      return
    }
    if (command === 'run') {
      await runCapability(argv.slice(1))
      return
    }
    if (command === 'mcp-config') {
      await mcpConfig()
      return
    }
    throw new Error(`Unknown command: ${command}`)
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
    process.exitCode = 1
  }
}

await main()
