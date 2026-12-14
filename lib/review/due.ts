/*
 * Due-review count for the nav badge. Read-only and defensive: the progress store (A11) and the SM-2-lite scheduler
 * (A16) own the `lf:v1` schema; this only needs `review.items[*].due` (ISO date string or epoch ms), as a map or an
 * array. Anything malformed counts as nothing due, never an error in the app shell.
 */

export const PROGRESS_KEY = 'lf:v1'

/** Fired on `window` by same-tab writers of `lf:v1` (the `storage` event only reaches other tabs). */
export const PROGRESS_EVENT = 'lf:progress'

function dueTime(item: unknown): number | null {
  if (!item || typeof item !== 'object') return null
  const due = (item as { due?: unknown }).due
  if (typeof due === 'number') return Number.isFinite(due) ? due : null
  if (typeof due === 'string') {
    const t = Date.parse(due)
    return Number.isNaN(t) ? null : t
  }
  return null
}

export function countDueReviews(state: unknown, now: number): number {
  if (!state || typeof state !== 'object') return 0
  const review = (state as { review?: unknown }).review
  if (!review || typeof review !== 'object') return 0
  const items = (review as { items?: unknown }).items
  if (!items || typeof items !== 'object') return 0
  const list: unknown[] = Array.isArray(items) ? items : Object.values(items)
  let count = 0
  for (const item of list) {
    const t = dueTime(item)
    if (t !== null && t <= now) count++
  }
  return count
}

export function readDueCount(storage: Pick<Storage, 'getItem'> | undefined, now: number): number {
  if (!storage) return 0
  try {
    const raw = storage.getItem(PROGRESS_KEY)
    return raw ? countDueReviews(JSON.parse(raw), now) : 0
  } catch {
    return 0
  }
}
