/**
 * Placement engine (SPEC section 7). Pure and deterministic: every function derives its answer from the question bank,
 * the module order and the learner's answers so far. No randomness, no clock, no I/O — the same inputs always give the
 * same next question and the same result, so a placement check can be resumed from a saved answer list.
 *
 * Flow:
 * - Modules are visited in order. The first question of a module has difficulty 2 (or the nearest available: 2, 1, 3).
 * - Correct → a harder item in the same module (else another item at the same level, else an easier confirmation);
 *   once the module is settled, move on to the next module.
 * - Wrong or "I don't know" → probe the same module with an easier item (else one at the same level, else move on).
 * - A module is settled after `maxPerModule` answers (default 2), when no suitable follow-up exists, or when the
 *   remaining budget is only enough to give every unvisited module one question.
 * - Stop at `maxQuestions` (default 12) or when every module has an estimate (has been asked at least once and is
 *   settled).
 *
 * Mastery is a Bayesian-lite estimate: a Beta-style weighted average of a prior (0.3, worth 0.5 pseudo-answers) and
 * the answers, where a correct answer counts more the harder the item and a wrong answer counts more the easier it is.
 * Clamped to 0–1 and rounded to 3 decimals so thresholds aren't at the mercy of floating point.
 *
 * Client-safe: no imports from node or the content loader.
 */

export type Difficulty = 1 | 2 | 3

/** What the learner did with a placement question. "idk" is the "I don't know" button. */
export type PlacementOutcome = 'correct' | 'wrong' | 'idk'

/** The fields of a placement question the engine needs (PlacementQuestion from lib/content/schema.ts fits). */
export interface PlacementItem {
  id: string
  module: string
  difficulty: Difficulty
}

export interface PlacementAnswer {
  /** Placement question id. */
  id: string
  outcome: PlacementOutcome
}

export interface PlacementConfig {
  /** Hard stop. SPEC: 12. */
  maxQuestions: number
  /** Questions per module before it counts as settled. */
  maxPerModule: number
}

export const DEFAULT_CONFIG: PlacementConfig = { maxQuestions: 12, maxPerModule: 2 }

export const PRIOR = 0.3
/** How many answers the prior is worth. */
export const PRIOR_WEIGHT = 0.5
/** Evidence weight of a correct answer by difficulty: hard items say more about mastery. */
export const CORRECT_WEIGHT: Record<Difficulty, number> = { 1: 0.5, 2: 1, 3: 2 }
/** Evidence weight of a wrong / "I don't know" answer by difficulty: missing an easy item says more. */
export const WRONG_WEIGHT: Record<Difficulty, number> = { 1: 2, 2: 1, 3: 0.5 }

export const TESTED_OUT_AT = 0.8
export const REVIEW_AT = 0.5

/**
 * - tested-out: mastery ≥ 0.8 — learner may skip the module (it stays openable).
 * - review: 0.5 ≤ mastery < 0.8 — review the first lesson, then continue.
 * - normal: mastery < 0.5 — learn the module as usual.
 */
export type ModuleOutcome = 'tested-out' | 'review' | 'normal'

/** Running evidence for one module: weighted correct answers and total weight, both including the prior. */
export interface ModuleEvidence {
  correct: number
  total: number
}

export const PRIOR_EVIDENCE: ModuleEvidence = { correct: PRIOR * PRIOR_WEIGHT, total: PRIOR_WEIGHT }

const round3 = (x: number) => Math.round(x * 1000) / 1000
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

/** Mastery update: fold one answer into a module's evidence. "I don't know" counts as wrong. */
export function updateEvidence(ev: ModuleEvidence, difficulty: Difficulty, outcome: PlacementOutcome): ModuleEvidence {
  if (outcome === 'correct') {
    const w = CORRECT_WEIGHT[difficulty]
    return { correct: ev.correct + w, total: ev.total + w }
  }
  return { correct: ev.correct, total: ev.total + WRONG_WEIGHT[difficulty] }
}

