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
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

import { fallbackNoctoRailBounds, measureNoctoRailBounds } from './nocto-rail'
import {
  SOUND_WAVE_SCALE,
  SOUND_WAVE_SIZE,
  computeParticleAlignment,
} from './particle-alignment'

export interface ParticleStageProps {
  slide: number
  iconWhite: string[]
  iconOrange: string[]
  heroRef: RefObject<HTMLElement | null>
  railRef: RefObject<HTMLElement | null>
}

const WINGS_MASK_B64 =
  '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'
const WORLD_MAP_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAALQAAABaCAAAAAA06CMcAAADLElEQVR4nO1a27bjIAiVrvP/v8w8GBNv3MnpzBr3Q1fTCOwQRMSWcnBwcPDfAJxyGJIO6rOaxSaDPvlJGzyaRrB6u5soE2j6YbkQBaH7PilQAIirjYpxKC53VLQfMZiu3Wj2zKrUtCfSCZybNYeqUXK46mPuHp3BdjQdZd1F2eD0fM5QSvn4xff5o79Ey1w1IODpTpgglRgRzR5CZ3cbmxotBDApJKB5pE+an+duKQDQXUVwT0iIqXsEodPx6X6F7WiZG/H78wHJQf1D3QDVu2VXUcyegA28Ub80LnfdAb4a4VKe6CdmAKTnuQ6BPA0sq5Y7stNe1c2ANaiQhJr5ZF2MEdxYcnta97RQIg6v73K15PS0EK9d3fTMSF8huctPrKdJaqo51my22LdNTGCeVOUyo9AgCLsfZdQyY02cpRRmceEVSkgp9XdzUEVA3IRppawAZrmVsgefjN8FadoSHuokkLh33ULO0zB/ESlRAwwvjR+q8PRU76XEi/DSBBuaFdEY1ySVZWJReiV7npQXx71B6jZ57aui0aWrPQAgY3pRfGC5QNaYumACEDQ1cIMUXUuNDVO4kkuUzey8so9p6ZqjnCFTaQrQglDndAKqMp0bZK2nAbFqRJK3aZdG9XBZ1ubs0bVgcnbb6ywsRWgGOMwO6vbyfPAQMnczSfSGx1eKFRKZXjRlsjshSFgRN8olXN0wo0tq6Mn6Ay2EC8Y8Qj8IFLwXA2TZR2Na0LKMlTbSUEpBqJFCHtPZSRPPr2xR8/buaMb+gGaRyfE0owlVo57R84Dd3jYe06lYI74rAG84SPt2yB7c0TGxzqqn0zlfLfltH8ETHrEdurnUWgV8MR04Q0Eb622+dk5EJ2u1WNLOhQfNZqpDNW5eqt6E7BGFoxM3/ZRBGpQzE4oqQHZDRtbOlOffbWXkxvfDI+0U+EEC6d/vq8ZXRCXn2KON0mHSmpml65ds1NoKSgHzn6lexPoHI4h6+pfieTDj7VwoenJvAUsspr/EGUIH+nlUtMCa9v+y7ZaEGpffOQnw4nq5/5inK/w7ly+eirrxxj9mDg4ODg4ODg4ODg4OtvgDmpvAucMgTKUAAAAASUVORK5CYII='

const FOCAL_COUNT = 10000
const AMBIENT_COUNT = 2600
const TOTAL_COUNT = FOCAL_COUNT + AMBIENT_COUNT

interface ShapeData {
  pos: Float32Array // length FOCAL_COUNT * 3 (x, y, z in [-1.1, 1.1], y+ is UP)
  tone: Float32Array // length FOCAL_COUNT (0 = crisp starlight white, 0.5 = warm gold, 1.0 = neon orange)
  size: Float32Array // length FOCAL_COUNT (logical px: 1.3 - 3.1)
  alpha: Float32Array // length FOCAL_COUNT (0.18 - 0.95)
  meta: Float32Array // length FOCAL_COUNT * 4
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function shuffleFocal(data: ShapeData, seed: number): ShapeData {
  const rng = makeRng(seed)
  const idx = new Uint32Array(FOCAL_COUNT)
  for (let i = 0; i < FOCAL_COUNT; i++) idx[i] = i
  for (let i = FOCAL_COUNT - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const t = idx[i]
    idx[i] = idx[j]
    idx[j] = t
  }
  const pos = new Float32Array(FOCAL_COUNT * 3)
  const tone = new Float32Array(FOCAL_COUNT)
  const size = new Float32Array(FOCAL_COUNT)
  const alpha = new Float32Array(FOCAL_COUNT)
  const meta = new Float32Array(FOCAL_COUNT * 4)
  for (let i = 0; i < FOCAL_COUNT; i++) {
    const k = idx[i]
    for (let q = 0; q < 4; q++) meta[i * 4 + q] = data.meta[k * 4 + q]
    pos[i * 3] = data.pos[k * 3]
    pos[i * 3 + 1] = data.pos[k * 3 + 1]
    pos[i * 3 + 2] = data.pos[k * 3 + 2]
    tone[i] = data.tone[k]
    size[i] = data.size[k]
    alpha[i] = data.alpha[k]
  }
  return { pos, tone, size, alpha, meta }
}

/* ------------------------------------------------------------------ */
/* v4 shape builders                                                   */
/* roles: 0 generic, 2 sound ribbon, 3 sound ring/core, 4 globe,        */
/*        5 orbit ring, 6 reference winged owl                          */
/* ------------------------------------------------------------------ */

interface MaskImage {
  w: number
  h: number
  data: Uint8ClampedArray
}

function decodeMask(b64: string): Promise<MaskImage> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const ctx = c.getContext('2d', { willReadFrequently: true })
      if (!ctx) return reject(new Error('2d'))
      ctx.drawImage(img, 0, 0)
      resolve({
        w: img.width,
        h: img.height,
        data: ctx.getImageData(0, 0, img.width, img.height).data,
      })
    }
    img.onerror = () => reject(new Error('decode'))
    img.src = 'data:image/png;base64,' + b64
  })
}

function emptyShape(): ShapeData {
  return {
    pos: new Float32Array(FOCAL_COUNT * 3),
    tone: new Float32Array(FOCAL_COUNT),
    size: new Float32Array(FOCAL_COUNT),
    alpha: new Float32Array(FOCAL_COUNT),
    meta: new Float32Array(FOCAL_COUNT * 4),
  }
}

interface Pen {
  d: ShapeData
  cursor: number
}

function pen(): Pen {
  return { d: emptyShape(), cursor: 0 }
}

function put(
  p: Pen,
  x: number,
  y: number,
  z: number,
  t: number,
  s: number,
  a: number,
  role = 0,
  m1 = 0,
  m2 = 0,
  m3 = 0
): void {
  const i = p.cursor
  if (i >= FOCAL_COUNT) return
  const d = p.d
  d.pos[i * 3] = x
  d.pos[i * 3 + 1] = y
  d.pos[i * 3 + 2] = z
  d.tone[i] = t
  d.size[i] = s
  d.alpha[i] = a
  d.meta[i * 4] = role
  d.meta[i * 4 + 1] = m1
  d.meta[i * 4 + 2] = m2
  d.meta[i * 4 + 3] = m3
  p.cursor++
}

