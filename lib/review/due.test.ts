import { describe, expect, it } from 'vitest'

import { countDueReviews, PROGRESS_KEY, readDueCount } from './due'

const NOW = Date.parse('2026-12-14T12:00:00Z')
const past = '2026-12-13T08:00:00Z'
const future = '2026-12-20T08:00:00Z'

describe('countDueReviews', () => {
  it('uses the versioned progress key', () => {
    expect(PROGRESS_KEY).toBe('lf:v1')
  })

  it('counts items due now or earlier (object map)', () => {
    const state = {
      review: {
        items: {
          a: { due: past },
          b: { due: future },
          c: { due: NOW },
          d: { due: NOW - 1 },
        },
      },
    }
    expect(countDueReviews(state, NOW)).toBe(3)
  })

  it('accepts an array of items', () => {
    expect(countDueReviews({ review: { items: [{ due: past }, { due: future }] } }, NOW)).toBe(1)
  })

  it.each([
    ['null', null],
    ['a string', 'nope'],
    ['no review', { xp: 10 }],
    ['review not an object', { review: 3 }],
    ['items missing', { review: {} }],
    ['items not a collection', { review: { items: 'x' } }],
  ])('returns 0 for %s', (_label, state) => {
    expect(countDueReviews(state, NOW)).toBe(0)
  })

  it('skips malformed items instead of throwing', () => {
    const state = { review: { items: [null, 4, { due: 'not a date' }, { due: {} }, {}, { due: past }] } }
    expect(countDueReviews(state, NOW)).toBe(1)
  })
})

describe('readDueCount', () => {
  const storage = (value: string | null) => ({ getItem: () => value })

  it('parses stored JSON', () => {
    expect(readDueCount(storage(JSON.stringify({ review: { items: [{ due: past }] } })), NOW)).toBe(1)
  })

  it('is 0 for empty, corrupted or blocked storage', () => {
    expect(readDueCount(storage(null), NOW)).toBe(0)
    expect(readDueCount(storage('{not json'), NOW)).toBe(0)
    expect(
      readDueCount(
        {
          getItem: () => {
            throw new Error('SecurityError')
          },
        },
        NOW,
      ),
    ).toBe(0)
    expect(readDueCount(undefined, NOW)).toBe(0)
  })
})
