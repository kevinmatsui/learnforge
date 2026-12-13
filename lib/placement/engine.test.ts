import { describe, expect, it } from 'vitest'

import { getTopic, listDoneSlugs } from '@/lib/content/load'

import {
  CORRECT_WEIGHT,
  DEFAULT_CONFIG,
  PRIOR,
  PRIOR_EVIDENCE,
  estimateMastery,
  isPlacementDone,
  masteryOf,
  maxPlacementQuestions,
  moduleOutcome,
  nextQuestion,
  placementResult,
  startFromBeginning,
  updateEvidence,
  type Difficulty,
  type PlacementAnswer,
  type PlacementConfig,
  type PlacementItem,
  type PlacementOutcome,
} from './index'

// ---------------------------------------------------------------- helpers

/** Build a bank from "m1:2" style specs; ids are q1, q2, … in order. */
function bank(...specs: string[]): PlacementItem[] {
  return specs.map((s, i) => {
    const [module, d] = s.split(':')
    return { id: `q${i + 1}`, module: module!, difficulty: Number(d) as Difficulty }
  })
}
const mods = (n: number) => Array.from({ length: n }, (_, i) => `m${i + 1}`)

/** Simulate a learner: ask until the engine stops, answering with `learner(item, index)`. */
function run(
  items: readonly PlacementItem[],
  moduleIds: readonly string[],
  learner: (q: PlacementItem, i: number) => PlacementOutcome,
  config: PlacementConfig = DEFAULT_CONFIG,
) {
  const answers: PlacementAnswer[] = []
  const asked: PlacementItem[] = []
  for (let i = 0; i < 100; i++) {
    const q = nextQuestion(items, moduleIds, answers, config)
    if (!q) break
    asked.push(q)
    answers.push({ id: q.id, outcome: learner(q, i) })
  }
  return { answers, asked, trail: asked.map((q) => `${q.module}:${q.difficulty}`), result: placementResult(items, moduleIds, answers) }
}

/**
 * Can an all-correct learner reach "tested-out" in this module with the bank's items and `maxPerModule` questions?
 * (Best case: the `maxPerModule` hardest items, all correct.) E.g. one d3, or d2 + d1, yes; a lone d2, or d1 + d1, no.
 */
function bankAllowsTestOut(items: readonly PlacementItem[], config: PlacementConfig = DEFAULT_CONFIG): boolean {
  const best = [...items].sort((a, b) => CORRECT_WEIGHT[b.difficulty] - CORRECT_WEIGHT[a.difficulty]).slice(0, config.maxPerModule)
  return masteryOf(best.reduce((ev, q) => updateEvidence(ev, q.difficulty, 'correct'), PRIOR_EVIDENCE)) >= 0.8
}

/** Expected outcome per module for an all-correct learner: tested-out wherever the bank allows it, else review. */
function expectAllCorrectOutcomes(items: readonly PlacementItem[], moduleIds: readonly string[]) {
  const { result } = run(items, moduleIds, allCorrect)
  const expected = moduleIds.map((m) => (bankAllowsTestOut(items.filter((q) => q.module === m)) ? 'tested-out' : 'review'))
  expect(result.modules.map((m) => m.outcome)).toEqual(expected)
  return result
}

const allCorrect = () => 'correct' as const
const allWrong = () => 'wrong' as const
const allIdk = () => 'idk' as const

/** Shaped like the golden topic: 6 modules, 12 questions, uneven coverage. */
const BANK_12 = bank('m1:1', 'm1:2', 'm1:3', 'm2:1', 'm2:2', 'm3:1', 'm3:2', 'm3:3', 'm4:2', 'm4:3', 'm5:2', 'm6:3')
/** Tier B minimum: 6 modules, 8 questions. */
const BANK_8 = bank('m1:2', 'm1:3', 'm2:1', 'm2:2', 'm3:2', 'm4:3', 'm5:1', 'm6:2')
const SIX = mods(6)
/** 6 modules × d1/d2/d3: ids m1 = q1..q3, m2 = q4..q6, … */
const BIG_SIX = bank(...SIX.flatMap((m) => [`${m}:1`, `${m}:2`, `${m}:3`]))

// ---------------------------------------------------------------- mastery update

