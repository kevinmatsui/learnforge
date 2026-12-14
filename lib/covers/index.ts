/**
 * Deterministic generative cover art per topic (docs/DESIGN.md "Covers"): category hue + a pattern seeded by the slug.
 * No randomness at runtime, no stock photos. The same slug always yields byte-identical output, so covers can be
 * rendered on the server, on the client, or exported as standalone SVG (e.g. for Open Graph images) interchangeably.
 *
 * `generateCover` returns a small scene description; `components/topic-cover.tsx` renders it as JSX and
 * `coverToSvg` serialises it to a standalone SVG string.
 */

export const COVER_WIDTH = 400
export const COVER_HEIGHT = 240

export const COVER_PATTERNS = ['orbits', 'dots', 'waves', 'tiles', 'peaks', 'blobs', 'stripes'] as const
export type CoverPattern = (typeof COVER_PATTERNS)[number]

interface Paint {
  fill?: string
  stroke?: string
  strokeWidth?: number
  opacity: number
}

export type CoverShape =
  | ({ kind: 'circle'; cx: number; cy: number; r: number } & Paint)
  | ({ kind: 'rect'; x: number; y: number; width: number; height: number; rx: number; rotate: number } & Paint)
  | ({ kind: 'path'; d: string } & Paint)

export interface Cover {
  slug: string
  hue: number
  pattern: CoverPattern
  width: number
  height: number
  /** Linear gradient background, top-left to bottom-right. */
  background: { from: string; to: string }
  shapes: CoverShape[]
}