/* Slide 0: Official B2 owl — SOLID filled interior + crisp perimeter + orange eyes */
function buildOwlShape(iconWhite: string[], iconOrange: string[]): ShapeData {
  const S = 640
  const mk = () => {
    const c = document.createElement('canvas')
    c.width = S
    c.height = S
    return c.getContext('2d', { willReadFrequently: true })
  }
  const ctxW = mk()
  const ctxO = mk()
  const p = pen()
  const rng = makeRng(104729)
  if (!ctxW || !ctxO) return p.d

  const applyTransform = (ctx: CanvasRenderingContext2D) => {
    ctx.save()
    const scale = 1.12
    const ox = (S - 502 * scale) * 0.5 - 22 * scale
    const oy = (S - 502 * scale) * 0.5 + 10 * scale
    ctx.translate(ox, oy)
    ctx.scale(scale, scale)
    ctx.translate(72.239, 17.185)
    ctx.scale(0.49598, 0.49598)
    ctx.translate(0, 960)
    ctx.scale(0.1, -0.1)
  }
  applyTransform(ctxW)
  ctxW.fillStyle = '#FFFFFF'
  for (const d of iconWhite) ctxW.fill(new Path2D(d))
  ctxW.restore()
  applyTransform(ctxO)
  ctxO.fillStyle = '#FF6B1A'
  for (const d of iconOrange) ctxO.fill(new Path2D(d))
  ctxO.restore()

  const imgW = ctxW.getImageData(0, 0, S, S).data
  const imgO = ctxO.getImageData(0, 0, S, S).data
  const aW = (x: number, y: number) => imgW[(y * S + x) * 4 + 3]
  const aO = (x: number, y: number) => imgO[(y * S + x) * 4 + 3]

  let minX = S,
    maxX = 0,
    minY = S,
    maxY = 0
  for (let y = 1; y < S - 1; y++) {
    for (let x = 1; x < S - 1; x++) {
      if (Math.max(aW(x, y), aO(x, y)) > 40) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  const cx = (minX + maxX) * 0.5
  const cy = (minY + maxY) * 0.5
  const span = Math.max(maxX - minX, maxY - minY) * 0.52

  const wEdge: number[] = []
  const wInner: number[] = []
  const oAll: number[] = []
  for (let y = 2; y < S - 2; y++) {
    for (let x = 2; x < S - 2; x++) {
      if (aO(x, y) > 110) {
        oAll.push(x, y)
      } else if (aW(x, y) > 110 && aO(x, y) < 60) {
        const edge =
          aW(x - 1, y) < 110 ||
          aW(x + 1, y) < 110 ||
          aW(x, y - 1) < 110 ||
          aW(x, y + 1) < 110 ||
          aW(x - 2, y) < 110 ||
          aW(x + 2, y) < 110 ||
          aW(x, y - 2) < 110 ||
          aW(x, y + 2) < 110 ||
          aO(x - 1, y) > 110 ||
          aO(x + 1, y) > 110 ||
          aO(x, y - 1) > 110 ||
          aO(x, y + 1) > 110
        if (edge) wEdge.push(x, y)
        else wInner.push(x, y)
      }
    }
  }

  const place = (
    pool: number[],
    count: number,
    kind: 'edge' | 'inner' | 'eye'
  ) => {
    const n = pool.length >> 1
    if (!n) return
    for (let i = 0; i < count && p.cursor < FOCAL_COUNT; i++) {
      const k = Math.floor(rng() * n) * 2
      const px = pool[k] + (rng() - 0.5) * (kind === 'inner' ? 1.6 : 0.9)
      const py = pool[k + 1] + (rng() - 0.5) * (kind === 'inner' ? 1.6 : 0.9)
      const nx = ((px - cx) / span) * 0.96
      const ny = -((py - cy) / span) * 0.96
      const r = Math.min(1.1, Math.hypot(nx, ny))
      const dome = Math.sqrt(Math.max(0.05, 1 - Math.min(1, r * r) * 0.72))
      let nz =
        0.3 * dome + 0.05 * Math.cos(nx * Math.PI * 1.1) + (rng() - 0.5) * 0.02
      let t: number, s: number, a: number
      if (kind === 'eye') {
        nz += 0.05
        t = 0.96 + rng() * 0.04
        s = 2.15 + rng() * 0.55
        a = 1.0
      } else if (kind === 'edge') {
        t = 0.0 + rng() * 0.08
        s = 1.75 + rng() * 0.55
        a = 0.96 + rng() * 0.04
      } else {
        // solid fill: slightly varied tone so the body reads as a filled volume, still crisp
        const shade = 0.5 + 0.5 * dome
        t = 0.0 + rng() * 0.1
        s = 1.72 + rng() * 0.5
        a = (0.94 + rng() * 0.06) * (0.94 + 0.06 * shade)
      }
      let eyeCy = 0
      if (kind === 'eye') {
        eyeCy = px < cx ? eyeLeftY : eyeRightY
      }
      put(p, nx, ny, nz, t, s, a, kind === 'eye' ? 1 : 0, eyeCy)
    }
  }

  const eyeSum = [0, 0]
  const eyeN = [0, 0]
  for (let i = 0; i < oAll.length; i += 2) {
    const side = oAll[i] < cx ? 0 : 1
    eyeSum[side] += oAll[i + 1]
    eyeN[side]++
  }
  const eyeLeftY = eyeN[0] ? -((eyeSum[0] / eyeN[0] - cy) / span) * 0.96 : 0
  const eyeRightY = eyeN[1] ? -((eyeSum[1] / eyeN[1] - cy) / span) * 0.96 : 0

  const eyeCount = Math.round(FOCAL_COUNT * 0.055)
  const edgeCount = Math.round(FOCAL_COUNT * 0.25)
  place(oAll, eyeCount, 'eye')
  place(wEdge, edgeCount, 'edge')
  place(wInner, FOCAL_COUNT - p.cursor, 'inner')
  return shuffleFocal(p.d, 911)
}

/* Slide 1: Reference winged owl (user 图1) — solid filled silhouette, 3D arched wings */
function buildWingsShape(mask: MaskImage | null): ShapeData {
  const p = pen()
  const rng = makeRng(208313)
  if (!mask) return p.d
  const { w: W, h: H, data } = mask
  const val = (x: number, y: number) =>
    x < 0 || y < 0 || x >= W || y >= H ? 0 : data[(y * W + x) * 4]
  const body: number[] = []
  const edge: number[] = []
  const eyes: number[] = []
  const tips: number[] = []
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const v = val(x, y)
      if (v > 60 && v < 190) {
        eyes.push(x, y)
      } else if (v >= 190) {
        const isEdge =
          val(x - 1, y) < 190 ||
          val(x + 1, y) < 190 ||
          val(x, y - 1) < 190 ||
          val(x, y + 1) < 190
        if (isEdge) edge.push(x, y)
        else body.push(x, y)
        const ax = Math.abs(x - W / 2) / (W / 2)
        if (ax > 0.86) tips.push(x, y)
      }
    }
  }
  const cx = W / 2
  const cy = H / 2
  const half = W / 2

  const place = (
    pool: number[],
    count: number,
    kind: 'body' | 'edge' | 'eye' | 'tip'
  ) => {
    const n = pool.length >> 1
    if (!n) return
    for (let i = 0; i < count && p.cursor < FOCAL_COUNT; i++) {
      const k = Math.floor(rng() * n) * 2
      const px = pool[k] + (rng() - 0.5) * 1.3
      const py = pool[k + 1] + (rng() - 0.5) * 1.3
      const nx = ((px - cx) / half) * 1.12
      const ny = -((py - cy) / half) * 1.12
      const u = Math.min(1.1, Math.abs(nx) / 1.12)
      // wings arch: chest forward, wingtips sweep back
      let nz =
        0.2 -
        0.42 * u * u +
        0.05 * Math.max(0, -ny) * (1 - u) +
        (rng() - 0.5) * 0.018
      let t: number, s: number, a: number
      if (kind === 'eye') {
        nz += 0.05
        t = 0.92 + rng() * 0.08
        s = 1.8 + rng() * 0.6
        a = 0.9 + rng() * 0.1
      } else if (kind === 'tip') {
        t = 0.45 + rng() * 0.35
        s = 1.7 + rng() * 0.55
        a = 0.92 + rng() * 0.08
      } else if (kind === 'edge') {
        t = 0.0 + rng() * 0.06
        s = 1.7 + rng() * 0.5
        a = 0.98
      } else {
        t = 0.0 + rng() * 0.08
        s = 1.75 + rng() * 0.45
        a = 0.96 + rng() * 0.04
      }
      put(p, nx, ny, nz, t, s, a, 6, u, nx < 0 ? -1 : 1, kind === 'eye' ? 1 : 0)
    }
  }
  // Do not draw forced eyes: mid-tone pixels of the reference are the natural eye/head negative space.
  place(tips, Math.round(FOCAL_COUNT * 0.05), 'tip')
  place(edge, Math.round(FOCAL_COUNT * 0.24), 'edge')
  place(body, FOCAL_COUNT - p.cursor, 'body')
  return shuffleFocal(p.d, 1913)
}

/* Slide 2: 3D acoustic sculpture with live rhythm (roles 2 ribbon, 3 ring) */
function buildSoundWaveShape(): ShapeData {
  const p = pen()
  const rng = makeRng(314159)

  // core
  for (let i = 0; i < 1100; i++) {
    const phi = (i / 1100) * Math.PI * 2 * 3
    const rTube = 0.04 * (0.4 + 0.6 * rng())
    const aTube = rng() * Math.PI * 2
    const R = 0.14 + 0.028 * Math.cos(phi * 2)
    const x = (R + rTube * Math.cos(aTube)) * Math.cos(phi)
    const y = (R + rTube * Math.cos(aTube)) * Math.sin(phi) * 0.92
    const z = rTube * Math.sin(aTube) + 0.06 * Math.sin(phi * 3)
    put(
      p,
      x,
      y,
      z,
      0.92 + rng() * 0.08,
      1.48 + rng() * 0.1,
      0.92 + rng() * 0.08,
      3,
      phi,
      0.0,
      0
    )
  }

  const rings = [
    {
      R: 0.28,
      amp: 0.022,
      freq: 6,
      tiltX: 0.92,
      tiltZ: 0.24,
      count: 760,
      warm: 0.82,
    },
    {
      R: 0.43,
      amp: 0.032,
      freq: 8,
      tiltX: 1.02,
      tiltZ: -0.18,
      count: 940,
      warm: 0.35,
    },
    {
      R: 0.59,
      amp: 0.04,
      freq: 10,
      tiltX: 0.86,
      tiltZ: 0.28,
      count: 1060,
      warm: 0.12,
    },
    {
      R: 0.75,
      amp: 0.036,
      freq: 12,
      tiltX: 1.08,
      tiltZ: -0.22,
      count: 1100,
      warm: 0.08,
    },
    {
      R: 0.91,
      amp: 0.028,
      freq: 14,
      tiltX: 0.96,
      tiltZ: 0.14,
      count: 1000,
      warm: 0.04,
    },
  ]
  rings.forEach((ring, ri) => {
    const cx = Math.cos(ring.tiltX),
      sx = Math.sin(ring.tiltX)
    const cz = Math.cos(ring.tiltZ),
      sz = Math.sin(ring.tiltZ)
    for (let i = 0; i < ring.count; i++) {
      const th = (i / ring.count) * Math.PI * 2 + (rng() - 0.5) * 0.004
      const harmonic = Math.sin(th * ring.freq) * ring.amp
      const rr = ring.R + harmonic + (rng() - 0.5) * 0.006
      const rx = rr * Math.cos(th)
      const ry = rr * Math.sin(th)
      const rz = Math.cos(th * ring.freq) * ring.amp * 0.85
      const y1 = ry * cx - rz * sx
      const z1 = ry * sx + rz * cx
      const x2 = rx * cz - y1 * sz
      const y2 = rx * sz + y1 * cz
      put(
        p,
        x2,
        y2,
        z1,
        0.04 + rng() * 0.08,
        1.42 + rng() * 0.12,
        0.42 + rng() * 0.06,
        3,
        th,
        ri / 4,
        1
      )
    }
  })

  const ribbons = 7
  const remaining = FOCAL_COUNT - p.cursor
  const perRibbon = Math.floor(remaining / ribbons)
  for (let r = 0; r < ribbons; r++) {
    const norm = (r - (ribbons - 1) * 0.5) / ((ribbons - 1) * 0.5)
    const isCenter = r === 3
    const freq = 3.6 + Math.abs(norm) * 2.2
    const phase = r * 0.68
    const ampY = 0.34 - Math.abs(norm) * 0.14
    const zBase = norm * 0.32
    const yBase = norm * 0.11
    const nPts = r === ribbons - 1 ? FOCAL_COUNT - p.cursor : perRibbon
    for (let i = 0; i < nPts; i++) {
      const t = i / Math.max(1, nPts - 1)
      const x = (t - 0.5) * 2.12
      const env = Math.exp(-x * x * 1.35)
      const wave =
        Math.sin(x * freq * Math.PI * 0.55 + phase) * 0.68 +
        Math.sin(x * freq * Math.PI * 1.15 - phase * 0.7) * 0.32
      // thin ribbon: two fine strands
      const strand = (i % 2 === 0 ? 1 : -1) * 0.006
      const y = yBase + wave * ampY * env + strand + (rng() - 0.5) * 0.006
      const z =
        zBase +
        Math.cos(x * freq * Math.PI * 0.55 + phase) * 0.18 * env +
        (rng() - 0.5) * 0.008
      put(
        p,
        x,
        y,
        z,
        0.06 + rng() * 0.08,
        isCenter ? 1.5 + rng() * 0.08 : 1.42 + rng() * 0.12,
        0.68 + 0.06 * env,
        2,
        x,
        r,
        env
      )
    }
  }
  return shuffleFocal(p.d, 2718)
}

