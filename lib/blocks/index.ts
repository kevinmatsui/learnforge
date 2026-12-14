/**
 * Pure logic behind the lesson block renderers (components/blocks/*): grading, deterministic shuffles and the
 * attempt lifecycle shared by every gradable block. Components only render and wire events.
 */

/** What a practice block reports when it is resolved (answered correctly, or the answer was revealed). */
export interface BlockResult {
  correct: boolean
  /** Number of graded submissions, ≥1. */
  attempts: number
  usedHint: boolean
}

export type OnResult = (result: BlockResult) => void

// ------------------------------------------------------------------------------------------------ shuffle

/** FNV-1a 32-bit. */
function hash(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Deterministic permutation of 0..n-1 seeded by `seed` (so server and client render the same order). With
 * `derange`, the result is never the identity: an order puzzle must never start solved.
 */
export function shuffledIndices(n: number, seed: string, derange = true): number[] {
  const idx = Array.from({ length: n }, (_, i) => i)
  const rnd = mulberry32(hash(seed))
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[idx[i], idx[j]] = [idx[j]!, idx[i]!]
  }
  if (derange && n > 1 && idx.every((v, i) => v === i)) idx.push(idx.shift()!)
  return idx
}

// ------------------------------------------------------------------------------------------------ grading

export function gradeMcq(answer: number, choice: number): boolean {
  return answer === choice
}

export type OptionMark = 'correct' | 'wrong' | 'missed' | 'neutral'

export function gradeMulti(
  answers: number[],
  selected: number[],
  optionCount: number,
): { correct: boolean; marks: OptionMark[]; right: number; wrong: number; missed: number } {
  const want = new Set(answers)
  const got = new Set(selected)
  const marks: OptionMark[] = []
  let right = 0
  let wrong = 0
  let missed = 0
  for (let i = 0; i < optionCount; i++) {
    if (want.has(i) && got.has(i)) {
      marks.push('correct')
      right++
    } else if (got.has(i)) {
      marks.push('wrong')
      wrong++
    } else if (want.has(i)) {
      marks.push('missed')
      missed++
    } else marks.push('neutral')
  }
  return { correct: wrong === 0 && missed === 0, marks, right, wrong, missed }
}

/** Case-insensitive, whitespace-collapsed, typographic quotes/dashes folded, trailing full stop ignored. */
export function normalizeAnswer(s: string): string {
  return s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[−–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.$/, '')
    .trim()
}

/** Numbers match by value too ("0.50" = "0.5", "1,000" = "1000"). */
function sameAnswer(given: string, accepted: string): boolean {
  const a = normalizeAnswer(given)
  const b = normalizeAnswer(accepted)
  if (a === b) return true
  const num = (s: string) => (/^-?[\d,]*\.?\d+$/.test(s) ? Number(s.replace(/,/g, '')) : NaN)
  const na = num(a)
  return !Number.isNaN(na) && na === num(b)
}

export function gradeFill(blanks: string[][], values: string[]): { correct: boolean; perBlank: boolean[] } {
  const perBlank = blanks.map((accepted, i) => accepted.some((acc) => sameAnswer(values[i] ?? '', acc)))
  return { correct: perBlank.every(Boolean), perBlank }
}

/** Splits a fill prompt on its `___` markers. n blanks -> n+1 segments. */
export function splitFillPrompt(prompt: string): string[] {
  return prompt.split('___')
}

/**
 * `arrangement[i]` is the index (into the correct order) of the item placed at position i. Items with identical text
 * are interchangeable.
 */
export function gradeOrder(items: string[], arrangement: number[]): { correct: boolean; perPosition: boolean[] } {
  const perPosition = arrangement.map((itemIdx, pos) => items[itemIdx] === items[pos])
  return { correct: perPosition.length === items.length && perPosition.every(Boolean), perPosition }
}

/** Moves the element at `from` to `to`, shifting the rest. Returns a new array. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list
  const next = list.slice()
  const [it] = next.splice(from, 1)
  next.splice(to, 0, it!)
  return next
}

/**
 * `assignment[i]` is the index of the pair whose RIGHT side the learner matched to left item i (or null). Matching by
 * text, so pairs that share a right side ("Categorical" twice) accept either chip.
 */
export function gradeMatch(
  pairs: [string, string][],
  assignment: (number | null)[],
): { correct: boolean; perPair: boolean[] } {
  const perPair = pairs.map(([, right], i) => {
    const a = assignment[i]
    return a !== null && a !== undefined && pairs[a]?.[1] === right
  })
  return { correct: perPair.every(Boolean), perPair }
}

/** Compares program output with the expected output, ignoring trailing whitespace and line-ending style. */
export function normalizeOutput(s: string): string {
  return s
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.trimEnd())
    .join('\n')
    .trim()
}

export function outputMatches(actual: string, expected: string): boolean {
  return normalizeOutput(actual) === normalizeOutput(expected)
}

// ------------------------------------------------------------------------------------------------ attempts

export type AttemptStatus = 'answering' | 'retry' | 'correct' | 'revealed'

export interface AttemptState {
  status: AttemptStatus
  attempts: number
  usedHint: boolean
  /** Set once, when the block resolves; the component reports it via onResult. */
  result: BlockResult | null
}

export type AttemptAction =
  | { type: 'submit'; correct: boolean; maxAttempts: number }
  | { type: 'retry' }
  | { type: 'hint' }
  | { type: 'reveal' }

export const initialAttempts: AttemptState = { status: 'answering', attempts: 0, usedHint: false, result: null }

export const isResolved = (s: AttemptState) => s.status === 'correct' || s.status === 'revealed'

/**
 * Attempt lifecycle: answer -> (wrong -> retry -> answer)* -> correct | revealed. After `maxAttempts` wrong answers
 * (or "Show answer") the answer is revealed and the block resolves as incorrect. Resolved states are final.
 */
export function attemptReducer(state: AttemptState, action: AttemptAction): AttemptState {
  if (isResolved(state)) return state
  switch (action.type) {
    case 'submit': {
      if (state.status !== 'answering') return state
      const attempts = state.attempts + 1
      if (action.correct)
        return { ...state, status: 'correct', attempts, result: { correct: true, attempts, usedHint: state.usedHint } }
      if (attempts >= Math.max(1, action.maxAttempts))
        return { ...state, status: 'revealed', attempts, result: { correct: false, attempts, usedHint: state.usedHint } }
      return { ...state, status: 'retry', attempts }
    }
    case 'retry':
      return state.status === 'retry' ? { ...state, status: 'answering' } : state
    case 'hint':
      return { ...state, usedHint: true }
    case 'reveal': {
      const attempts = Math.max(1, state.attempts)
      return { ...state, status: 'revealed', attempts, result: { correct: false, attempts, usedHint: state.usedHint } }
    }
  }
}