/** FNV-1a 32-bit hash. Stable across platforms. */
export function hashString(input: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** mulberry32: tiny, fast, good-enough PRNG returning floats in [0, 1). */
export function createRng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const r2 = (n: number) => Math.round(n * 100) / 100

function oklch(l: number, c: number, h: number, alpha?: number): string {
  const hue = ((h % 360) + 360) % 360
  return alpha === undefined
    ? `oklch(${r2(l)} ${r2(c)} ${r2(hue)})`
    : `oklch(${r2(l)} ${r2(c)} ${r2(hue)} / ${r2(alpha)})`
}

interface Ctx {
  rnd: () => number
  range: (min: number, max: number) => number
  int: (min: number, max: number) => number
  pick: <T>(items: readonly T[]) => T
  hue: number
  /** Light ink used for most marks. */
  ink: string
  /** Accent ink: a neighbouring hue so covers feel rich, not monochrome. */
  accent: string
  /** Deep ink for shadows / overlaps. */
  deep: string
}

const W = COVER_WIDTH
const H = COVER_HEIGHT

const painters: Record<CoverPattern, (c: Ctx) => CoverShape[]> = {
  orbits(c) {
    const cx = r2(c.range(W * 0.55, W * 0.9))
    const cy = r2(c.range(H * 0.2, H * 0.8))
    const rings = c.int(5, 8)
    const gap = c.range(22, 34)
    const shapes: CoverShape[] = []
    for (let i = 1; i <= rings; i++) {
      shapes.push({
        kind: 'circle',
        cx,
        cy,
        r: r2(i * gap),
        stroke: c.ink,
        strokeWidth: r2(i % 3 === 0 ? 3 : 1.5),
        opacity: r2(0.5 - i * 0.04),
      })
    }
    shapes.push({ kind: 'circle', cx, cy, r: r2(gap * 0.6), fill: c.accent, opacity: 0.9 })
    const planets = c.int(2, 3)
    for (let i = 0; i < planets; i++) {
      const ring = c.int(2, rings)
      const a = c.range(0, Math.PI * 2)
      shapes.push({
        kind: 'circle',
        cx: r2(cx + Math.cos(a) * ring * gap),
        cy: r2(cy + Math.sin(a) * ring * gap),
        r: r2(c.range(5, 11)),
        fill: i === 0 ? c.accent : c.ink,
        opacity: 0.95,
      })
    }
    return shapes
  },

  dots(c) {
    const step = c.pick([20, 24, 28])
    const fx = c.range(0.01, 0.03)
    const fy = c.range(0.01, 0.03)
    const phase = c.range(0, Math.PI * 2)
    const shapes: CoverShape[] = []
    for (let y = step / 2; y < H; y += step) {
      for (let x = step / 2; x < W; x += step) {
        const v = (Math.sin(x * fx + phase) + Math.cos(y * fy - phase) + 2) / 4
        const r = r2(1 + v * step * 0.36)
        shapes.push({
          kind: 'circle',
          cx: r2(x),
          cy: r2(y),
          r,
          fill: v > 0.72 ? c.accent : c.ink,
          opacity: r2(0.2 + v * 0.6),
        })
      }
    }
    return shapes
  },

  waves(c) {
    const layers = c.int(5, 7)
    const amp = c.range(10, 22)
    const freq = c.range(1.2, 2.4)
    const shapes: CoverShape[] = []
    for (let i = 0; i < layers; i++) {
      const base = H * 0.25 + (i * H * 0.75) / layers
      const phase = c.range(0, Math.PI * 2)
      let d = `M0 ${r2(base)}`
      for (let x = 0; x <= W; x += 20) {
        const y = base + Math.sin((x / W) * Math.PI * 2 * freq + phase) * amp
        d += ` L${x} ${r2(y)}`
      }
      d += ` L${W} ${H} L0 ${H} Z`
      shapes.push({ kind: 'path', d, fill: i % 2 ? c.ink : c.accent, opacity: r2(0.12 + i * 0.05) })
    }
    return shapes
  },

  tiles(c) {
    // Truchet tiles: quarter-circle arcs in random orientations form continuous meandering lines.
    const size = c.pick([40, 48])
    const shapes: CoverShape[] = []
    let d = ''
    const s = size / 2
    for (let y = 0; y < H; y += size) {
      for (let x = 0; x < W; x += size) {
        if (c.rnd() < 0.5) {
          d += `M${x + s} ${y} A${s} ${s} 0 0 1 ${x} ${y + s} M${x + size} ${y + s} A${s} ${s} 0 0 0 ${x + s} ${y + size} `
        } else {
          d += `M${x + s} ${y} A${s} ${s} 0 0 0 ${x + size} ${y + s} M${x} ${y + s} A${s} ${s} 0 0 1 ${x + s} ${y + size} `
        }
      }
    }
    shapes.push({ kind: 'path', d: d.trim(), stroke: c.ink, strokeWidth: 4, opacity: 0.4 })
    const accents = c.int(2, 4)
    for (let i = 0; i < accents; i++) {
      shapes.push({
        kind: 'circle',
        cx: c.int(0, W / size - 1) * size + s,
        cy: c.int(0, Math.ceil(H / size) - 1) * size + s,
        r: r2(s * 0.45),
        fill: c.accent,
        opacity: 0.95,
      })
    }
    return shapes
  },

  peaks(c) {
    const layers = c.int(3, 5)
    const shapes: CoverShape[] = []
    shapes.push({
      kind: 'circle',
      cx: r2(c.range(W * 0.15, W * 0.85)),
      cy: r2(c.range(40, 90)),
      r: r2(c.range(22, 34)),
      fill: c.accent,
      opacity: 0.95,
    })
    for (let i = 0; i < layers; i++) {
      const base = H * 0.45 + (i * H * 0.5) / layers
      let d = `M0 ${H} L0 ${r2(base)}`
      let x = 0
      while (x < W) {
        const w = c.range(50, 120)
        const peak = base - c.range(20, 70)
        d += ` L${r2(x + w / 2)} ${r2(peak)} L${r2(Math.min(W, x + w))} ${r2(base + c.range(-10, 10))}`
        x += w
      }
      d += ` L${W} ${H} Z`
      shapes.push({ kind: 'path', d, fill: i === layers - 1 ? c.deep : c.ink, opacity: r2(0.14 + i * 0.1) })
    }
    return shapes
  },

  blobs(c) {
    const count = c.int(4, 6)
    const shapes: CoverShape[] = []
    for (let i = 0; i < count; i++) {
      shapes.push({
        kind: 'circle',
        cx: r2(c.range(0, W)),
        cy: r2(c.range(0, H)),
        r: r2(c.range(50, 120)),
        fill: i % 3 === 0 ? c.accent : i % 3 === 1 ? c.ink : c.deep,
        opacity: r2(c.range(0.18, 0.4)),
      })
    }
    for (let i = 0; i < 3; i++) {
      shapes.push({
        kind: 'circle',
        cx: r2(c.range(20, W - 20)),
        cy: r2(c.range(20, H - 20)),
        r: r2(c.range(4, 9)),
        fill: c.ink,
        opacity: 0.9,
      })
    }
    return shapes
  },

  stripes(c) {
    const angle = c.pick([-30, -20, 20, 30])
    const shapes: CoverShape[] = []
    let x = -W * 0.5
    let i = 0
    while (x < W * 1.5) {
      const w = c.range(14, 46)
      shapes.push({
        kind: 'rect',
        x: r2(x),
        y: -H,
        width: r2(w),
        height: H * 3,
        rx: 0,
        rotate: angle,
        fill: i % 4 === 1 ? c.accent : i % 4 === 3 ? c.deep : c.ink,
        opacity: r2(i % 2 === 0 ? 0.08 : c.range(0.22, 0.45)),
      })
      x += w + c.range(6, 24)
      i++
    }
    return shapes
  },
}

/**
 * Build the cover for a topic. `hue` is the category hue (lib/design/categories.ts); the slug seeds pattern choice,
 * hue jitter and layout. Optionally force a pattern (used by the /design gallery).
 */
export function generateCover(slug: string, hue: number, pattern?: CoverPattern): Cover {
  const rnd = createRng(hashString(slug))
  const range = (min: number, max: number) => min + rnd() * (max - min)
  const int = (min: number, max: number) => Math.floor(range(min, max + 1))
  const pick = <T>(items: readonly T[]): T => items[Math.floor(rnd() * items.length)] as T

  const chosen = pattern ?? pick(COVER_PATTERNS)
  const h = hue + range(-8, 8)
  const ctx: Ctx = {
    rnd,
    range,
    int,
    pick,
    hue: h,
    ink: oklch(0.97, 0.03, h),
    accent: oklch(0.86, 0.13, h + pick([-50, 40, 60])),
    deep: oklch(0.3, 0.09, h + 10),
  }
  return {
    slug,
    hue: r2(h),
    pattern: chosen,
    width: W,
    height: H,
    background: { from: oklch(0.68, 0.13, h - 12), to: oklch(0.46, 0.15, h + 18) },
    shapes: painters[chosen](ctx),
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`)

function paintAttrs(p: Paint): string {
  let a = ''
  a += p.fill ? ` fill="${p.fill}"` : ' fill="none"'
  if (p.stroke) a += ` stroke="${p.stroke}" stroke-width="${p.strokeWidth ?? 1}" stroke-linecap="round"`
  a += ` opacity="${p.opacity}"`
  return a
}

/** Serialise a cover to a standalone SVG document (for OG images, favicons, export). */
export function coverToSvg(cover: Cover, opts: { title?: string } = {}): string {
  const id = `g${hashString(cover.slug).toString(36)}`
  const body = cover.shapes
    .map((s) => {
      switch (s.kind) {
        case 'circle':
          return `<circle cx="${s.cx}" cy="${s.cy}" r="${s.r}"${paintAttrs(s)}/>`
        case 'rect':
          return `<rect x="${s.x}" y="${s.y}" width="${s.width}" height="${s.height}" rx="${s.rx}" transform="rotate(${s.rotate} ${cover.width / 2} ${cover.height / 2})"${paintAttrs(s)}/>`
        case 'path':
          return `<path d="${s.d}"${paintAttrs(s)}/>`
      }
    })
    .join('')
  const title = opts.title ? `<title>${esc(opts.title)}</title>` : ''
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cover.width} ${cover.height}" role="img">${title}` +
    `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${cover.background.from}"/>` +
    `<stop offset="1" stop-color="${cover.background.to}"/></linearGradient></defs>` +
    `<rect width="${cover.width}" height="${cover.height}" fill="url(#${id})"/>${body}</svg>`
  )
}