/* Slide 3: prominent rotating Earth globe + 3 orbital rings with flowing light */
function buildOrbitShape(world: MaskImage | null): ShapeData {
  const p = pen()
  const rng = makeRng(429137)
  const R = 0.76
  const isLand = (lon: number, lat: number): boolean => {
    if (!world) return false
    const u = Math.floor(((lon + Math.PI) / (Math.PI * 2)) * world.w) % world.w
    const v = Math.max(
      0,
      Math.min(
        world.h - 1,
        Math.floor(((Math.PI / 2 - lat) / Math.PI) * world.h)
      )
    )
    return world.data[(v * world.w + ((u + world.w) % world.w)) * 4] > 127
  }

  // Globe budget: ~5750 = ~4400 land + ~1350 grid. Rings get the remaining ~4250.
  // v6 walked the Fibonacci sphere from the north pole and stopped once the land
  // quota was met, so every continent particle landed above ~25N. Collect land
  // across the WHOLE sphere first, then thin evenly.
  const landTarget = 4400
  const golden = Math.PI * (3 - Math.sqrt(5))
  const FIB = 24000
  const landPts: number[] = []
  for (let fi = 0; fi < FIB; fi++) {
    const yy = 1 - (fi / (FIB - 1)) * 2
    const rad = Math.sqrt(Math.max(0, 1 - yy * yy))
    const th = golden * (fi + 1)
    const lat = Math.asin(Math.max(-1, Math.min(1, yy)))
    const lon = Math.atan2(Math.sin(th) * rad, Math.cos(th) * rad)
    if (!isLand(lon, lat)) continue
    landPts.push(th, yy, rad)
  }
  const landAvail = landPts.length / 3
  const landTake = Math.min(landTarget, landAvail)
  for (let k = 0; k < landTake; k++) {
    const src = Math.floor(((k + 0.5) * landAvail) / landTake) * 3
    const th = landPts[src]
    const yy = landPts[src + 1]
    const rad = landPts[src + 2]
    const th0 = th + 1.15 // Africa / Europe / Asia face +Z at the start
    const x = Math.cos(th0) * rad * R + (rng() - 0.5) * 0.003
    const z = Math.sin(th0) * rad * R + (rng() - 0.5) * 0.003
    const y = yy * R + (rng() - 0.5) * 0.003
    put(p, x, y, z, 0.0 + rng() * 0.03, 1.46 + rng() * 0.08, 1.0, 4, 1, 0, 0)
  }
  // latitude / longitude grid
  const gridTarget = 1350
  for (let i = 0; i < gridTarget; i++) {
    const kind = i % 3
    let lat: number, lon: number
    if (kind === 0) {
      const lats = [-60, -30, 0, 30, 60]
      const li = Math.floor(i / 3) % lats.length
      lat = (lats[li] * Math.PI) / 180
      const nPar = Math.max(24, Math.round(150 * Math.cos(lat)))
      lon = ((Math.floor(i / 15) % nPar) / nPar) * Math.PI * 2
    } else {
      const mi = Math.floor(i / 3) % 12
      lon = (mi / 12) * Math.PI * 2
      const nMer = 72
      lat = (((Math.floor(i / 36) % nMer) + 0.5) / nMer - 0.5) * Math.PI
    }
    const rr = R * 1.004
    const cl = Math.cos(lat)
    put(
      p,
      rr * cl * Math.cos(lon + 1.15),
      rr * Math.sin(lat),
      rr * cl * Math.sin(lon + 1.15),
      0.0,
      1.34 + rng() * 0.1,
      1.0,
      4,
      0,
      0,
      0
    )
  }
  // rim omitted: globe budget stays on spread continents + thin grid

  // orbital rings
  const orbits = [
    { R: 0.9, rx: 1.12, ry: 0.22, rz: 0.34, count: 0, id: 0 },
    { R: 1.01, rx: 0.78, ry: -0.45, rz: -0.52, count: 0, id: 1 },
    { R: 1.11, rx: 1.32, ry: 0.38, rz: -0.18, count: 0, id: 2 },
  ]
  const rot3D = (
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number
  ): [number, number, number] => {
    const cx = Math.cos(rx),
      sx = Math.sin(rx)
    const cy = Math.cos(ry),
      sy = Math.sin(ry)
    const cz = Math.cos(rz),
      sz = Math.sin(rz)
    const y1 = y * cx - z * sx
    const z1 = y * sx + z * cx
    const x2 = x * cy + z1 * sy
    const z2 = -x * sy + z1 * cy
    const x3 = x2 * cz - y1 * sz
    const y3 = x2 * sz + y1 * cz
    return [x3, y3, z2]
  }
  const ringBudget = FOCAL_COUNT - p.cursor
  const per = Math.floor(ringBudget / 3)
  orbits.forEach((orb, oi) => {
    const count = oi === 2 ? FOCAL_COUNT - p.cursor : per
    for (let i = 0; i < count; i++) {
      const th = rng() * Math.PI * 2
      const lane = (i % 2 === 0 ? -1 : 1) * 0.0022
      const rr = orb.R + lane + (rng() - 0.5) * 0.0016
      const [x, y, z] = rot3D(
        rr * Math.cos(th),
        rr * Math.sin(th),
        (rng() - 0.5) * 0.006,
        orb.rx,
        orb.ry,
        orb.rz
      )
      put(
        p,
        x,
        y,
        z,
        0.08 + rng() * 0.06,
        1.42 + rng() * 0.08,
        0.86 + rng() * 0.05,
        5,
        th,
        orb.id,
        0
      )
    }
  })
  return shuffleFocal(p.d, 31337)
}