describe('mastery update', () => {
  const after = (...steps: [Difficulty, PlacementOutcome][]) =>
    masteryOf(steps.reduce((ev, [d, o]) => updateEvidence(ev, d, o), PRIOR_EVIDENCE))

  it('starts at the 0.3 prior', () => {
    expect(PRIOR).toBe(0.3)
    expect(masteryOf(PRIOR_EVIDENCE)).toBe(0.3)
  })

  it('weights correct answers by difficulty (harder = bigger gain)', () => {
    expect(after([1, 'correct'])).toBe(0.65)
    expect(after([2, 'correct'])).toBe(0.767)
    expect(after([3, 'correct'])).toBe(0.86)
    expect(after([1, 'correct'])).toBeLessThan(after([2, 'correct']))
    expect(after([2, 'correct'])).toBeLessThan(after([3, 'correct']))
  })

  it('weights wrong answers by difficulty (easier = bigger loss)', () => {
    expect(after([1, 'wrong'])).toBe(0.06)
    expect(after([2, 'wrong'])).toBe(0.1)
    expect(after([3, 'wrong'])).toBe(0.15)
  })

  it('treats "I don\'t know" exactly like a wrong answer', () => {
    for (const d of [1, 2, 3] as const) expect(after([d, 'idk'])).toBe(after([d, 'wrong']))
  })

  it('combines answers', () => {
    expect(after([2, 'correct'], [3, 'correct'])).toBe(0.9)
    expect(after([2, 'correct'], [1, 'correct'])).toBe(0.825)
    expect(after([2, 'correct'], [2, 'correct'])).toBe(0.86)
    expect(after([2, 'correct'], [3, 'wrong'])).toBe(0.575)
    expect(after([2, 'wrong'], [1, 'correct'])).toBe(0.325)
    expect(after([2, 'wrong'], [1, 'wrong'])).toBe(0.043)
  })

  it('ignores a difficulty outside 1–3 instead of producing NaN', () => {
    for (const d of [0, 4, Number.NaN] as unknown as Difficulty[]) {
      for (const o of ['correct', 'wrong', 'idk'] as const) {
        const ev = updateEvidence(PRIOR_EVIDENCE, d, o)
        expect(ev).toEqual(PRIOR_EVIDENCE)
        expect(Number.isFinite(masteryOf(ev))).toBe(true)
      }
    }
    expect(masteryOf({ correct: Number.NaN, total: 1 })).toBe(PRIOR)
    expect(masteryOf({ correct: 1, total: Number.POSITIVE_INFINITY })).toBe(PRIOR)
    expect(moduleOutcome(Number.NaN)).toBe('normal')
    const b = [{ id: 'x', module: 'm1', difficulty: 7 as Difficulty }, ...bank('m2:2')]
    const r = placementResult(b, ['m1', 'm2'], [{ id: 'x', outcome: 'correct' }])
    expect(r.modules[0]).toMatchObject({ mastery: PRIOR, outcome: 'normal' })
  })

  it('rounds to 3 decimals before the threshold comparison', () => {
    // 0.8 minus floating-point dust still tests out because mastery is rounded first.
    expect(masteryOf({ correct: 0.7999999999, total: 1 })).toBe(0.8)
    expect(moduleOutcome(masteryOf({ correct: 0.7999999999, total: 1 }))).toBe('tested-out')
    expect(moduleOutcome(masteryOf({ correct: 0.7994, total: 1 }))).toBe('review')
  })

  it('stays within 0–1 however many answers come in', () => {
    const many = (o: PlacementOutcome) => after(...Array.from({ length: 50 }, () => [3, o] as [Difficulty, PlacementOutcome]))
    expect(many('correct')).toBeLessThanOrEqual(1)
    expect(many('correct')).toBeGreaterThan(0.99)
    expect(many('wrong')).toBeGreaterThanOrEqual(0)
    expect(many('wrong')).toBeLessThan(0.01)
  })

  it('is order-independent within a module', () => {
    expect(after([3, 'wrong'], [2, 'correct'])).toBe(after([2, 'correct'], [3, 'wrong']))
  })
})

// ---------------------------------------------------------------- module outcome

describe('module outcome', () => {
  it('uses the SPEC thresholds', () => {
    expect(moduleOutcome(1)).toBe('tested-out')
    expect(moduleOutcome(0.8)).toBe('tested-out')
    expect(moduleOutcome(0.799)).toBe('review')
    expect(moduleOutcome(0.5)).toBe('review')
    expect(moduleOutcome(0.499)).toBe('normal')
    expect(moduleOutcome(0)).toBe('normal')
    expect(moduleOutcome(PRIOR)).toBe('normal')
  })
})