/** Mastery estimate in [0, 1], rounded to 3 decimals. */
export function masteryOf(ev: ModuleEvidence): number {
  return ev.total > 0 ? round3(clamp01(ev.correct / ev.total)) : PRIOR
}

/** Module outcome from a mastery estimate. */
export function moduleOutcome(mastery: number): ModuleOutcome {
  if (mastery >= TESTED_OUT_AT) return 'tested-out'
  if (mastery >= REVIEW_AT) return 'review'
  return 'normal'
}

// ---------------------------------------------------------------- replaying answers

interface Asked<T extends PlacementItem> {
  item: T
  outcome: PlacementOutcome
}

/** Pair answers with their bank items. Throws on unknown or repeated ids (a caller bug, not learner input). */
function resolve<T extends PlacementItem>(bank: readonly T[], answers: readonly PlacementAnswer[]): Asked<T>[] {
  const byId = new Map(bank.map((q) => [q.id, q]))
  const seen = new Set<string>()
  return answers.map((a) => {
    const item = byId.get(a.id)
    if (!item) throw new Error(`placement: unknown question id "${a.id}"`)
    if (seen.has(a.id)) throw new Error(`placement: question "${a.id}" answered twice`)
    seen.add(a.id)
    return { item, outcome: a.outcome }
  })
}

/** Bank items grouped per module, in module order. Modules with no items are absent; items of unknown modules ignored. */
function itemsByModule<T extends PlacementItem>(bank: readonly T[], moduleIds: readonly string[]): Map<string, T[]> {
  const map = new Map<string, T[]>()
  for (const id of moduleIds) {
    const items = bank.filter((q) => q.module === id)
    if (items.length) map.set(id, items)
  }
  return map
}

/** First unasked item whose difficulty comes first in `preference` (bank order breaks ties). */
function pick<T extends PlacementItem>(items: readonly T[], asked: ReadonlySet<string>, preference: readonly number[]): T | undefined {
  for (const d of preference) {
    const hit = items.find((q) => q.difficulty === d && !asked.has(q.id))
    if (hit) return hit
  }
  return undefined
}

const FIRST_PREFERENCE = [2, 1, 3]

/** Follow-up in the same module after an answer at difficulty `d`. */
function followUpPreference(d: Difficulty, outcome: PlacementOutcome): number[] {
  if (outcome === 'correct') {
    // harder (nearest first), then the same level, then an easier confirmation (nearest first)
    return [...[1, 2, 3].filter((x) => x > d), d, ...[3, 2, 1].filter((x) => x < d)]
  }
  // easier (nearest first), then the same level; never harder after a miss
  return [...[3, 2, 1].filter((x) => x < d), d]
}

// ---------------------------------------------------------------- next question / stop rule

/**
 * The next question to ask, or null when the placement check is over (stop rule: `maxQuestions` reached, or every
 * module has an estimate).
 */
export function nextQuestion<T extends PlacementItem>(
  bank: readonly T[],
  moduleIds: readonly string[],
  answers: readonly PlacementAnswer[],
  config: PlacementConfig = DEFAULT_CONFIG,
): T | null {
  const asked = resolve(bank, answers)
  if (asked.length >= config.maxQuestions) return null

  const groups = itemsByModule(bank, moduleIds)
  const askedIds = new Set(asked.map((a) => a.item.id))
  const askedPerModule = new Map<string, number>()
  for (const a of asked) askedPerModule.set(a.item.module, (askedPerModule.get(a.item.module) ?? 0) + 1)
  const unvisited = [...groups.keys()].filter((m) => !askedPerModule.has(m))

  const last = asked.at(-1)
  if (last && groups.has(last.item.module)) {
    const mod = last.item.module
    const remaining = config.maxQuestions - asked.length
    // Keep probing only if every unvisited module can still get its first question afterwards.
    if ((askedPerModule.get(mod) ?? 0) < config.maxPerModule && remaining > unvisited.length) {
      const follow = pick(groups.get(mod)!, askedIds, followUpPreference(last.item.difficulty, last.outcome))
      if (follow) return follow
    }
  }

  const nextModule = unvisited[0]
  return nextModule ? (pick(groups.get(nextModule)!, askedIds, FIRST_PREFERENCE) ?? null) : null
}