/* ------------------------------------------------------------------ */
/* WebGL2 Shaders — Additive Stardust with Subtle Depth-of-Field      */
/* ------------------------------------------------------------------ */
const VERT_SRC = `#version 300 es
precision highp float;

in vec3 a_fromPos;
in vec3 a_toPos;
in float a_fromTone;
in float a_toTone;
in float a_fromSize;
in float a_toSize;
in float a_fromAlpha;
in float a_toAlpha;
in vec4 a_seed;
in float a_isAmbient;
in vec4 a_fromMeta;
in vec4 a_toMeta;

uniform float u_time;
uniform float u_globeTime;
uniform float u_progress;
uniform float u_dpr;
uniform vec2 u_res;
uniform vec2 u_centerNdc;
uniform float u_scale;
uniform float u_pointCap;
uniform float u_mobileParticles;
uniform vec2 u_rot;

out float v_tone;
out float v_alpha;
out float v_depth;

void applyLive(vec4 meta, float w, inout vec3 pos, inout float tone, inout float pSize, inout float pAlpha) {
  if (w <= 0.001) return;
  float role = meta.x;

  if (role > 0.5 && role < 1.5) {
    // bird double-blink, ~5.4s cycle: rest, blink, short gap, blink, rest
    float tc = mod(u_time, 5.4);
    float b1 = exp(-pow((tc - 4.41) / 0.062, 2.0));
    float b2 = exp(-pow((tc - 4.87) / 0.062, 2.0));
    float blinkAmt = clamp(max(b1, b2), 0.0, 1.0) * w;
    float o1 = exp(-pow((tc - 4.50) / 0.035, 2.0));
    float o2 = exp(-pow((tc - 4.96) / 0.035, 2.0));
    float glint = clamp(max(o1, o2), 0.0, 1.0) * w;
    pos.y = mix(pos.y, meta.y, blinkAmt * 0.72);
    tone = mix(1.0, 0.52, glint);
    pAlpha = 1.0 - blinkAmt * 0.88;
    return;
  }

  if (role > 5.5) {
    float u = meta.y;
    // v11: stronger, slightly brisker wingbeat (~2.35x sweep)
    float ph = u_time * 1.08;
    float lift = sin(ph) * 0.118 * u * u;
    pos.y += lift * w;
    pos.z += sin(ph - 0.7) * 0.141 * u * u * w;
    pos.x += meta.z * sin(ph) * 0.006 * u * w;
    return;
  }

  if (role > 3.5 && role < 4.5) {
    // Slide 3 globe: slow rotation around a tilted axis (rim ring stays fixed)
    if (meta.y > 1.5) return;
    float ang = u_globeTime * 0.16 * w;
    float c = cos(ang), s = sin(ang);
    vec3 q = vec3(pos.x * c + pos.z * s, pos.y, -pos.x * s + pos.z * c);
    float tl = 0.36;
    float ct = cos(tl), st = sin(tl);
    pos = vec3(q.x * ct - q.y * st, q.x * st + q.y * ct, q.z);
    // front-facing hemisphere slightly brighter
    float front = smoothstep(-0.6, 0.6, pos.z / 0.6);
    // back hemisphere fades so the sphere reads as a solid 3D globe
    pAlpha = mix(pAlpha, min(1.0, pAlpha * mix(0.94, 1.0, front) + 0.04), w);
    return;
  }

  if (role > 4.5 && role < 5.5) {
    // Slide 3 orbital rings: luminous pulses flowing along each ring
    float th = meta.y;
    float id = meta.z;
    float dir = id == 1.0 ? -1.0 : 1.0;
    float ph = th * 3.0 * dir - u_time * (1.15 + id * 0.16) + id * 2.1;
    float head = pow(max(0.0, cos(ph)), 7.0);
    float tail = pow(max(0.0, cos(ph - 0.62 * dir)), 2.4) * 0.72;
    float glow = clamp(head + tail, 0.0, 1.0) * w;
    pAlpha = mix(pAlpha, 0.78, w);
    pAlpha = mix(pAlpha, 0.98, glow);
    tone = mix(0.08, 1.0, smoothstep(0.05, 0.48, glow));
    tone = mix(tone, 0.55, smoothstep(0.70, 1.0, head) * w);
    pSize *= mix(1.0, 1.12, glow);
    return;
  }

  if (role > 1.5 && role < 2.5) {
    // Slide 2 ribbons: multi-harmonic traveling waves with beat envelope
    float x = meta.y;
    float band = meta.z;
    float env = meta.w;
    float beat = 0.55 + 0.45 * sin(u_time * 2.3 + band * 0.9);
    float beat2 = 0.5 + 0.5 * sin(u_time * 3.7 - band * 1.7 + x * 2.0);
    float amp = (0.045 + 0.035 * beat) * (0.6 + 0.4 * beat2);
    float k = 5.2 + band * 0.55;
    float travel = sin(x * k - u_time * (3.2 + band * 0.25) + band * 0.7);
    float travel2 = sin(x * k * 1.9 - u_time * 5.1 + band * 1.3) * 0.35;
    float wv = (travel + travel2) * amp * env;
    pos.y += wv * w;
    pos.z += cos(x * k - u_time * (3.2 + band * 0.25) + band * 0.7) * amp * 0.5 * env * w;
    float packet = pow(smoothstep(-0.05, 0.92, travel), 1.15) * (0.55 + 0.45 * env) * (0.72 + 0.28 * beat);
    packet = clamp(packet, 0.0, 1.0) * w;
    pAlpha = mix(pAlpha, 0.82, w);
    pAlpha = mix(pAlpha, 0.96, packet);
    tone = mix(0.06, 1.0, smoothstep(0.08, 0.55, packet));
    tone = mix(tone, 0.62, smoothstep(0.70, 1.0, packet));
    pSize *= mix(1.0, 1.12, packet);
    return;
  }

  if (role > 2.5 && role < 3.5) {
    // Slide 2 rings / core: acoustic ripples pulsing outward
    float th = meta.y;
    float ri = meta.z;
    float isRing = meta.w;
    float ripple = sin(u_time * 2.6 - ri * 2.4);
    float outward = sin(th * 4.0 - u_time * 2.2 + ri);
    if (isRing > 0.5) {
      float grow = 1.0 + (0.018 * ripple + 0.012 * outward) * w;
      pos.x *= grow;
      pos.y *= grow;
      float crest = pow(smoothstep(-0.05, 0.9, outward), 1.15) * (0.62 + 0.38 * (0.5 + 0.5 * ripple));
      crest = clamp(crest, 0.0, 1.0) * w;
      pAlpha = mix(pAlpha, 0.80, w);
      pAlpha = mix(pAlpha, 0.95, crest);
      tone = mix(0.06, 1.0, smoothstep(0.10, 0.58, crest));
      tone = mix(tone, 0.62, smoothstep(0.72, 1.0, crest));
      pSize *= mix(1.0, 1.12, crest);
    } else {
      float pulse = 1.0 + 0.06 * sin(u_time * 3.1) * w;
      pos *= pulse;
      pAlpha = min(1.0, pAlpha + 0.15 * (0.5 + 0.5 * sin(u_time * 3.1)) * w);
    }
    return;
  }
}

void main() {
  if (a_isAmbient > 0.5) {
    // Lively full-bleed starfield: multi-depth drifting currents + async twinkle
    float phase = a_seed.x * 6.2831853;
    float depth = clamp((a_toPos.z + 0.7) / 1.2, 0.0, 1.0); // 0 far .. 1 near
    float spark = a_isAmbient > 1.5 ? 1.0 : 0.0;

    vec3 p = a_toPos;
    float vx = (0.018 + depth * 0.040) * (spark > 0.5 ? 1.8 : 1.0);
    float driftX = u_time * vx + sin(u_time * (0.10 + a_seed.z * 0.12) + phase) * (0.018 + depth * 0.02);
    float driftY = sin(u_time * (0.16 + a_seed.w * 0.18) + phase * 1.7) * (0.034 + depth * 0.036)
                 + cos(u_time * 0.09 + phase * 0.6) * 0.018
                 - u_time * 0.010 * (0.4 + depth);
    p.x = mod(p.x + driftX + 1.08, 2.16) - 1.08;
    p.y = mod(p.y + driftY + 1.08, 2.16) - 1.08;
    p.x += u_rot.x * (0.05 + depth * 0.16);
    p.y += u_rot.y * (0.05 + depth * 0.16);

    float leftFade = smoothstep(-1.25, -0.15, p.x);
    float freq = 0.7 + a_seed.w * 2.2;
    float s1 = 0.5 + 0.5 * sin(u_time * freq + phase * 3.0);
    float s2 = 0.5 + 0.5 * sin(u_time * freq * 0.37 + a_seed.y * 6.2831853);
    float twinkle = 0.28 + 0.72 * pow(s1, 1.2) * (0.45 + 0.55 * s2);
    // occasional bright flare
    float flare = pow(0.5 + 0.5 * sin(u_time * (0.35 + a_seed.z * 0.4) + a_seed.y * 12.0), 14.0);

    float base = a_toAlpha * (1.0 + depth * 1.15);
    float alpha = base * mix(0.42, 1.0, leftFade) * twinkle + flare * 0.45 * mix(0.4, 1.0, leftFade);
    if (spark > 0.5) alpha = (0.35 + 0.65 * pow(s1, 2.0)) * mix(0.5, 1.0, leftFade);

    gl_Position = vec4(p.x, p.y, 0.0, 1.0);
    float sz = a_toSize * (0.85 + depth * 0.35) + flare * 0.5 + spark * 0.25;
    gl_PointSize = clamp(sz * u_dpr, 1.0 * u_dpr, 2.6 * u_dpr) * mix(1.0, 0.85, u_mobileParticles);
    v_tone = spark > 0.5 ? 0.92 : a_toTone;
    v_alpha = clamp(alpha, 0.05, spark > 0.5 ? 0.98 : 0.95);
    if (u_mobileParticles > 0.5 && a_seed.w > 0.7) v_alpha = 0.0;
    v_depth = 0.35 + depth * 0.6;
    return;
  }

  float delay = a_seed.z * 0.22;
  float lp = clamp((u_progress - delay) / 0.78, 0.0, 1.0);
  float ep = lp * lp * lp * (lp * (lp * 6.0 - 15.0) + 10.0);

  vec3 pos = mix(a_fromPos, a_toPos, ep);
  float tone = mix(a_fromTone, a_toTone, ep);
  float pSize = mix(a_fromSize, a_toSize, ep);
  float pAlpha = mix(a_fromAlpha, a_toAlpha, ep);

  // live per-slide animation, faded in as each particle settles
  float wFrom = 1.0 - smoothstep(0.0, 0.35, lp);
  float wTo = smoothstep(0.62, 1.0, lp);
  applyLive(a_fromMeta, wFrom, pos, tone, pSize, pAlpha);
  applyLive(a_toMeta, wTo, pos, tone, pSize, pAlpha);

  float burst = sin(lp * 3.14159265);
  float az = a_seed.x * 6.2831853;
  float el = (a_seed.y - 0.5) * 3.14159265;
  vec3 radialDir = vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az));

  float leftSweep = -abs(radialDir.x) * (0.48 * a_seed.w) * burst;
  pos.x += radialDir.x * 0.44 * burst + leftSweep;
  pos.y += radialDir.y * 0.34 * burst + sin(u_time * 1.1 + az) * 0.022 * burst;
  pos.z += radialDir.z * 0.52 * burst;

  float idlePhase = a_seed.x * 6.2831853 + a_seed.y * 3.14159;
  pos.x += sin(u_time * 0.55 + idlePhase) * 0.0055;
  pos.y += cos(u_time * 0.48 + idlePhase * 1.2) * 0.0055;

  float cy = cos(u_rot.x), sy = sin(u_rot.x);
  float cx = cos(u_rot.y), sx = sin(u_rot.y);
  vec3 r1 = vec3(pos.x * cy + pos.z * sy, pos.y, -pos.x * sy + pos.z * cy);
  vec3 r2 = vec3(r1.x, r1.y * cx - r1.z * sx, r1.y * sx + r1.z * cx);

  float camDist = 3.35;
  float persp = camDist / max(0.8, camDist - r2.z);

  vec2 ndc;
  ndc.x = u_centerNdc.x + (r2.x * u_scale * persp) / (u_res.x * 0.5);
  ndc.y = u_centerNdc.y + (r2.y * u_scale * persp) / (u_res.y * 0.5);

  float depthFactor = clamp((r2.z + 0.95) * 0.55, 0.0, 1.0);
  float shimmer = 0.90 + 0.10 * sin(u_time * (1.2 + a_seed.w * 1.4) + idlePhase);

  gl_Position = vec4(ndc, 0.0, 1.0);
    gl_PointSize = clamp(pSize * 0.92 * persp * u_dpr, 0.85 * u_dpr, u_pointCap * u_dpr) * mix(1.0, 0.85, u_mobileParticles);
  v_tone = tone;
  v_alpha = clamp(pAlpha * (0.72 + 0.40 * depthFactor) * shimmer * (1.0 - burst * 0.08), 0.06, 1.0);
  v_depth = depthFactor;
}
`