// ---------------------------------------------------------------- next question

describe('next question', () => {
  it('starts with a difficulty-2 question from module 1', () => {
    expect(nextQuestion(BANK_12, SIX, [])).toMatchObject({ module: 'm1', difficulty: 2 })
    expect(nextQuestion(BANK_8, SIX, [])).toMatchObject({ module: 'm1', difficulty: 2 })
  })

  it('falls back to the nearest difficulty when a module has no difficulty-2 item (2, then 1, then 3)', () => {
    expect(nextQuestion(bank('m1:3', 'm1:1', 'm2:2'), ['m1', 'm2'], [])).toMatchObject({ id: 'q2', difficulty: 1 })
    expect(nextQuestion(bank('m1:3', 'm2:2'), ['m1', 'm2'], [])).toMatchObject({ id: 'q1', difficulty: 3 })
  })

  it('correct → harder item in the same module', () => {
    const q = nextQuestion(BANK_12, SIX, [{ id: 'q2', outcome: 'correct' }])
    expect(q).toMatchObject({ module: 'm1', difficulty: 3 })
  })

  it('wrong or "I don\'t know" → easier item in the same module', () => {
    expect(nextQuestion(BANK_12, SIX, [{ id: 'q2', outcome: 'wrong' }])).toMatchObject({ module: 'm1', difficulty: 1 })
    expect(nextQuestion(BANK_12, SIX, [{ id: 'q2', outcome: 'idk' }])).toMatchObject({ module: 'm1', difficulty: 1 })
  })

  it('moves to the next module once a module is settled (2 answers)', () => {
    const answers: PlacementAnswer[] = [
      { id: 'q2', outcome: 'correct' },
      { id: 'q3', outcome: 'correct' },
    ]
    expect(nextQuestion(BANK_12, SIX, answers)).toMatchObject({ module: 'm2', difficulty: 2 })
  })

  it('correct with nothing harder → another item at the same level, else an easier confirmation', () => {
    const same = bank('m1:2', 'm1:2', 'm1:1', 'm2:2')
    expect(nextQuestion(same, ['m1', 'm2'], [{ id: 'q1', outcome: 'correct' }])).toMatchObject({ id: 'q2' })
    const easier = bank('m1:2', 'm1:1', 'm2:2')
    expect(nextQuestion(easier, ['m1', 'm2'], [{ id: 'q1', outcome: 'correct' }])).toMatchObject({ id: 'q2' })
  })

  it('wrong with nothing easier → same level if available, never harder', () => {
    const b = bank('m1:2', 'm1:3', 'm2:2')
    expect(nextQuestion(b, ['m1', 'm2'], [{ id: 'q1', outcome: 'wrong' }])).toMatchObject({ module: 'm2' })
    const b2 = bank('m1:2', 'm1:2', 'm1:3', 'm2:2')
    expect(nextQuestion(b2, ['m1', 'm2'], [{ id: 'q1', outcome: 'wrong' }])).toMatchObject({ id: 'q2' })
  })

  it('a module with a single question is settled after it', () => {
    expect(nextQuestion(bank('m1:2', 'm2:2'), ['m1', 'm2'], [{ id: 'q1', outcome: 'correct' }])).toMatchObject({ id: 'q2' })
  })

  it('never repeats a question', () => {
    for (const learner of [allCorrect, allWrong, allIdk, (_: PlacementItem, i: number) => (i % 2 ? 'correct' : 'wrong') as PlacementOutcome]) {
      const { asked } = run(BANK_12, SIX, learner)
      expect(new Set(asked.map((q) => q.id)).size).toBe(asked.length)
    }
  })

  it('is deterministic: same inputs, same sequence', () => {
    const learner = (q: PlacementItem) => (q.difficulty === 3 ? 'wrong' : 'correct') as PlacementOutcome
    expect(run(BANK_12, SIX, learner).trail).toEqual(run(BANK_12, SIX, learner).trail)
    const answers: PlacementAnswer[] = [{ id: 'q2', outcome: 'wrong' }]
    expect(nextQuestion(BANK_12, SIX, answers)).toBe(nextQuestion(BANK_12, SIX, answers))
  })

  it('resumes from a saved answer list exactly where it left off', () => {
    const learner = (_: PlacementItem, i: number) => (['correct', 'wrong', 'idk'] as const)[i % 3]!
    const full = run(BANK_12, SIX, learner)
    const half = full.answers.slice(0, 4)
    expect(nextQuestion(BANK_12, SIX, half)).toBe(full.asked[4])
  })

  it('ignores bank items for modules not in the module list, and skips modules without items', () => {
    const b = bank('m9:2', 'm1:2', 'm3:2')
    const { asked } = run(b, ['m1', 'm2', 'm3'], allCorrect)
    expect(asked.map((q) => q.id)).toEqual(['q2', 'q3'])
  })

  it('ignores answers whose id is no longer in the bank (saved answers can outlive content edits)', () => {
    const stale: PlacementAnswer[] = [{ id: 'nope', outcome: 'correct' }]
    expect(nextQuestion(BANK_12, SIX, stale)).toBe(nextQuestion(BANK_12, SIX, []))
    expect(placementResult(BANK_12, SIX, stale)).toEqual(placementResult(BANK_12, SIX, []))
    expect(estimateMastery(BANK_12, SIX, stale)).toEqual(estimateMastery(BANK_12, SIX, []))
    // Stale answers don't eat the 12-question budget either.
    const many = Array.from({ length: 12 }, (_, i) => ({ id: `gone${i}`, outcome: 'wrong' as const }))
    expect(nextQuestion(BANK_12, SIX, many)).toMatchObject({ id: 'q2' })
    expect(placementResult(BANK_12, SIX, many).questionsAsked).toBe(0)
  })

  it('counts only the first answer to a repeated id', () => {
    const dup: PlacementAnswer[] = [
      { id: 'q2', outcome: 'correct' },
      { id: 'q2', outcome: 'wrong' },
    ]
    const once: PlacementAnswer[] = [{ id: 'q2', outcome: 'correct' }]
    expect(nextQuestion(BANK_12, SIX, dup)).toBe(nextQuestion(BANK_12, SIX, once))
    expect(placementResult(BANK_12, SIX, dup)).toEqual(placementResult(BANK_12, SIX, once))
  })

  it('answers to items of modules not in the module list neither move mastery nor count toward the budget', () => {
    const b = bank('m9:2', 'm1:2', 'm1:3', 'm2:2', ...Array.from({ length: 12 }, () => 'm9:1'))
    const offList: PlacementAnswer[] = b.filter((q) => q.module === 'm9').map((q) => ({ id: q.id, outcome: 'wrong' }))
    expect(offList.length).toBeGreaterThanOrEqual(12)
    expect(nextQuestion(b, ['m1', 'm2'], offList)).toBe(nextQuestion(b, ['m1', 'm2'], []))
    expect(placementResult(b, ['m1', 'm2'], offList)).toEqual(placementResult(b, ['m1', 'm2'], []))
  })

  it('returns null for an empty bank', () => {
    expect(nextQuestion([], SIX, [])).toBeNull()
    expect(isPlacementDone([], SIX, [])).toBe(true)
    expect(maxPlacementQuestions([], SIX)).toBe(0)
  })
})

