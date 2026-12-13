/**
 * Design tokens that JavaScript needs (the CSS source of truth is app/globals.css). Keep the two in sync.
 */

/** Type scale in px (docs/DESIGN.md): 12/14/16/18/22/28/36/48, mapped to Tailwind text-xs .. text-4xl. */
export const TYPE_SCALE = [
  { token: 'text-xs', px: 12 },
  { token: 'text-sm', px: 14 },
  { token: 'text-base', px: 16 },
  { token: 'text-lg', px: 18 },
  { token: 'text-xl', px: 22 },
  { token: 'text-2xl', px: 28 },
  { token: 'text-3xl', px: 36 },
  { token: 'text-4xl', px: 48 },
] as const

/** Motion durations in ms. 150-250ms ease-out for UI; spring for flips and drag. */
export const DURATION = { fast: 150, base: 200, slow: 250 } as const

export const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)'

/** Radius tokens in px. Cards use 12-16px. */
export const RADIUS = { sm: 8, md: 10, lg: 12, xl: 16, '2xl': 20 } as const

/** Spacing follows Tailwind's 4px grid (`--spacing: 0.25rem`). */
export const SPACING_UNIT_PX = 4

/** Mastery thresholds shared with placement (SPEC section 7): >= 0.8 tested out / mastered, 0.5-0.8 review. */
export const MASTERY_THRESHOLDS = { learning: 0.01, proficient: 0.5, mastered: 0.8 } as const

export type MasteryLevel = 'not-started' | 'learning' | 'proficient' | 'mastered'

export function masteryLevel(value: number): MasteryLevel {
  const v = clamp01(value)
  if (v >= MASTERY_THRESHOLDS.mastered) return 'mastered'
  if (v >= MASTERY_THRESHOLDS.proficient) return 'proficient'
  if (v >= MASTERY_THRESHOLDS.learning) return 'learning'
  return 'not-started'
}

export const MASTERY_LABEL: Record<MasteryLevel, string> = {
  'not-started': 'Not started',
  learning: 'Learning',
  proficient: 'Proficient',
  mastered: 'Mastered',
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(1, Math.max(0, value))
}