const FRAG_SRC = `#version 300 es
precision highp float;

in float v_tone;
in float v_alpha;
in float v_depth;

out vec4 fragColor;

void main() {
  vec2 uv = gl_PointCoord - vec2(0.5);
  float d = length(uv);
  if (d > 0.5) discard;

  // Clean, crisp, solid anti-aliased micro-dot — NO per-particle halo or fuzzy bloom skirt
  float alpha = (1.0 - smoothstep(0.38, 0.50, d)) * v_alpha;

  vec3 starWhite  = vec3(0.93, 0.96, 1.00);
  vec3 warmGold   = vec3(1.00, 0.84, 0.66);
  vec3 neonOrange = vec3(1.00, 0.48, 0.16);

  vec3 col = v_tone < 0.5
    ? mix(starWhite, warmGold, v_tone * 2.0)
    : mix(warmGold, neonOrange, (v_tone - 0.5) * 2.0);

  // Subtle brightness lift for front-plane dots (depth cue without any halo)
  col *= mix(0.90, 1.12, v_depth);

  fragColor = vec4(col, alpha);
}
`

function projectSculptureXBounds(
  pos: Float32Array,
  rotY: number,
  rotX: number,
  centerX: number,
  scale: number
): { minX: number; maxX: number } {
  const cy = Math.cos(rotY)
  const sy = Math.sin(rotY)
  const cx = Math.cos(rotX)
  const sx = Math.sin(rotX)
  let minX = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  for (let i = 0; i < FOCAL_COUNT; i++) {
    const x = pos[i * 3]
    const y = pos[i * 3 + 1]
    const z = pos[i * 3 + 2]
    const r1x = x * cy + z * sy
    const r1z = -x * sy + z * cy
    const r2x = r1x
    const r2z = y * sx + r1z * cx
    const persp = 3.35 / Math.max(0.8, 3.35 - r2z)
    const px = centerX + r2x * scale * persp
    if (px < minX) minX = px
    if (px > maxX) maxX = px
  }
  return { minX, maxX }
}

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  src: string
): WebGLShader | null {
  const sh = gl.createShader(type)
  if (!sh) return null
  gl.shaderSource(sh, src)
  gl.compileShader(sh)
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    console.error('shader', gl.getShaderInfoLog(sh))
    gl.deleteShader(sh)
    return null
  }
  return sh
}