// ---------------------------------------------------------------- stop rule

describe('stop rule', () => {
  const BIG_7 = bank(...mods(7).flatMap((m) => [`${m}:1`, `${m}:2`, `${m}:3`]))

  it('stops at 12 questions', () => {
    for (const learner of [allWrong, allIdk]) {
      const { asked } = run(BIG_7, mods(7), learner)
      expect(asked).toHaveLength(12)
      expect(isPlacementDone(BIG_7, mods(7), run(BIG_7, mods(7), learner).answers)).toBe(true)
    }
    // More modules than the budget: every learner (all-correct included) hits exactly 12, one question per module.
    const many = bank(...mods(14).flatMap((m) => [`${m}:1`, `${m}:2`, `${m}:3`]))
    for (const learner of [allCorrect, allWrong, allIdk]) {
      const { asked, answers } = run(many, mods(14), learner)
      expect(asked).toHaveLength(12)
      expect(asked.map((q) => q.module)).toEqual(mods(12))
      expect(isPlacementDone(many, mods(14), answers)).toBe(true)
    }
  })

  it('7 modules: an all-correct learner tests out of every module, within 12 questions', () => {
    const { asked, result } = run(BIG_7, mods(7), allCorrect)
    expect(asked.length).toBeLessThanOrEqual(12)
    expect(result.modules.map((m) => m.outcome)).toEqual(Array(7).fill('tested-out'))
    expect(result.startModuleId).toBeNull()
  })

  it('gives every module an estimate before the 12-question cap (budget reserved for unvisited modules)', () => {
    const eight = mods(8)
    const big = bank(...eight.flatMap((m) => [`${m}:1`, `${m}:2`, `${m}:3`]))
    for (const learner of [allCorrect, allWrong]) {
      const { asked, result } = run(big, eight, learner)
      expect(asked.length).toBeLessThanOrEqual(12)
      expect(new Set(asked.map((q) => q.module))).toEqual(new Set(eight))
      expect(result.modules.every((m) => m.asked >= 1)).toBe(true)
    }
    expect(run(big, eight, allWrong).asked).toHaveLength(12)
    // Outcomes: all correct → every module tested out; all wrong → every module normal.
    expect(run(big, eight, allCorrect).result.modules.map((m) => m.outcome)).toEqual(Array(8).fill('tested-out'))
    expect(run(big, eight, allCorrect).result.startModuleId).toBeNull()
    expect(run(big, eight, allWrong).result.modules.every((m) => m.outcome === 'normal')).toBe(true)
  })

  it('stops early once every module has an estimate', () => {
    const { asked, result } = run(BANK_8, SIX, allCorrect)
    expect(asked.length).toBeLessThan(12)
    expect(result.modules.every((m) => m.asked >= 1)).toBe(true)
    expect(isPlacementDone(BANK_8, SIX, run(BANK_8, SIX, allCorrect).answers)).toBe(true)
  })

  it('honours a custom config', () => {
    const { asked } = run(BIG_7, mods(7), allCorrect, { maxQuestions: 5, maxPerModule: 3 })
    expect(asked).toHaveLength(5)
    expect(asked.map((q) => q.module)).toEqual(['m1', 'm2', 'm3', 'm4', 'm5'])
  })

  it('maxPlacementQuestions is an upper bound for any learner', () => {
    expect(maxPlacementQuestions(BANK_12, SIX)).toBe(10)
    expect(maxPlacementQuestions(BANK_8, SIX)).toBe(8)
    expect(maxPlacementQuestions(BIG_7, mods(7))).toBe(12)
    for (const learner of [allCorrect, allWrong, allIdk]) {
      expect(run(BANK_12, SIX, learner).asked.length).toBeLessThanOrEqual(maxPlacementQuestions(BANK_12, SIX))
    }
  })
})

