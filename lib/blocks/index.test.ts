import { describe, expect, it } from 'vitest'

import {
  attemptReducer,
  gradeFill,
  gradeMatch,
  gradeMcq,
  gradeMulti,
  gradeOrder,
  initialAttempts,
  moveItem,
  normalizeAnswer,
  outputMatches,
  shuffledIndices,
  splitFillPrompt,
  type AttemptState,
} from './index'

describe('shuffledIndices', () => {
  it('is a deterministic permutation', () => {
    const a = shuffledIndices(6, 'seed')
    expect(shuffledIndices(6, 'seed')).toEqual(a)
    expect([...a].sort()).toEqual([0, 1, 2, 3, 4, 5])
  })

  it('never returns the identity when deranging', () => {
    for (let n = 2; n <= 7; n++)
      for (let s = 0; s < 200; s++) {
        const p = shuffledIndices(n, `s${s}`)
        expect(p.every((v, i) => v === i)).toBe(false)
      }
  })

  it('handles 0 and 1 items', () => {
    expect(shuffledIndices(0, 'x')).toEqual([])
    expect(shuffledIndices(1, 'x')).toEqual([0])
  })
})

describe('grading', () => {
  it('mcq', () => {
    expect(gradeMcq(1, 1)).toBe(true)
    expect(gradeMcq(1, 0)).toBe(false)
  })

  it('multi marks every option', () => {
    const r = gradeMulti([0, 2], [0, 1], 4)
    expect(r).toEqual({ correct: false, marks: ['correct', 'wrong', 'missed', 'neutral'], right: 1, wrong: 1, missed: 1 })
    expect(gradeMulti([0, 2], [2, 0], 4).correct).toBe(true)
    expect(gradeMulti([0], [], 3).correct).toBe(false)
  })

  it('fill is case-insensitive and forgiving about whitespace, quotes and numbers', () => {
    expect(normalizeAnswer('  Continuous. ')).toBe('continuous')
    expect(normalizeAnswer('don’t')).toBe("don't")
    expect(gradeFill([['continuous'], ['4']], ['CONTINUOUS', ' 4 '])).toEqual({ correct: true, perBlank: [true, true] })
    expect(gradeFill([['0.5']], ['0.50']).correct).toBe(true)
    expect(gradeFill([['1000']], ['1,000']).correct).toBe(true)
    expect(gradeFill([['-3']], ['−3']).correct).toBe(true)
    expect(gradeFill([['median', 'the median']], ['mean'])).toEqual({ correct: false, perBlank: [false] })
    expect(gradeFill([['a'], ['b']], ['a']).perBlank).toEqual([true, false])
  })

  it('splits fill prompts on ___', () => {
    expect(splitFillPrompt('−6 + 10 = ___ and 2 − 9 = ___')).toEqual(['−6 + 10 = ', ' and 2 − 9 = ', ''])
  })

  it('order compares positions (equal texts are interchangeable)', () => {
    const items = ['a', 'b', 'c']
    expect(gradeOrder(items, [0, 1, 2]).correct).toBe(true)
    expect(gradeOrder(items, [1, 0, 2])).toEqual({ correct: false, perPosition: [false, false, true] })
    expect(gradeOrder(['x', 'x', 'y'], [1, 0, 2]).correct).toBe(true)
  })

  it('moveItem', () => {
    expect(moveItem([1, 2, 3, 4], 0, 2)).toEqual([2, 3, 1, 4])
    expect(moveItem([1, 2, 3, 4], 3, 0)).toEqual([4, 1, 2, 3])
    const same = [1, 2]
    expect(moveItem(same, 0, 5)).toBe(same)
  })

  it('match grades by right-hand text', () => {
    const pairs: [string, string][] = [
      ['genre', 'Categorical'],
      ['emails', 'Discrete'],
      ['zip', 'Categorical'],
    ]
    expect(gradeMatch(pairs, [0, 1, 2]).correct).toBe(true)
    expect(gradeMatch(pairs, [2, 1, 0]).correct).toBe(true)
    expect(gradeMatch(pairs, [1, 0, 2])).toEqual({ correct: false, perPair: [false, false, true] })
    expect(gradeMatch(pairs, [0, null, 2]).correct).toBe(false)
  })

  it('outputMatches ignores trailing whitespace and CRLF', () => {
    expect(outputMatches('53\r\n65\n\n', '53\n65')).toBe(true)
    expect(outputMatches('53  \n65', '53\n65')).toBe(true)
    expect(outputMatches('53\n66', '53\n65')).toBe(false)
  })
})

describe('attemptReducer', () => {
  const submit = (s: AttemptState, correct: boolean, maxAttempts = 2) =>
    attemptReducer(s, { type: 'submit', correct, maxAttempts })

  it('resolves correct on the first try', () => {
    const s = submit(initialAttempts, true)
    expect(s.status).toBe('correct')
    expect(s.result).toEqual({ correct: true, attempts: 1, usedHint: false })
  })

  it('allows a retry, then resolves', () => {
    let s = submit(initialAttempts, false)
    expect(s.status).toBe('retry')
    expect(s.result).toBeNull()
    // Submitting again without retrying is ignored.
    expect(submit(s, true)).toBe(s)
    s = attemptReducer(s, { type: 'hint' })
    s = attemptReducer(s, { type: 'retry' })
    s = submit(s, true)
    expect(s.result).toEqual({ correct: true, attempts: 2, usedHint: true })
  })

  it('reveals after max attempts', () => {
    let s = submit(initialAttempts, false)
    s = attemptReducer(s, { type: 'retry' })
    s = submit(s, false)
    expect(s.status).toBe('revealed')
    expect(s.result).toEqual({ correct: false, attempts: 2, usedHint: false })
  })

  it('maxAttempts 1 (end-of-lesson check) resolves on the first answer', () => {
    expect(submit(initialAttempts, false, 1).status).toBe('revealed')
  })

  it('"Show answer" reveals as incorrect', () => {
    const s = attemptReducer(submit(initialAttempts, false), { type: 'reveal' })
    expect(s.result).toEqual({ correct: false, attempts: 1, usedHint: false })
  })

  it('resolved states are final', () => {
    const s = submit(initialAttempts, true)
    expect(attemptReducer(s, { type: 'hint' })).toBe(s)
    expect(attemptReducer(s, { type: 'reveal' })).toBe(s)
    expect(submit(s, false)).toBe(s)
  })
})
