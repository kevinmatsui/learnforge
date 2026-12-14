import { describe, expect, it } from 'vitest'

import { BLOCK_META, BLOCK_TYPES, getBlockMeta } from './blocks'
import { clamp01, masteryLevel, TYPE_SCALE } from './tokens'

describe('tokens', () => {
  it('type scale matches docs/DESIGN.md', () => {
    expect(TYPE_SCALE.map((t) => t.px)).toEqual([12, 14, 16, 18, 22, 28, 36, 48])
  })

  it('maps mastery to levels at the placement thresholds', () => {
    expect(masteryLevel(0)).toBe('not-started')
    expect(masteryLevel(0.3)).toBe('learning')
    expect(masteryLevel(0.5)).toBe('proficient')
    expect(masteryLevel(0.79)).toBe('proficient')
    expect(masteryLevel(0.8)).toBe('mastered')
    expect(masteryLevel(7)).toBe('mastered')
    expect(masteryLevel(Number.NaN)).toBe('not-started')
  })

  it('clamps', () => {
    expect(clamp01(-1)).toBe(0)
    expect(clamp01(2)).toBe(1)
    expect(clamp01(Infinity)).toBe(0)
  })
})

describe('block meta', () => {
  it('covers all 13 block types and tolerates unknown ones', () => {
    expect(BLOCK_TYPES).toHaveLength(13)
    for (const t of BLOCK_TYPES) expect(BLOCK_META[t].label).toBeTruthy()
    expect(getBlockMeta('hologram').label).toBe('Lesson')
  })
})