// ---------------------------------------------------------------- whole runs

describe('12-question bank', () => {
  it('all correct: walks up the difficulty in each module and tests out where the bank allows', () => {
    const { trail, result } = run(BANK_12, SIX, allCorrect)
    // m1 opens at d2 (no record yet); after an all-correct module the next one opens with its hardest item, and a
    // module already at ≥ 0.8 gets no second question.
    expect(trail).toEqual(['m1:2', 'm1:3', 'm2:2', 'm2:1', 'm3:3', 'm4:3', 'm5:2', 'm6:3'])
    expect(result.modules.map((m) => m.outcome)).toEqual(['tested-out', 'tested-out', 'tested-out', 'tested-out', 'review', 'tested-out'])
    expect(result.modules.map((m) => m.mastery)).toEqual([0.9, 0.825, 0.86, 0.86, 0.767, 0.86])
    expect(result.startModuleId).toBe('m5') // m5 has a single d2 item: not enough evidence to test out
    expect(result.questionsAsked).toBe(8)
  })

  it('all wrong: probes each module with an easier item, everything normal, start at module 1', () => {
    const { trail, result } = run(BANK_12, SIX, allWrong)
    expect(trail).toEqual(['m1:2', 'm1:1', 'm2:2', 'm2:1', 'm3:2', 'm3:1', 'm4:2', 'm5:2', 'm6:3'])
    expect(result.modules.every((m) => m.outcome === 'normal')).toBe(true)
    expect(result.modules.every((m) => m.mastery < 0.2)).toBe(true)
    expect(result.startModuleId).toBe('m1')
  })

  it('all "I don\'t know": same path and result as all wrong', () => {
    const idk = run(BANK_12, SIX, allIdk)
    const wrong = run(BANK_12, SIX, allWrong)
    expect(idk.trail).toEqual(wrong.trail)
    expect(idk.result.modules.map((m) => m.mastery)).toEqual(wrong.result.modules.map((m) => m.mastery))
    expect(idk.result.modules.every((m) => m.correct === 0)).toBe(true)
  })

  it('mixed: knows the first half, not the second', () => {
    const { result } = run(BANK_12, SIX, (q) => (['m1', 'm2', 'm3'].includes(q.module) ? 'correct' : 'wrong'))
    expect(result.modules.map((m) => m.outcome)).toEqual(['tested-out', 'tested-out', 'tested-out', 'normal', 'normal', 'normal'])
    expect(result.startModuleId).toBe('m4')
  })

  it('mixed: gets medium items right and hard items wrong → review first', () => {
    const { result } = run(BANK_12, SIX, (q) => (q.difficulty === 3 ? 'wrong' : 'correct'))
    const byId = Object.fromEntries(result.modules.map((m) => [m.moduleId, m]))
    expect(byId.m1).toMatchObject({ mastery: 0.575, outcome: 'review', asked: 2, correct: 1 })
    expect(byId.m2).toMatchObject({ outcome: 'tested-out' }) // no hard item: 2 then 1, both right
    expect(byId.m6).toMatchObject({ outcome: 'normal', asked: 1, correct: 0 })
    expect(result.startModuleId).toBe('m1')
  })

  it('mixed: wrong then right on the easier probe → normal', () => {
    const answers: PlacementAnswer[] = [
      { id: 'q2', outcome: 'wrong' },
      { id: 'q1', outcome: 'correct' },
    ]
    const r = placementResult(BANK_12, SIX, answers)
    expect(r.modules[0]).toMatchObject({ mastery: 0.325, outcome: 'normal', asked: 2, correct: 1 })
    expect(r.modules[1]).toMatchObject({ mastery: PRIOR, outcome: 'normal', asked: 0 })
  })

  it('mixed with "I don\'t know": idk on a hard item costs less than idk on an easy one', () => {
    const hardIdk = placementResult(BANK_12, SIX, [{ id: 'q2', outcome: 'correct' }, { id: 'q3', outcome: 'idk' }])
    const easyIdk = placementResult(BANK_12, SIX, [{ id: 'q2', outcome: 'correct' }, { id: 'q1', outcome: 'idk' }])
    expect(hardIdk.modules[0]!.mastery).toBeGreaterThan(easyIdk.modules[0]!.mastery)
    expect(hardIdk.modules[0]!.outcome).toBe('review')
  })
})

