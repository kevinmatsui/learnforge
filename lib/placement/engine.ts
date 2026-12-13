/**
 * Placement engine (SPEC section 7). Pure and deterministic: every function derives its answer from the question bank,
 * the module order and the learner's answers so far. No randomness, no clock, no I/O — the same inputs always give the
 * same next question and the same result, so a placement check can be resumed from a saved answer list.
 *
 * Flow:
 * - Modules are visited in order. The learner's record carries across modules (SPEC: "correct → later module / harder
 *   item"): a module opens with the hardest item (3, 2, 1) when the previously visited module was answered all correct,
 *   or when the remaining budget leaves this module only one question (one d3 is the only single answer that can test
 *   out). Otherwise it opens at difficulty 2 (or the nearest available: 2, 1, 3).
 * - Correct → a harder item in the same module (else another item at the same level, else an easier confirmation);
 *   once the module is settled, move on to the next module.
 * - Wrong or "I don't know" → probe the same module with an easier item (else one at the same level, else move on).
 * - A module is settled after `maxPerModule` answers (default 2), once its mastery is already ≥ 0.8 (tested out — a
 *   second question would only spend budget), when no suitable follow-up exists, or when the remaining budget is only
 *   enough to give every unvisited module one question.
 * - Stop at `maxQuestions` (default 12) or when every module has an estimate (has been asked at least once and is
 *   settled).
 *
 * Mastery is a Bayesian-lite estimate: a Beta-style weighted average of a prior (0.3, worth 0.5 pseudo-answers) and
 * the answers, where a correct answer counts more the harder the item and a wrong answer counts more the easier it is.
 * Clamped to 0–1 and rounded to 3 decimals *before* any threshold comparison, so thresholds aren't at the mercy of
 * floating point (e.g. a raw 0.79999999 from summing weights compares as 0.8).
 *
 * Answers are trusted only as far as the current bank: saved answers can outlive content edits, so answers whose id is
 * no longer in the bank, whose item belongs to a module not in `moduleIds`, or that repeat an earlier id are ignored
 * everywhere (they neither count toward the 12-question budget nor move mastery). Items with a difficulty outside 1–3
 * carry no evidence.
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
  const w = outcome === 'correct' ? CORRECT_WEIGHT[difficulty] : WRONG_WEIGHT[difficulty]
  // A difficulty outside 1–3 (bad content) has no weight; ignore the answer rather than poison mastery with NaN.
  if (!Number.isFinite(w)) return ev
  return outcome === 'correct' ? { correct: ev.correct + w, total: ev.total + w } : { correct: ev.correct, total: ev.total + w }
}

/**
 * Mastery estimate in [0, 1], rounded to 3 decimals. The rounding happens here, before `moduleOutcome` compares against
 * 0.8 / 0.5, so a floating-point sum that lands a hair under a threshold still counts. Non-finite evidence → prior.
 */
export function masteryOf(ev: ModuleEvidence): number {
  const valid = Number.isFinite(ev.correct) && Number.isFinite(ev.total) && ev.total > 0
  const m = valid ? ev.correct / ev.total : Number.NaN
  return Number.isFinite(m) ? round3(clamp01(m)) : PRIOR
}

/** Module outcome from a (3-decimal rounded) mastery estimate. NaN counts as normal. */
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

/**
 * Pair answers with their bank items. Saved answers can outlive content edits, so this is lenient: answers with an id
 * not in the bank, an item whose module isn't in `moduleIds`, or a repeated id (only the first counts) are dropped.
 * Every public function goes through here, so the budget, the navigation and the mastery all see the same answers.
 */
function resolve<T extends PlacementItem>(
  bank: readonly T[],
  moduleIds: readonly string[],
  answers: readonly PlacementAnswer[],
): Asked<T>[] {
  const byId = new Map<string, T>()
  for (const q of bank) if (!byId.has(q.id)) byId.set(q.id, q)
  const modules = new Set(moduleIds)
  const seen = new Set<string>()
  const out: Asked<T>[] = []
  for (const a of answers) {
    const item = byId.get(a.id)
    if (!item || !modules.has(item.module) || seen.has(a.id)) continue
    seen.add(a.id)
    out.push({ item, outcome: a.outcome })
  }
  return out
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
/** Opening preference when the record says "this learner knows the material" or there's only room for one question. */
const HARDEST_FIRST = [3, 2, 1]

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
  const asked = resolve(bank, moduleIds, answers)
  if (asked.length >= config.maxQuestions) return null

  const groups = itemsByModule(bank, moduleIds)
  const askedIds = new Set(asked.map((a) => a.item.id))
  const askedPerModule = new Map<string, Asked<T>[]>()
  for (const a of asked) askedPerModule.set(a.item.module, [...(askedPerModule.get(a.item.module) ?? []), a])
  const unvisited = [...groups.keys()].filter((m) => !askedPerModule.has(m))
  const remaining = config.maxQuestions - asked.length

  const last = asked.at(-1)
  if (last) {
    const mod = last.item.module
    const mine = askedPerModule.get(mod)!
    const mastery = masteryOf(mine.reduce((ev, a) => updateEvidence(ev, a.item.difficulty, a.outcome), PRIOR_EVIDENCE))
    // Keep probing only while the module isn't already tested out and every unvisited module can still get its first
    // question afterwards.
    if (mine.length < config.maxPerModule && mastery < TESTED_OUT_AT && remaining > unvisited.length) {
      const follow = pick(groups.get(mod)!, askedIds, followUpPreference(last.item.difficulty, last.outcome))
      if (follow) return follow
    }
  }

  const nextModule = unvisited[0]
  if (!nextModule) return null
  // Carry the record forward: after a module answered all correct, open the next one with its hardest item. Also open
  // hard when this module can only get one question (budget or maxPerModule), since only a correct d3 can test out.
  const prev = last ? askedPerModule.get(last.item.module)! : []
  const prevAllCorrect = prev.length > 0 && prev.every((a) => a.outcome === 'correct')
  const onlyOne = remaining <= unvisited.length || config.maxPerModule <= 1
  return pick(groups.get(nextModule)!, askedIds, prevAllCorrect || onlyOne ? HARDEST_FIRST : FIRST_PREFERENCE) ?? null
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
  for (const { item, outcome } of resolve(bank, moduleIds, answers)) {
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
  const asked = resolve(bank, moduleIds, answers)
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
