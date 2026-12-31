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
import { describe, expect, test } from 'vitest'

import type { PublicCapability } from '@/features/capabilities/types'

import { capabilityCardPriceLabel, capabilityPriceSummary } from '../billing'
import { filterPublicCapabilities } from '../catalog'
import { capabilityCodeSample, capabilityRequestExample } from '../code-samples'
import { resolveCapabilityDocSchema } from '../doc-fallback'
import { localizedCapabilityText } from '../locale'

const watermark: PublicCapability = {
  public_id: 'video-watermark-remove',
  name: 'Video watermark removal',
  description: 'Remove watermarks from a video',
  name_i18n: {
    'zh-TW': '影片去浮水印',
    en: 'Video watermark removal',
  },
  description_i18n: {
    en: 'Remove watermarks from a video',
  },
  category: 'video',
  icon_url: '',
  cover_type: '',
  cover_url: '',
  endpoint_path: '/v1/videos',
  http_method: 'POST',
  is_async: true,
  billing_mode: 'per_second',
  price_unit: 'second',
  price_per_unit: 0.02,
  input_price: 0,
  output_price: 0,
  pricing_tiers: {},
  sku_match_key: '',
  sku_prices: [],
  is_free: false,
  doc_schema: {},
  protocol_type: 'tool_async',
}

const llm: PublicCapability = {
  ...watermark,
  public_id: 'nocto-chat',
  name: 'Nocto Chat',
  category: 'llm',
  endpoint_path: '/v1/chat/completions',
  is_async: false,
  billing_mode: 'per_token',
  protocol_type: 'openai_standard',
  doc_schema: {},
}