// ---------------------------------------------------------------- carrying the record across modules

describe('record carried across modules', () => {
  it('after a module answered all correct, the next module opens with its hardest item', () => {
    const answers: PlacementAnswer[] = [
      { id: 'q2', outcome: 'correct' },
      { id: 'q3', outcome: 'correct' },
    ]
    expect(nextQuestion(BIG_SIX, SIX, answers)).toMatchObject({ module: 'm2', difficulty: 3 })
  })

  it('after a module with a miss, the next module opens at difficulty 2', () => {
    const answers: PlacementAnswer[] = [
      { id: 'q2', outcome: 'correct' },
      { id: 'q3', outcome: 'wrong' },
    ]
    expect(nextQuestion(BIG_SIX, SIX, answers)).toMatchObject({ module: 'm2', difficulty: 2 })
    expect(nextQuestion(BIG_SIX, SIX, [{ id: 'q2', outcome: 'idk' }, { id: 'q1', outcome: 'correct' }])).toMatchObject({
      module: 'm2',
      difficulty: 2,
    })
  })

  it('falls back 3 → 2 → 1 when opening hard', () => {
    const b = bank('m1:3', 'm2:1', 'm2:2')
    expect(nextQuestion(b, ['m1', 'm2'], [{ id: 'q1', outcome: 'correct' }])).toMatchObject({ id: 'q3', difficulty: 2 })
  })

  it('does not spend a second question on a module already tested out', () => {
    const answers: PlacementAnswer[] = [
      { id: 'q2', outcome: 'correct' },
      { id: 'q3', outcome: 'correct' },
      { id: 'q6', outcome: 'correct' }, // m2:3 → 0.86
    ]
    expect(placementResult(BIG_SIX, SIX, answers).modules[1]).toMatchObject({ outcome: 'tested-out', asked: 1 })
    expect(nextQuestion(BIG_SIX, SIX, answers)).toMatchObject({ module: 'm3', difficulty: 3 })
  })

  it('a hard opener that is missed is followed by an easier probe', () => {
    const answers: PlacementAnswer[] = [
      { id: 'q2', outcome: 'correct' },
      { id: 'q3', outcome: 'correct' },
      { id: 'q6', outcome: 'wrong' }, // m2:3
    ]
    expect(nextQuestion(BIG_SIX, SIX, answers)).toMatchObject({ module: 'm2', difficulty: 2 })
  })

  it('opens with the hardest item when the budget leaves a module only one question', () => {
    // 12 modules, 12 questions: no room for follow-ups, so every module gets one d3 regardless of the record.
    const twelve = mods(12)
    const b = bank(...twelve.flatMap((m) => [`${m}:1`, `${m}:2`, `${m}:3`]))
    expect(nextQuestion(b, twelve, [])).toMatchObject({ module: 'm1', difficulty: 3 })
    expect(run(b, twelve, allWrong).trail).toEqual(twelve.map((m) => `${m}:3`))
    expect(run(b, twelve, allCorrect).result.modules.every((m) => m.outcome === 'tested-out')).toBe(true)
    // maxPerModule 1 is the same situation.
    expect(nextQuestion(BIG_SIX, SIX, [], { maxQuestions: 12, maxPerModule: 1 })).toMatchObject({ difficulty: 3 })
  })

  it('7-module bank with uneven coverage: all correct tests out wherever the bank allows', () => {
    const b = bank('m1:1', 'm1:2', 'm1:3', 'm2:1', 'm2:3', 'm3:1', 'm3:3', 'm4:1', 'm4:2', 'm5:2', 'm5:3', 'm6:2', 'm6:3', 'm7:1', 'm7:2')
    const result = expectAllCorrectOutcomes(b, mods(7))
    expect(result.modules.every((m) => m.outcome === 'tested-out')).toBe(true)
    expect(result.questionsAsked).toBeLessThanOrEqual(12)
  })

  it('8-module bank with uneven coverage: all correct tests out wherever the bank allows', () => {
    const b = bank('m1:2', 'm1:3', 'm2:1', 'm2:2', 'm3:3', 'm4:2', 'm4:3', 'm5:1', 'm5:2', 'm6:2', 'm7:3', 'm8:1', 'm8:3')
    const result = expectAllCorrectOutcomes(b, mods(8))
    // Only m6 (a lone d2) can't provide enough evidence.
    expect(result.modules.map((m) => m.outcome)).toEqual([
      'tested-out',
      'tested-out',
      'tested-out',
      'tested-out',
      'tested-out',
      'review',
      'tested-out',
      'tested-out',
    ])
    expect(result.startModuleId).toBe('m6')
  })
})