export function ParticleStage({
  slide,
  iconWhite,
  iconOrange,
  heroRef,
  railRef,
}: ParticleStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const slideRef = useRef<number>(slide)
  const triggerRef = useRef<((next: number) => void) | null>(null)
  const setupRef = useRef<
    | ((
        wingMask: MaskImage | null,
        worldMask: MaskImage | null
      ) => (() => void) | void)
    | null
  >(null)

  useEffect(() => {
    slideRef.current = slide
    if (triggerRef.current) triggerRef.current(slide)
  }, [slide])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    let cancelled = false
    let cleanupInner: (() => void) | null = null
    Promise.all([
      decodeMask(WINGS_MASK_B64).catch(() => null),
      decodeMask(WORLD_MAP_B64).catch(() => null),
    ])
      .then(([wingMask, worldMask]) => {
        if (cancelled) return
        cleanupInner = setupRef.current?.(wingMask, worldMask) ?? null
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
      if (cleanupInner) cleanupInner()
    }
  }, [iconWhite, iconOrange, heroRef, railRef])

  function setup(
    wingMask: MaskImage | null,
    worldMask: MaskImage | null
  ): () => void {
    const canvas = canvasRef.current
    if (!canvas) return () => {}

    const shapes: ShapeData[] = [
      buildOwlShape(iconWhite, iconOrange),
      buildWingsShape(wingMask),
      buildSoundWaveShape(),
      buildOrbitShape(worldMask),
    ]
    // Normalize SoundWave (idx 2) bounding-box center so it aligns dead-center with left Hero copy
    // and stays clear of the right edge arrow
    const shapeScales = [1.0, 1.13, SOUND_WAVE_SCALE, 1.0]
    shapes.forEach((sh, idx) => {
      if (idx === 2) {
        let minX = 1e9,
          maxX = -1e9,
          minY = 1e9,
          maxY = -1e9
        for (let i = 0; i < sh.pos.length; i += 3) {
          const x = sh.pos[i],
            y = sh.pos[i + 1]
          if (x < minX) minX = x
          if (x > maxX) maxX = x
          if (y < minY) minY = y
          if (y > maxY) maxY = y
        }
        const cx = (minX + maxX) * 0.5
        const cy = (minY + maxY) * 0.5
        for (let i = 0; i < sh.pos.length; i += 3) {
          sh.pos[i] = (sh.pos[i] - cx) * SOUND_WAVE_SCALE - 0.04
          sh.pos[i + 1] = (sh.pos[i + 1] - cy) * SOUND_WAVE_SCALE - 0.06
          sh.pos[i + 2] *= SOUND_WAVE_SCALE
        }
      } else {
        const mul = shapeScales[idx]
        if (mul !== 1.0) {
          for (let i = 0; i < sh.pos.length; i++) sh.pos[i] *= mul
        }
      }
    })

    // Bake per-shape desktop fit into vertex positions so slide switches keep
    // global scale / center constant and the morph interpolates size smoothly.
    const fitMul = [0.96, 1.04, 0.92, 1.04] as const
    shapes.forEach((sh, idx) => {
      const mul = fitMul[idx] ?? 1
      const yOff = idx === 0 ? 0.01 : 0
      for (let i = 0; i < FOCAL_COUNT; i++) {
        sh.pos[i * 3] *= mul
        sh.pos[i * 3 + 1] = sh.pos[i * 3 + 1] * mul + yOff
        sh.pos[i * 3 + 2] *= mul
      }
    })
    for (let i = 0; i < shapes[2].size.length; i++) {
      shapes[2].size[i] *= SOUND_WAVE_SIZE
    }

    // Fit each slide into the mobile particle stage.
    type MobileBounds = { w: number; h: number; cx: number; cy: number }
    const mobileBoundsCache: {
      projected?: MobileBounds[]
      flat?: MobileBounds[]
    } = {}
    let mobileLastSlide = slideRef.current
    let mobilePreviousSlide = slideRef.current
    const getMobileFit = (progress: number, flat = false) => {
      if (window.innerWidth > 768) return null
      const key = flat ? 'flat' : 'projected'
      let bounds = mobileBoundsCache[key]
      if (!bounds) {
        bounds = shapes.map((sh) => {
          let minX = Infinity,
            maxX = -Infinity,
            minY = Infinity,
            maxY = -Infinity
          for (let i = 0; i < FOCAL_COUNT; i++) {
            if (sh.alpha[i] <= 0) continue
            const p = flat ? 1 : 3.35 / Math.max(0.8, 3.35 - sh.pos[i * 3 + 2])
            const x = sh.pos[i * 3] * p
            const y = sh.pos[i * 3 + 1] * p
            minX = Math.min(minX, x)
            maxX = Math.max(maxX, x)
            minY = Math.min(minY, y)
            maxY = Math.max(maxY, y)
          }
          return {
            w: Math.max(0.001, maxX - minX),
            h: Math.max(0.001, maxY - minY),
            cx: (minX + maxX) / 2,
            cy: (minY + maxY) / 2,
          }
        })
        mobileBoundsCache[key] = bounds
      }
      const slideIndex = slideRef.current
      if (slideIndex !== mobileLastSlide) {
        mobilePreviousSlide = mobileLastSlide
        mobileLastSlide = slideIndex
      }
      const stage = window.matchMedia(
        '(max-width: 768px) and (max-height: 740px)'
      ).matches
        ? 300
        : 320
      const fit = (index: number) => {
        const b = bounds[index] ?? bounds[0]
        return {
          ...b,
          scale:
            Math.min((stage * 0.85) / b.h, (window.innerWidth * 0.8) / b.w) *
            1.2,
        }
      }
      const from = fit(mobilePreviousSlide)
      const to = fit(slideIndex)
      const t = Math.max(0, Math.min(1, progress))
      const e = t * t * (3 - 2 * t)
      return {
        scale: from.scale + (to.scale - from.scale) * e,
        cx: from.cx + (to.cx - from.cx) * e,
        cy: from.cy + (to.cy - from.cy) * e,
        centerY: 68 + stage / 2,
      }
    }

    // Build shared full-bleed ambient stardust + per-particle deterministic seeds
    const rng = makeRng(777777)
    const seedBuf = new Float32Array(TOTAL_COUNT * 4)
    const isAmbientBuf = new Float32Array(TOTAL_COUNT)

    const fromPos = new Float32Array(TOTAL_COUNT * 3)
    const toPos = new Float32Array(TOTAL_COUNT * 3)
    const fromTone = new Float32Array(TOTAL_COUNT)
    const toTone = new Float32Array(TOTAL_COUNT)
    const fromSize = new Float32Array(TOTAL_COUNT)
    const toSize = new Float32Array(TOTAL_COUNT)
    const fromAlpha = new Float32Array(TOTAL_COUNT)
    const toAlpha = new Float32Array(TOTAL_COUNT)
    const fromMeta = new Float32Array(TOTAL_COUNT * 4)
    const toMeta = new Float32Array(TOTAL_COUNT * 4)

    const initShape = shapes[slideRef.current] ?? shapes[0]
    fromPos.set(initShape.pos, 0)
    toPos.set(initShape.pos, 0)
    fromTone.set(initShape.tone, 0)
    toTone.set(initShape.tone, 0)
    fromSize.set(initShape.size, 0)
    toSize.set(initShape.size, 0)
    fromAlpha.set(initShape.alpha, 0)
    toAlpha.set(initShape.alpha, 0)
    fromMeta.set(initShape.meta, 0)
    toMeta.set(initShape.meta, 0)

    for (let i = 0; i < TOTAL_COUNT; i++) {
      seedBuf[i * 4] = rng()
      seedBuf[i * 4 + 1] = rng()
      seedBuf[i * 4 + 2] = rng()
      seedBuf[i * 4 + 3] = rng()
      if (i >= FOCAL_COUNT) {
        const spark = rng() < 0.07
        isAmbientBuf[i] = spark ? 2.0 : 1.0
        const ax = (rng() * 2 - 1) * 1.06
        const ay = (rng() * 2 - 1) * 1.06
        const az = rng() * 1.2 - 0.7
        fromPos[i * 3] = ax
        fromPos[i * 3 + 1] = ay
        fromPos[i * 3 + 2] = az
        toPos[i * 3] = ax
        toPos[i * 3 + 1] = ay
        toPos[i * 3 + 2] = az
        const isWarm = rng() < 0.12
        let at = 0.02 + rng() * 0.12
        if (spark) {
          at = 0.95
        } else if (isWarm) {
          at = 0.7 + rng() * 0.25
        }
        fromTone[i] = at
        toTone[i] = at
        const asz = spark ? 1.6 + rng() * 0.5 : 1.0 + rng() * 1.0
        fromSize[i] = asz
        toSize[i] = asz
        const aal = 0.42 + rng() * 0.48
        fromAlpha[i] = aal
        toAlpha[i] = aal
      }
    }

    // Initial-load convergence: focal particles begin as faint star-like dots
    // spread across the hero canvas, then gather into slide 1 via the same
    // transition used between slides. Reduced motion keeps the assembled owl.
    const introReduce =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let introPending = !introReduce
    let introClockStarted = false
    if (introPending) {
      const rect0 = canvas.getBoundingClientRect()
      const width = Math.max(320, rect0.width || window.innerWidth)
      const height = Math.max(480, rect0.height || window.innerHeight)
      const heroRectH0 = heroRef.current
        ? heroRef.current.getBoundingClientRect().height
        : 0
      const rail0 =
        measureNoctoRailBounds(railRef.current, canvas) ??
        fallbackNoctoRailBounds(width, window.innerWidth)
      const aligned0 = computeParticleAlignment({
        width,
        height,
        heroHeight: heroRectH0,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        railLeft: rail0.railLeft,
        railRight: rail0.railRight,
      })
      const centerNdcX0 = aligned0.centerNdcX
      const centerNdcY0 = aligned0.centerNdcY
      const scalePx0 = aligned0.scale
      const introRng = makeRng(424242)
      for (let i = 0; i < FOCAL_COUNT; i++) {
        const ndcX = introRng() * 2.04 - 1.02
        const ndcY = introRng() * 2.04 - 1.02
        fromPos[i * 3] = ((ndcX - centerNdcX0) * (width * 0.5)) / scalePx0
        fromPos[i * 3 + 1] = ((ndcY - centerNdcY0) * (height * 0.5)) / scalePx0
        fromPos[i * 3 + 2] = (introRng() - 0.5) * 0.35
        fromTone[i] = introRng() < 0.1 ? 0.55 : 0.04 + introRng() * 0.1
        fromSize[i] = 0.9 + introRng() * 0.7
        fromAlpha[i] = 0.28 + introRng() * 0.34
        fromMeta[i * 4] = 0
        fromMeta[i * 4 + 1] = 0
        fromMeta[i * 4 + 2] = 0
        fromMeta[i * 4 + 3] = 0
      }
    }

    // Shuffle vertex order once so an adaptive drawArrays prefix keeps a mixed subset
    // of sculpture + starfield, with no later buffer rebuild.
    const slotOf = new Uint32Array(TOTAL_COUNT)
    for (let i = 0; i < TOTAL_COUNT; i++) slotOf[i] = i
    {
      const sr = makeRng(424242)
      for (let i = TOTAL_COUNT - 1; i > 0; i--) {
        const j = Math.floor(sr() * (i + 1))
        const t = slotOf[i]
        slotOf[i] = slotOf[j]
        slotOf[j] = t
      }
    }
    const scatter = (
      dst: Float32Array,
      src: Float32Array,
      comps: number,
      start: number,
      count: number
    ) => {
      for (let i = 0; i < count; i++) {
        const li = start + i
        const gi = slotOf[li]
        for (let q = 0; q < comps; q++) {
          dst[gi * comps + q] = src[li * comps + q]
        }
      }
    }
    const gFromPos = new Float32Array(TOTAL_COUNT * 3)
    const gToPos = new Float32Array(TOTAL_COUNT * 3)
    const gFromTone = new Float32Array(TOTAL_COUNT)
    const gToTone = new Float32Array(TOTAL_COUNT)
    const gFromSize = new Float32Array(TOTAL_COUNT)
    const gToSize = new Float32Array(TOTAL_COUNT)
    const gFromAlpha = new Float32Array(TOTAL_COUNT)
    const gToAlpha = new Float32Array(TOTAL_COUNT)
    const gFromMeta = new Float32Array(TOTAL_COUNT * 4)
    const gToMeta = new Float32Array(TOTAL_COUNT * 4)
    const gSeed = new Float32Array(TOTAL_COUNT * 4)
    const gAmbient = new Float32Array(TOTAL_COUNT)
    const packGpu = () => {
      scatter(gFromPos, fromPos, 3, 0, TOTAL_COUNT)
      scatter(gToPos, toPos, 3, 0, TOTAL_COUNT)
      scatter(gFromTone, fromTone, 1, 0, TOTAL_COUNT)
      scatter(gToTone, toTone, 1, 0, TOTAL_COUNT)
      scatter(gFromSize, fromSize, 1, 0, TOTAL_COUNT)
      scatter(gToSize, toSize, 1, 0, TOTAL_COUNT)
      scatter(gFromAlpha, fromAlpha, 1, 0, TOTAL_COUNT)
      scatter(gToAlpha, toAlpha, 1, 0, TOTAL_COUNT)
      scatter(gFromMeta, fromMeta, 4, 0, TOTAL_COUNT)
      scatter(gToMeta, toMeta, 4, 0, TOTAL_COUNT)
      scatter(gSeed, seedBuf, 4, 0, TOTAL_COUNT)
      scatter(gAmbient, isAmbientBuf, 1, 0, TOTAL_COUNT)
    }
    packGpu()

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      premultipliedAlpha: false,
      powerPreference: 'high-performance',
    })

    // Pointer tracking across entire Hero section
    const mouse = { tx: 0, ty: 0, x: 0, y: 0 }
    const heroEl = heroRef.current
    const onMove = (ev: MouseEvent) => {
      const rect = (heroEl || canvas).getBoundingClientRect()
      if (!rect.width || !rect.height) return
      mouse.tx = ((ev.clientX - rect.left) / rect.width - 0.5) * 2
      mouse.ty = ((ev.clientY - rect.top) / rect.height - 0.5) * 2
    }
    const onLeave = () => {
      mouse.tx = 0
      mouse.ty = 0
    }
    window.addEventListener('mousemove', onMove, { passive: true })
    if (heroEl) heroEl.addEventListener('mouseleave', onLeave)

    let raf = 0
    let width = 1440
    let height = 900
    const mobile = window.innerWidth < 768
    const lowEnd =
      (navigator.hardwareConcurrency || 8) <= 4 ||
      ((navigator as Navigator & { deviceMemory?: number }).deviceMemory || 8) <= 4
    let qualityDprCap = mobile || lowEnd ? 1.5 : 2
    let dpr = Math.min(window.devicePixelRatio || 1, qualityDprCap)

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      width = Math.max(320, rect.width || window.innerWidth)
      height = Math.max(480, rect.height || window.innerHeight)
      dpr = Math.min(window.devicePixelRatio || 1, qualityDprCap)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      if (gl) gl.viewport(0, 0, canvas.width, canvas.height)
    }
    resize()
    window.addEventListener('resize', resize)
    const resizeObserver = new ResizeObserver(() => resize())
    resizeObserver.observe(canvas)
    if (heroRef.current) resizeObserver.observe(heroRef.current)
    if (railRef.current) resizeObserver.observe(railRef.current)

    let transStart = introPending ? performance.now() : performance.now() - 2000
    let globeEnter = performance.now()
    let globeWas = slideRef.current === 3
    const TRANS_DURATION = 1450

    if (gl) {
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC)
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC)
      const prog = gl.createProgram()
      if (vs && fs && prog) {
        gl.attachShader(prog, vs)
        gl.attachShader(prog, fs)
        gl.linkProgram(prog)
        gl.useProgram(prog)

        const vao = gl.createVertexArray()
        gl.bindVertexArray(vao)

        const makeBuf = (
          name: string,
          data: Float32Array,
          comps: number,
          usage: number
        ) => {
          const buf = gl.createBuffer()
          gl.bindBuffer(gl.ARRAY_BUFFER, buf)
          gl.bufferData(gl.ARRAY_BUFFER, data, usage)
          const loc = gl.getAttribLocation(prog, name)
          if (loc >= 0) {
            gl.enableVertexAttribArray(loc)
            gl.vertexAttribPointer(loc, comps, gl.FLOAT, false, 0, 0)
          }
          return buf
        }

        const bFromPos = makeBuf('a_fromPos', gFromPos, 3, gl.DYNAMIC_DRAW)
        const bToPos = makeBuf('a_toPos', gToPos, 3, gl.DYNAMIC_DRAW)
        const bFromTone = makeBuf('a_fromTone', gFromTone, 1, gl.DYNAMIC_DRAW)
        const bToTone = makeBuf('a_toTone', gToTone, 1, gl.DYNAMIC_DRAW)
        const bFromSize = makeBuf('a_fromSize', gFromSize, 1, gl.DYNAMIC_DRAW)
        const bToSize = makeBuf('a_toSize', gToSize, 1, gl.DYNAMIC_DRAW)
        const bFromAlpha = makeBuf(
          'a_fromAlpha',
          gFromAlpha,
          1,
          gl.DYNAMIC_DRAW
        )
        const bToAlpha = makeBuf('a_toAlpha', gToAlpha, 1, gl.DYNAMIC_DRAW)
        makeBuf('a_seed', gSeed, 4, gl.STATIC_DRAW)
        makeBuf('a_isAmbient', gAmbient, 1, gl.STATIC_DRAW)
        const bFromMeta = makeBuf('a_fromMeta', gFromMeta, 4, gl.DYNAMIC_DRAW)
        const bToMeta = makeBuf('a_toMeta', gToMeta, 4, gl.DYNAMIC_DRAW)

        const uTime = gl.getUniformLocation(prog, 'u_time')
        const uGlobeTime = gl.getUniformLocation(prog, 'u_globeTime')
        const uProgress = gl.getUniformLocation(prog, 'u_progress')
        const uDpr = gl.getUniformLocation(prog, 'u_dpr')
        const uRes = gl.getUniformLocation(prog, 'u_res')
        const uCenterNdc = gl.getUniformLocation(prog, 'u_centerNdc')
        const uScale = gl.getUniformLocation(prog, 'u_scale')
        const uPointCap = gl.getUniformLocation(prog, 'u_pointCap')
        const uMobileParticles = gl.getUniformLocation(
          prog,
          'u_mobileParticles'
        )
        const uRot = gl.getUniformLocation(prog, 'u_rot')

        gl.enable(gl.BLEND)
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
        gl.disable(gl.DEPTH_TEST)

        const uploadDynamic = () => {
          scatter(gFromPos, fromPos, 3, 0, FOCAL_COUNT)
          scatter(gToPos, toPos, 3, 0, FOCAL_COUNT)
          scatter(gFromTone, fromTone, 1, 0, FOCAL_COUNT)
          scatter(gToTone, toTone, 1, 0, FOCAL_COUNT)
          scatter(gFromSize, fromSize, 1, 0, FOCAL_COUNT)
          scatter(gToSize, toSize, 1, 0, FOCAL_COUNT)
          scatter(gFromAlpha, fromAlpha, 1, 0, FOCAL_COUNT)
          scatter(gToAlpha, toAlpha, 1, 0, FOCAL_COUNT)
          scatter(gFromMeta, fromMeta, 4, 0, FOCAL_COUNT)
          scatter(gToMeta, toMeta, 4, 0, FOCAL_COUNT)
          gl.bindBuffer(gl.ARRAY_BUFFER, bFromPos)
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, gFromPos)
          gl.bindBuffer(gl.ARRAY_BUFFER, bToPos)
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, gToPos)
          gl.bindBuffer(gl.ARRAY_BUFFER, bFromTone)
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, gFromTone)
          gl.bindBuffer(gl.ARRAY_BUFFER, bToTone)
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, gToTone)
          gl.bindBuffer(gl.ARRAY_BUFFER, bFromSize)
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, gFromSize)
          gl.bindBuffer(gl.ARRAY_BUFFER, bToSize)
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, gToSize)
          gl.bindBuffer(gl.ARRAY_BUFFER, bFromAlpha)
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, gFromAlpha)
          gl.bindBuffer(gl.ARRAY_BUFFER, bToAlpha)
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, gToAlpha)
          gl.bindBuffer(gl.ARRAY_BUFFER, bFromMeta)
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, gFromMeta)
          gl.bindBuffer(gl.ARRAY_BUFFER, bToMeta)
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, gToMeta)
        }

        triggerRef.current = (next: number) => {
          const now = performance.now()
          const curProg = Math.min(
            1,
            Math.max(0, (now - transStart) / TRANS_DURATION)
          )
          // Snapshot current interpolated state into from* so rapid clicks never jump
          for (let i = 0; i < FOCAL_COUNT; i++) {
            const delay = seedBuf[i * 4 + 2] * 0.22
            const lp = Math.min(1, Math.max(0, (curProg - delay) / 0.78))
            const ep = lp * lp * lp * (lp * (lp * 6 - 15) + 10)
            fromPos[i * 3] =
              fromPos[i * 3] + (toPos[i * 3] - fromPos[i * 3]) * ep
            fromPos[i * 3 + 1] =
              fromPos[i * 3 + 1] + (toPos[i * 3 + 1] - fromPos[i * 3 + 1]) * ep
            fromPos[i * 3 + 2] =
              fromPos[i * 3 + 2] + (toPos[i * 3 + 2] - fromPos[i * 3 + 2]) * ep
            fromTone[i] = fromTone[i] + (toTone[i] - fromTone[i]) * ep
            fromSize[i] = fromSize[i] + (toSize[i] - fromSize[i]) * ep
            fromAlpha[i] = fromAlpha[i] + (toAlpha[i] - fromAlpha[i]) * ep
            const msrc = ep > 0.5 ? toMeta : fromMeta
            for (let q = 0; q < 4; q++) fromMeta[i * 4 + q] = msrc[i * 4 + q]
          }
          const target = shapes[next] ?? shapes[0]
          toPos.set(target.pos, 0)
          toTone.set(target.tone, 0)
          toSize.set(target.size, 0)
          toAlpha.set(target.alpha, 0)
          toMeta.set(target.meta, 0)
          uploadDynamic()
          transStart = now
          if (reduceMotion) {
            running = inView && pageVisible
            if (running) raf = requestAnimationFrame(render)
          }
        }

        const startTime = performance.now()
        const reduceMotion = window.matchMedia(
          '(prefers-reduced-motion: reduce)'
        ).matches
        let drawCount = mobile || lowEnd ? Math.floor(TOTAL_COUNT * 0.45) : TOTAL_COUNT
        let qualityStepped = false
        let slowFrames = 0
        let slowMs = 0
        let lastFrame = 0
        let inView = true
        let pageVisible = !document.hidden
        let running = false
        const dbg = window as unknown as {
          __noctoPerf?: Record<string, number | boolean>
        }
        dbg.__noctoPerf = {
          frames: 0,
          paused: false,
          stepped: false,
          drawCount: TOTAL_COUNT,
          dpr,
        }

        const rendererName = (() => {
          const ext = gl.getExtension('WEBGL_debug_renderer_info')
          return ext
            ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
            : String(gl.getParameter(gl.RENDERER))
        })()
        const softwareGL = /swiftshader|llvmpipe|softpipe|software/i.test(
          rendererName
        )

        const syncLoop = () => {
          const shouldRun = inView && pageVisible
          if (dbg.__noctoPerf) dbg.__noctoPerf.paused = !shouldRun
          if (shouldRun && !running) {
            running = true
            lastFrame = 0
            raf = requestAnimationFrame(render)
          } else if (!shouldRun && running) {
            running = false
            cancelAnimationFrame(raf)
            raf = 0
          }
        }

        const io = new IntersectionObserver(
          (entries) => {
            inView = entries.some(
              (e) => e.isIntersecting && e.intersectionRatio > 0.02
            )
            syncLoop()
          },
          { threshold: [0, 0.02, 0.1] }
        )
        io.observe(canvas)
        const onVis = () => {
          pageVisible = !document.hidden
          syncLoop()
        }
        document.addEventListener('visibilitychange', onVis)

        const render = (now: number) => {
          if (!running) return
          if (lastFrame > 0 && !qualityStepped && !softwareGL) {
            const dt = now - lastFrame
            if (dt > 30 && dt < 250) {
              slowFrames++
              slowMs += dt
            } else if (dt <= 30) {
              slowFrames = 0
              slowMs = 0
            }
            if (slowFrames >= 90 && slowMs >= 1500) {
              qualityStepped = true
              qualityDprCap = 1
              drawCount = Math.floor(TOTAL_COUNT * 0.65)
              resize()
              if (dbg.__noctoPerf) {
                dbg.__noctoPerf.stepped = true
                dbg.__noctoPerf.drawCount = drawCount
                dbg.__noctoPerf.dpr = dpr
              }
            }
          }
          lastFrame = now
          if (dbg.__noctoPerf) {
            dbg.__noctoPerf.frames = Number(dbg.__noctoPerf.frames) + 1
          }

          const onGlobe = slideRef.current === 3
          if (onGlobe && !globeWas) globeEnter = now
          globeWas = onGlobe
          const tSec = reduceMotion ? 0 : (now - startTime) * 0.001
          const progVal = Math.min(
            1,
            Math.max(0, (now - transStart) / TRANS_DURATION)
          )

          mouse.x += (mouse.tx - mouse.x) * 0.05
          mouse.y += (mouse.ty - mouse.y) * 0.05

          // Calm, subtle idle breathing & mouse parallax (zero aggressive spin)
          const rotY = Math.sin(tSec * 0.32) * 0.06 + mouse.x * 0.1
          const rotX = Math.cos(tSec * 0.25) * 0.028 - mouse.y * 0.065

          const heroRectH = heroEl ? heroEl.getBoundingClientRect().height : 0
          const rail =
            measureNoctoRailBounds(railRef.current, canvas) ??
            fallbackNoctoRailBounds(width, window.innerWidth)
          const aligned = computeParticleAlignment({
            width,
            height,
            heroHeight: heroRectH,
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight,
            railLeft: rail.railLeft,
            railRight: rail.railRight,
          })
          const mobileFit = getMobileFit(progVal)
          const scalePx = mobileFit ? mobileFit.scale : aligned.scale
          const centerNdcX = mobileFit
            ? aligned.centerNdcX - (mobileFit.cx * scalePx) / (width * 0.5)
            : aligned.centerNdcX
          const centerNdcY = mobileFit
            ? -((mobileFit.centerY / height) * 2 - 1) -
              (mobileFit.cy * scalePx) / (height * 0.5)
            : aligned.centerNdcY
          const sculptureX = projectSculptureXBounds(
            toPos,
            rotY,
            rotX,
            aligned.centerX,
            scalePx
          )
          const debugWindow = window as unknown as {
            __noctoRail?: { railLeft: number; railRight: number }
            __noctoSculptureX?: { minX: number; maxX: number }
          }
          debugWindow.__noctoRail = {
            railLeft: aligned.railLeft,
            railRight: aligned.railRight,
          }
          debugWindow.__noctoSculptureX = sculptureX

          gl.clearColor(0, 0, 0, 0)
          gl.clear(gl.COLOR_BUFFER_BIT)

          gl.uniform1f(uTime, tSec)
          const globeSec = reduceMotion ? 0 : (now - globeEnter) * 0.001
          gl.uniform1f(uGlobeTime, globeSec)
          gl.uniform1f(uProgress, progVal)
          gl.uniform1f(uDpr, dpr)
          gl.uniform2f(uRes, width, height)
          gl.uniform2f(uCenterNdc, centerNdcX, centerNdcY)
          gl.uniform1f(uScale, scalePx)
          gl.uniform1f(
            uPointCap,
            slideRef.current === 2 ? 3.3 * SOUND_WAVE_SIZE : 3.3
          )
          gl.uniform1f(uMobileParticles, mobileFit ? 1 : 0)
          gl.uniform2f(uRot, rotY, rotX)

          gl.drawArrays(gl.POINTS, 0, drawCount)
          if (canvas.style.opacity !== '1') canvas.style.opacity = '1'
          if (introPending && !introClockStarted) {
            introClockStarted = true
            transStart = performance.now()
            ;(
              window as unknown as { __noctoParticlesReady?: boolean }
            ).__noctoParticlesReady = true
            window.dispatchEvent(new Event('nocto-particles-ready'))
          }
          if (reduceMotion && progVal >= 1) {
            running = false
            raf = 0
            return
          }
          raf = requestAnimationFrame(render)
        }

        running = true
        raf = requestAnimationFrame(render)

        return () => {
          running = false
          cancelAnimationFrame(raf)
          io.disconnect()
          document.removeEventListener('visibilitychange', onVis)
          window.removeEventListener('resize', resize)
          resizeObserver.disconnect()
          window.removeEventListener('mousemove', onMove)
          if (heroEl) heroEl.removeEventListener('mouseleave', onLeave)
          triggerRef.current = null
        }
      }
    }

    // Graceful 2D crisp micro-dot fallback only if WebGL2 is unavailable
    const ctx2d = canvas.getContext('2d')
    if (!ctx2d) return () => undefined
    triggerRef.current = (next: number) => {
      fromPos.set(toPos, 0)
      const target = shapes[next] ?? shapes[0]
      toPos.set(target.pos, 0)
      toTone.set(target.tone, 0)
      transStart = performance.now()
    }
    if (introPending) transStart = performance.now()
    const render2d = (now: number) => {
      const progVal = Math.min(
        1,
        Math.max(0, (now - transStart) / TRANS_DURATION)
      )
      const ep = progVal * progVal * (3 - 2 * progVal)
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx2d.clearRect(0, 0, width, height)
      ctx2d.globalCompositeOperation = 'source-over'
      const heroRectH2 = heroEl ? heroEl.getBoundingClientRect().height : 0
      const rail2 =
        measureNoctoRailBounds(railRef.current, canvas) ??
        fallbackNoctoRailBounds(width, window.innerWidth)
      const aligned2 = computeParticleAlignment({
        width,
        height,
        heroHeight: heroRectH2,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        railLeft: rail2.railLeft,
        railRight: rail2.railRight,
      })
      const mobileFit = getMobileFit(progVal, true)
      const sc = mobileFit ? mobileFit.scale : aligned2.scale
      const cx = mobileFit
        ? aligned2.centerX - mobileFit.cx * sc
        : aligned2.centerX
      const cy = mobileFit
        ? mobileFit.centerY + mobileFit.cy * sc
        : aligned2.centerY
      for (let i = 0; i < FOCAL_COUNT; i += 2) {
        const x = fromPos[i * 3] + (toPos[i * 3] - fromPos[i * 3]) * ep
        const y =
          fromPos[i * 3 + 1] + (toPos[i * 3 + 1] - fromPos[i * 3 + 1]) * ep
        const t = toTone[i]
        ctx2d.fillStyle =
          t > 0.6 ? 'rgba(255,112,32,0.92)' : 'rgba(236,243,255,0.82)'
        const dot =
          (slideRef.current === 2 ? 1.35 * SOUND_WAVE_SIZE : 1.35) *
          (mobileFit ? 0.85 : 1)
        ctx2d.fillRect(cx + x * sc, cy - y * sc, dot, dot)
      }
      if (
        !(window as unknown as { __noctoParticlesReady?: boolean })
          .__noctoParticlesReady
      ) {
        if (introPending) transStart = now
        ;(
          window as unknown as { __noctoParticlesReady?: boolean }
        ).__noctoParticlesReady = true
        window.dispatchEvent(new Event('nocto-particles-ready'))
      }
      raf = requestAnimationFrame(render2d)
    }
    raf = requestAnimationFrame(render2d)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      resizeObserver.disconnect()
      window.removeEventListener('mousemove', onMove)
      if (heroEl) heroEl.removeEventListener('mouseleave', onLeave)
      triggerRef.current = null
    }
  }

  useLayoutEffect(() => {
    setupRef.current = setup
  })

  return (
    <>
    <div
      aria-hidden='true'
      data-particle-poster='true'
      style={{
        position: 'absolute',
        inset: 0,
        background: '#0B0D0F',
        zIndex: 0,
        pointerEvents: 'none',
      }}
    />
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        width: '100%',
        height: 'calc(100% + 260px)',
        zIndex: 0,
        display: 'block',
        pointerEvents: 'none',
        opacity: 0,
        transition: 'opacity .4s ease',
        maskImage:
          'linear-gradient(to bottom, #000 0%, #000 72%, rgba(0,0,0,0.45) 88%, transparent 100%)',
        WebkitMaskImage:
          'linear-gradient(to bottom, #000 0%, #000 72%, rgba(0,0,0,0.45) 88%, transparent 100%)',
      }}
    />
    </>
  )
}