/** True when the placement check is over (same rule as `nextQuestion(...) === null`). */
export function isPlacementDone(
  bank: readonly PlacementItem[],
  moduleIds: readonly string[],
  answers: readonly PlacementAnswer[],
  config: PlacementConfig = DEFAULT_CONFIG,
): boolean {
  return nextQuestion(bank, moduleIds, answers, config) === null
}

/**
 * Upper bound on how many questions this bank can ask (for a progress bar): min(maxQuestions, Σ min(maxPerModule,
 * items in module)). The real count can be lower when modules settle early.
 */
export function maxPlacementQuestions(
  bank: readonly PlacementItem[],
  moduleIds: readonly string[],
  config: PlacementConfig = DEFAULT_CONFIG,
): number {
  let n = 0
  for (const items of itemsByModule(bank, moduleIds).values()) n += Math.min(config.maxPerModule, items.length)
  return Math.min(config.maxQuestions, n)
}

// ---------------------------------------------------------------- results

export interface ModuleResult {
  moduleId: string
  mastery: number
  outcome: ModuleOutcome
  /** Questions asked in this module. */
  asked: number
  correct: number
}

export interface PlacementResult {
  /** One entry per module id, in module order. Modules never asked keep the prior (0.3, normal). */
  modules: ModuleResult[]
  /** "Start here": the first module that isn't tested out, or null when every module is tested out. */
  startModuleId: string | null
  questionsAsked: number
}

/** Mastery per module after the answers so far (prior 0.3 for modules not asked). */
export function estimateMastery(
  bank: readonly PlacementItem[],
  moduleIds: readonly string[],
  answers: readonly PlacementAnswer[],
): Record<string, number> {
  const ev = new Map<string, ModuleEvidence>(moduleIds.map((id) => [id, PRIOR_EVIDENCE]))
  for (const { item, outcome } of resolve(bank, answers)) {
    const cur = ev.get(item.module)
    if (cur) ev.set(item.module, updateEvidence(cur, item.difficulty, outcome))
  }
  return Object.fromEntries(moduleIds.map((id) => [id, masteryOf(ev.get(id)!)]))
}

/** Module outcomes and the start module. Works mid-check too (it simply reflects the answers so far). */
export function placementResult(
  bank: readonly PlacementItem[],
  moduleIds: readonly string[],
  answers: readonly PlacementAnswer[],
): PlacementResult {
  const asked = resolve(bank, answers)
  const mastery = estimateMastery(bank, moduleIds, answers)
  const modules = moduleIds.map((moduleId): ModuleResult => {
    const mine = asked.filter((a) => a.item.module === moduleId)
    return {
      moduleId,
      mastery: mastery[moduleId]!,
      outcome: moduleOutcome(mastery[moduleId]!),
      asked: mine.length,
      correct: mine.filter((a) => a.outcome === 'correct').length,
    }
  })
  return {
    modules,
    startModuleId: modules.find((m) => m.outcome !== 'tested-out')?.moduleId ?? null,
    questionsAsked: asked.length,
  }
}

/**
 * "I want to start from the beginning": the learner's override. Keeps the measured mastery (so the path can still
 * show it) but treats every module as normal and starts at the first module.
 */
export function startFromBeginning(result: PlacementResult): PlacementResult {
  return {
    ...result,
    modules: result.modules.map((m) => ({ ...m, outcome: 'normal' })),
    startModuleId: result.modules[0]?.moduleId ?? null,
  }
}