describe('8-question bank', () => {
  it('all correct: covers every module without running out of questions', () => {
    const { trail, result } = run(BANK_8, SIX, allCorrect)
    expect(trail).toEqual(['m1:2', 'm1:3', 'm2:2', 'm2:1', 'm3:2', 'm4:3', 'm5:1', 'm6:2'])
    // m3, m5, m6 each have a single item below d3: review is the most a single answer there can give.
    expect(result.modules.map((m) => m.outcome)).toEqual(['tested-out', 'tested-out', 'review', 'tested-out', 'review', 'review'])
    expect(result.startModuleId).toBe('m3')
    expectAllCorrectOutcomes(BANK_8, SIX)
  })

  it('all wrong: every module normal, start at module 1', () => {
    const { asked, result } = run(BANK_8, SIX, allWrong)
    expect(new Set(asked.map((q) => q.module))).toEqual(new Set(SIX))
    expect(result.modules.every((m) => m.outcome === 'normal')).toBe(true)
    expect(result.startModuleId).toBe('m1')
  })

  it('all "I don\'t know": every module normal', () => {
    expect(run(BANK_8, SIX, allIdk).result.modules.every((m) => m.outcome === 'normal')).toBe(true)
  })

  it('mixed: alternating answers ends with a mix of outcomes and never exceeds the bank', () => {
    const { asked, result } = run(BANK_8, SIX, (_, i) => (i % 2 ? 'wrong' : 'correct'))
    expect(asked.length).toBeLessThanOrEqual(8)
    expect(new Set(result.modules.map((m) => m.outcome)).size).toBeGreaterThan(1)
  })
})

// ---------------------------------------------------------------- results

