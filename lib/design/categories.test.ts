import { describe, expect, it } from 'vitest'

import { getCatalog } from '@/lib/content/load'

import { CATEGORY_STYLES, categoryVars, FALLBACK_CATEGORY_STYLE, getCategoryStyle } from './categories'

const hueDistance = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360
  return Math.min(d, 360 - d)
}

describe('category styles', () => {
  it('cover every category in content/catalog.yaml', () => {
    for (const c of getCatalog().categories) {
      expect(CATEGORY_STYLES, `missing style for ${c.id}`).toHaveProperty(c.id)
    }
  })

  it('give each category a clearly distinct hue', () => {
    const hues = Object.values(CATEGORY_STYLES).map((s) => s.hue)
    for (let i = 0; i < hues.length; i++)
      for (let j = i + 1; j < hues.length; j++) expect(hueDistance(hues[i]!, hues[j]!)).toBeGreaterThanOrEqual(20)
  })

  it('gives each category its own icon', () => {
    const icons = new Set(Object.values(CATEGORY_STYLES).map((s) => s.icon))
    expect(icons.size).toBe(Object.keys(CATEGORY_STYLES).length)
  })

  it('falls back gracefully for unknown ids', () => {
    expect(getCategoryStyle('nope')).toBe(FALLBACK_CATEGORY_STYLE)
    expect(getCategoryStyle(undefined)).toBe(FALLBACK_CATEGORY_STYLE)
    expect(getCategoryStyle('toString')).toBe(FALLBACK_CATEGORY_STYLE)
    expect(categoryVars('math-data')).toEqual({ '--cat-h': '250' })
  })
})
