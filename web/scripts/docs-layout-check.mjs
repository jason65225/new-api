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
/**
 * Manual post-release layout check. Not part of CI.
 *
 *   BASE_URL=https://noctoapi.com bun run docs:layout
 *
 * Default base URL is https://noctoapi.com.
 * Requires Playwright: bunx playwright install chromium
 */
import fs from 'node:fs/promises'
import path from 'node:path'

const baseUrl = (process.env.BASE_URL || 'https://noctoapi.com').replace(/\/+$/, '')
const outDir = process.env.OUT_DIR || path.resolve('docs-layout-report')
const locales = ['zh-TW', 'ru']
const widths = [1440, 390]
const hashes = [
  'quickstart',
  'authentication',
  'explore-capabilities',
  'async-task-polling',
  'error-codes',
  'cli',
  'agent-skill',
  'mcp',
  'moderation-multimodal',
  'video-watermark-remove',
  'video-watermark-remove-audit',
  'video-watermark-remove-vsr',
  'video-upscale',
  'video-subtitle-render',
  'image-watermark-remove',
  'audio-asr',
  'audio-subtitles-auto',
  'audio-subtitles-translate',
]

async function loadPlaywright() {
  try {
    return await import('playwright')
  } catch {
    console.error('Playwright is required. Run: bunx playwright install chromium')
    process.exit(1)
  }
}

const { chromium } = await loadPlaywright()
await fs.mkdir(outDir, { recursive: true })
const browser = await chromium.launch()
const report = []

for (const locale of locales) {
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    await page.addInitScript((value) => {
      localStorage.setItem('i18nextLng', value === 'zh-TW' ? 'zhTW' : value)
    }, locale)
    for (const hash of hashes) {
      const url = `${baseUrl}/docs#${hash}`
      await page.goto(url, { waitUntil: 'networkidle' })
      await page.waitForTimeout(800)
      const offenders = await page.evaluate(() => {
        const nodes = [...document.querySelectorAll('body *')]
        const hits = []
        for (const el of nodes) {
          if (!(el instanceof HTMLElement)) continue
          if (el.closest('[data-scroll-x="true"], .nocto-docs-table, pre, .nocto-docs-code-body, .nocto-docs-example')) {
            continue
          }
          if (el.scrollWidth > el.clientWidth + 1) {
            hits.push({
              tag: el.tagName.toLowerCase(),
              className: el.className?.toString?.().slice(0, 80) || '',
              scrollWidth: el.scrollWidth,
              clientWidth: el.clientWidth,
            })
          }
        }
        return hits.slice(0, 20)
      })
      const shot = path.join(outDir, `${locale}-${width}-${hash}.png`)
      await page.screenshot({ path: shot, fullPage: true })
      if (offenders.length > 0) {
        report.push({ page: `/docs#${hash}`, locale, width, offenders })
      }
    }
    await page.close()
  }
}

await browser.close()
const reportPath = path.join(outDir, 'report.json')
await fs.writeFile(reportPath, JSON.stringify(report, null, 2))
if (report.length === 0) {
  console.log(`docs layout check passed. Screenshots in ${outDir}`)
} else {
  console.log(`docs layout check found ${report.length} overflowing views`)
  for (const item of report) {
    console.log(`- ${item.page} ${item.locale} ${item.width}px`)
    for (const offender of item.offenders) {
      console.log(`    ${offender.tag}.${offender.className} ${offender.scrollWidth}>${offender.clientWidth}`)
    }
  }
  process.exitCode = 1
}