describe('placement result', () => {
  it('lists every module in order, including ones never asked (prior, normal)', () => {
    const r = placementResult(BANK_12, SIX, [])
    expect(r.modules.map((m) => m.moduleId)).toEqual(SIX)
    expect(r.modules.every((m) => m.mastery === PRIOR && m.outcome === 'normal' && m.asked === 0)).toBe(true)
    expect(r.startModuleId).toBe('m1')
    expect(r.questionsAsked).toBe(0)
  })

  it('startModuleId is null when every module is tested out', () => {
    const b = bank('m1:2', 'm1:3', 'm2:2', 'm2:3')
    const { result } = run(b, ['m1', 'm2'], allCorrect)
    expect(result.modules.every((m) => m.outcome === 'tested-out')).toBe(true)
    expect(result.startModuleId).toBeNull()
  })

  it('estimateMastery matches the result', () => {
    const { answers, result } = run(BANK_12, SIX, (q) => (q.difficulty === 1 ? 'wrong' : 'correct'))
    const m = estimateMastery(BANK_12, SIX, answers)
    expect(result.modules.map((x) => x.mastery)).toEqual(SIX.map((id) => m[id]))
  })

  it('"start from the beginning" override keeps mastery but starts at module 1 with nothing skipped', () => {
    const { result } = run(BANK_12, SIX, allCorrect)
    const o = startFromBeginning(result)
    expect(o.startModuleId).toBe('m1')
    expect(o.modules.every((m) => m.outcome === 'normal')).toBe(true)
    expect(o.modules.map((m) => m.mastery)).toEqual(result.modules.map((m) => m.mastery))
    expect(result.modules[0]!.outcome).toBe('tested-out') // input not mutated
  })
})

// ---------------------------------------------------------------- real content

describe('every topic on disk', () => {
  for (const slug of listDoneSlugs()) {
    it(`${slug}: any learner gets a full estimate within 12 questions`, () => {
      const topic = getTopic(slug)!
      const ids = topic.modules.map((m) => m.id)
      for (const learner of [allCorrect, allWrong, allIdk, (_: PlacementItem, i: number) => (i % 3 ? 'correct' : 'idk') as PlacementOutcome]) {
        const { asked, result } = run(topic.placement, ids, learner)
        expect(asked.length).toBeGreaterThan(0)
        expect(asked.length).toBeLessThanOrEqual(12)
        expect(asked[0]).toMatchObject({ module: 'm1' })
        expect(result.modules.every((m) => m.asked >= 1)).toBe(true)
        expect(result.modules.every((m) => m.mastery >= 0 && m.mastery <= 1)).toBe(true)
      }
      expect(run(topic.placement, ids, allWrong).result.startModuleId).toBe('m1')
      expect(run(topic.placement, ids, allWrong).result.modules.every((m) => m.outcome === 'normal')).toBe(true)
    })

    it(`${slug}: an all-correct learner tests out of every module whose bank allows it`, () => {
      const topic = getTopic(slug)!
      expectAllCorrectOutcomes(
        topic.placement,
        topic.modules.map((m) => m.id),
      )
    })
  }

  it('python-fundamentals (7 modules): all correct tests out of every module', () => {
    const topic = getTopic('python-fundamentals')!
    const ids = topic.modules.map((m) => m.id)
    expect(ids).toHaveLength(7)
    const { asked, result } = run(topic.placement, ids, allCorrect)
    expect(asked.length).toBeLessThanOrEqual(12)
    expect(result.modules.map((m) => m.outcome)).toEqual(Array(7).fill('tested-out'))
    expect(result.startModuleId).toBeNull()
  })

  it('golden topic: all correct tests out of everything except m5 (a single d2 item)', () => {
    const topic = getTopic('intro-statistics')!
    const { result } = run(topic.placement, topic.modules.map((m) => m.id), allCorrect)
    expect(result.modules.filter((m) => m.outcome !== 'tested-out').map((m) => [m.moduleId, m.outcome])).toEqual([['m5', 'review']])
    expect(result.startModuleId).toBe('m5')
  })

  it('golden topic: starts with its difficulty-2 module-1 question', () => {
    const topic = getTopic('intro-statistics')!
    const first = nextQuestion(topic.placement, topic.modules.map((m) => m.id), [])
    expect(first).toMatchObject({ module: 'm1', difficulty: 2 })
    expect(first?.prompt).toBeTruthy() // generic: returns the full question object
  })
})