describe('public catalog helpers', () => {
  test('falls back from zh-TW to English capability names', () => {
    expect(
      localizedCapabilityText({ en: 'Video watermark removal' }, 'zhTW')
    ).toBe('Video watermark removal')
    expect(localizedCapabilityText(watermark.name_i18n, 'zhTW')).toBe(
      '影片去浮水印'
    )
  })

  test('maps homepage watermark aliases onto matching video capabilities', () => {
    const visible = filterPublicCapabilities([watermark, llm], {
      category: 'watermark',
      language: 'en',
    })
    expect(visible.map((item) => item.public_id)).toEqual([
      'video-watermark-remove',
    ])
  })

  test('builds an OpenAI-compatible fallback for LLM capabilities without doc_schema', () => {
    const schema = resolveCapabilityDocSchema(llm)
    expect(schema.endpoint).toBe('/v1/chat/completions')
    expect(schema.parameters.some((item) => item.name === 'messages')).toBe(
      true
    )
  })

  test('emits a Postman-importable cURL sample with English placeholders', () => {
    const schema = resolveCapabilityDocSchema(watermark)
    const curl = capabilityCodeSample(
      'curl',
      schema,
      watermark.public_id,
      'https://gateway.example.com'
    )
    expect(
      curl.startsWith("curl --location 'https://gateway.example.com/")
    ).toBe(true)
    expect(curl).toContain('\n')
    expect(curl).toContain('YOUR_API_KEY')
    expect(curl).not.toContain('-sS')
    expect(curl).not.toMatch(/[\u4e00-\u9fff]/)
  })

  test('emits multipart samples when a capability has a file parameter', () => {
    const schema = resolveCapabilityDocSchema({
      ...llm,
      public_id: 'audio-asr',
      name: 'Audio transcription',
      category: 'audio',
      endpoint_path: '/v1/audio/transcriptions',
      protocol_type: 'xingjian_sync_tool',
      doc_schema: {
        endpoint: '/v1/audio/transcriptions',
        parameters: [
          { name: 'model', type: 'string', required: true },
          { name: 'file', type: 'file', required: true },
        ],
      },
    })
    const curl = capabilityCodeSample(
      'curl',
      schema,
      'audio-asr',
      'https://gateway.example.com'
    )
    expect(
      curl.startsWith(
        "curl --location 'https://gateway.example.com/v1/audio/transcriptions'"
      )
    ).toBe(true)
    expect(curl).toContain("--header 'Authorization: Bearer YOUR_API_KEY'")
    expect(curl).toContain('--form \'model="audio-asr"\'')
    expect(curl).toContain('--form \'file=@"sample.mp3"\'')
    expect(curl).not.toContain('-sS')
    expect(curl).not.toContain('Content-Type: application/json')
    expect(curl).not.toMatch(/[\u4e00-\u9fff]/)

    const python = capabilityCodeSample(
      'python',
      schema,
      'audio-asr',
      'https://gateway.example.com'
    )
    expect(python).toContain('files={')
    expect(python).toContain('open("sample.mp3", "rb")')
    expect(python).not.toContain('Content-Type')

    const node = capabilityCodeSample(
      'node',
      schema,
      'audio-asr',
      'https://gateway.example.com'
    )
    expect(node).toContain('new FormData()')
    expect(node).toContain('fs.readFileSync("sample.mp3")')
    expect(node).not.toContain('Content-Type')
  })

  test('shows TBD instead of a zero price for unconfigured capabilities', () => {
    const unconfigured = { ...watermark, price_per_unit: 0, sku_prices: [] }
    expect(capabilityPriceSummary(unconfigured).status).toBe('tbd')
    expect(capabilityCardPriceLabel(unconfigured, (key) => key)).toBe(
      'Price TBD'
    )
  })

  test('shows a min-max range when SKU prices differ', () => {
    const ranged = {
      ...watermark,
      sku_prices: [
        { value: '720p', label: '720p', price_per_unit: 0.1 },
        { value: '1080p', label: '1080p', price_per_unit: 0.2 },
      ],
    }
    const summary = capabilityPriceSummary(ranged)
    expect(summary.hasDistinctSkuPrices).toBe(true)
    expect(capabilityCardPriceLabel(ranged, (key) => key)).toContain('–')
  })

  test('keeps video prompt options inside prompt and lifts only video_url', () => {
    const subtitle = {
      ...watermark,
      public_id: 'video-subtitle-render',
      sku_prices: [{ value: '720p', label: '720p', price_per_unit: 0.1 }],
      doc_schema: {
        endpoint: '/v1/videos',
        parameters: [{ name: 'model', type: 'string', required: true }],
        example_request: JSON.stringify({
          model: 'video-subtitle-render',
          prompt: JSON.stringify({
            video_url: 'https://cdn.example.com/sample.mp4',
            cues: [{ start: 0, end: 1, text: 'Hello' }],
            style: { font_size: 24 },
          }),
          resolution: '720p',
        }),
      },
    }
    const example = capabilityRequestExample(
      resolveCapabilityDocSchema(subtitle),
      subtitle.public_id,
      subtitle,
      'zh-TW'
    )
    expect(example.video_url).toBe('https://cdn.example.com/sample.mp4')
    expect(example.resolution).toBeUndefined()
    expect(example.cues).toBeUndefined()
    expect(example.style).toBeUndefined()
    expect(example.prompt).toEqual({
      cues: [{ start: 0, end: 1, text: 'Hello' }],
      style: { font_size: 24 },
    })
    expect(JSON.stringify(example).match(/video_url/g)).toHaveLength(1)
  })

  test('forces 480p when the capability supports that tier', () => {
    const vsr = {
      ...watermark,
      public_id: 'video-watermark-remove-vsr',
      sku_prices: [
        {
          value: '480p',
          label: '480p',
          price_per_unit: 0.02,
          is_default: false,
        },
        {
          value: '720p',
          label: '720p',
          price_per_unit: 0.04,
          is_default: true,
        },
        { value: '1080p', label: '1080p', price_per_unit: 0.08 },
      ],
      doc_schema: {
        endpoint: '/v1/videos',
        parameters: [{ name: 'model', type: 'string', required: true }],
        example_request: JSON.stringify({
          model: 'video-watermark-remove-vsr',
          prompt: JSON.stringify({
            video_url: 'https://cdn.example.com/sample.mp4',
            detection: 'auto',
            region_x: 12,
          }),
          resolution: '1080p',
        }),
      },
    }
    const example = capabilityRequestExample(
      resolveCapabilityDocSchema(vsr),
      vsr.public_id,
      vsr
    )
    // Billed by source resolution; the example carries no resolution.
    expect(example.resolution).toBeUndefined()
    expect(example.detection).toBeUndefined()
    expect(example.region_x).toBeUndefined()
    expect(example.prompt).toEqual({
      detection: 'auto',
      region_x: 12,
    })
    expect(JSON.stringify(example).match(/video_url/g)).toHaveLength(1)
  })

  test('lifts prompt.video_url before using the sample fallback', () => {
    const watermarkFromPrompt = {
      ...watermark,
      sku_prices: [
        { value: '480p', label: '480p', price_per_unit: 0.02 },
        { value: '720p', label: '720p', price_per_unit: 0.04 },
      ],
      doc_schema: {
        endpoint: '/v1/videos',
        parameters: [{ name: 'model', type: 'string', required: true }],
        example_request: JSON.stringify({
          model: 'video-watermark-remove',
          prompt: JSON.stringify({
            video_url: 'https://cdn.example.com/from-prompt.mp4',
          }),
          resolution: '720p',
        }),
      },
    }
    const example = capabilityRequestExample(
      resolveCapabilityDocSchema(watermarkFromPrompt),
      watermarkFromPrompt.public_id,
      watermarkFromPrompt
    )
    expect(example.video_url).toBe('https://cdn.example.com/from-prompt.mp4')
    expect(example.prompt).toBeUndefined()
    expect(JSON.stringify(example).match(/video_url/g)).toHaveLength(1)
  })

  test('uses the lowest supported tier when 480p is unavailable', () => {
    const upscale = {
      ...watermark,
      public_id: 'video-upscale',
      sku_prices: [
        { value: '1080p', label: '1080p', price_per_unit: 0.1 },
        { value: '1440p', label: '1440p', price_per_unit: 0.2 },
        { value: '2160p', label: '2160p', price_per_unit: 0.3 },
      ],
      doc_schema: {
        endpoint: '/v1/videos',
        parameters: [{ name: 'model', type: 'string', required: true }],
        example_request: JSON.stringify({
          model: 'video-upscale',
          video_url: 'https://cdn.example.com/sample.mp4',
          resolution: '2160p',
        }),
      },
    }
    const example = capabilityRequestExample(
      resolveCapabilityDocSchema(upscale),
      upscale.public_id,
      upscale
    )
    expect(example.resolution).toBe('1080p')
    expect(example.prompt).toBeUndefined()
  })

  test('replaces cue text inside the stored translate JSON string', () => {
    const storedContent = JSON.stringify({
      source_language: 'zh',
      target_languages: ['en'],
      cues: [
        {
          start_ms: 0,
          end_ms: 1500,
          text: '你好，欢迎使用灵枭平台。',
        },
      ],
    })
    const translate = {
      ...watermark,
      public_id: 'audio-subtitles-translate',
      category: 'audio',
      endpoint_path: '/v1/chat/completions',
      protocol_type: 'xingjian_sync_tool',
      is_async: false,
      doc_schema: {
        endpoint: '/v1/chat/completions',
        parameters: [{ name: 'model', type: 'string', required: true }],
        example_request: JSON.stringify({
          model: 'audio-subtitles-translate',
          messages: [{ role: 'user', content: storedContent }],
        }),
      },
    }
    const example = capabilityRequestExample(
      resolveCapabilityDocSchema(translate),
      translate.public_id,
      translate,
      'zh-TW'
    )
    const messages = example.messages as Array<{ content: string }>
    expect(typeof messages[0].content).toBe('string')
    expect(JSON.parse(messages[0].content)).toEqual({
      source_language: 'zh',
      target_languages: ['en'],
      cues: [
        {
          start_ms: 0,
          end_ms: 1500,
          text: '你好，歡迎使用 Nocto。',
        },
      ],
    })
  })
})
