import { describe, expect, it } from 'vitest'

import { COVER_PATTERNS, coverToSvg, createRng, generateCover, hashString } from './index'

describe('hashString / createRng', () => {
  it('are deterministic', () => {
    expect(hashString('intro-statistics')).toBe(hashString('intro-statistics'))
    expect(hashString('a')).not.toBe(hashString('b'))
    const a = createRng(42)
    const b = createRng(42)
    const seqA = Array.from({ length: 5 }, a)
    expect(seqA).toEqual(Array.from({ length: 5 }, b))
    for (const v of seqA) {
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })
})

describe('generateCover', () => {
  it('returns identical output for the same slug and hue', () => {
    expect(generateCover('intro-statistics', 250)).toEqual(generateCover('intro-statistics', 250))
    expect(coverToSvg(generateCover('linear-algebra', 250))).toBe(coverToSvg(generateCover('linear-algebra', 250)))
  })

  it('varies by slug and follows the category hue', () => {
    const a = coverToSvg(generateCover('intro-statistics', 250))
    const b = coverToSvg(generateCover('linear-algebra', 250))
    expect(a).not.toBe(b)
    const warm = generateCover('intro-statistics', 30)
    const cool = generateCover('intro-statistics', 250)
    expect(Math.abs(warm.hue - 30)).toBeLessThanOrEqual(8)
    expect(Math.abs(cool.hue - 250)).toBeLessThanOrEqual(8)
    expect(warm.background.from).not.toBe(cool.background.from)
  })

  it('spreads topics across every pattern', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 200; i++) seen.add(generateCover(`topic-${i}`, 200).pattern)
    expect([...seen].sort()).toEqual([...COVER_PATTERNS].sort())
  })

  it('can force a pattern and every pattern draws shapes inside sane bounds', () => {
    for (const p of COVER_PATTERNS) {
      const c = generateCover('x', 100, p)
      expect(c.pattern).toBe(p)
      expect(c.shapes.length).toBeGreaterThan(0)
      for (const s of c.shapes) {
        expect(s.opacity).toBeGreaterThan(0)
        expect(s.opacity).toBeLessThanOrEqual(1)
        if (s.kind === 'path') expect(s.d).not.toMatch(/NaN|undefined/)
        if (s.kind === 'circle') expect(Number.isFinite(s.cx + s.cy + s.r)).toBe(true)
      }
    }
  })

  it('serialises to a standalone, escaped SVG', () => {
    const svg = coverToSvg(generateCover('intro-statistics', 250), { title: 'Stats <&> "fun"' })
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true)
    expect(svg).toContain('<linearGradient')
    expect(svg).toContain('<title>Stats &#60;&#38;&#62; &#34;fun&#34;</title>')
    expect(svg).not.toMatch(/NaN|undefined/)
  })
})
