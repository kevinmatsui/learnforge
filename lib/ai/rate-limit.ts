/**
 * In-memory sliding-window rate limiter keyed by client IP.
 *
 * Per server instance (no database in the prototype). On a multi-instance deployment each instance keeps its own
 * counters, so the effective limit is per instance; good enough for a prototype and documented in backlog/done/A17.md.
 */

export interface RateWindow {
  limit: number
  windowMs: number
}

export interface RateResult {
  ok: boolean
  /** Seconds until the next request would be allowed (only when !ok). */
  retryAfter: number
  /** Requests left in the tightest window after this one. */
  remaining: number
}

export interface RateLimiter {
  check(key: string, now?: number): RateResult
  reset(): void
  readonly size: number
}

/** Above this many tracked keys, stale entries are pruned on the next check, then the oldest keys are evicted. */
const MAX_KEYS = 10_000

export function createRateLimiter(windows: RateWindow[]): RateLimiter {
  if (windows.length === 0) throw new Error('createRateLimiter needs at least one window')
  const longest = Math.max(...windows.map((w) => w.windowMs))
  const hits = new Map<string, number[]>()

  function prune(now: number) {
    for (const [k, ts] of hits) if ((ts.at(-1) ?? 0) <= now - longest) hits.delete(k)
    // Still too big (e.g. an IP-rotating flood): drop the oldest-inserted keys.
    for (const k of hits.keys()) {
      if (hits.size <= MAX_KEYS) break
      hits.delete(k)
    }
  }

  return {
    check(key, now = Date.now()) {
      if (hits.size > MAX_KEYS) prune(now)
      const ts = (hits.get(key) ?? []).filter((t) => t > now - longest)
      let retryAfter = 0
      let remaining = Infinity
      for (const w of windows) {
        const inWindow = ts.filter((t) => t > now - w.windowMs)
        if (inWindow.length >= w.limit) {
          const oldest = inWindow[inWindow.length - w.limit] ?? now
          retryAfter = Math.max(retryAfter, Math.ceil((oldest + w.windowMs - now) / 1000))
        }
        remaining = Math.min(remaining, w.limit - inWindow.length - 1)
      }
      if (retryAfter > 0) {
        hits.set(key, ts)
        return { ok: false, retryAfter: Math.max(1, retryAfter), remaining: 0 }
      }
      ts.push(now)
      hits.delete(key) // re-insert so Map order approximates recency for eviction
      hits.set(key, ts)
      return { ok: true, retryAfter: 0, remaining: Math.max(0, remaining) }
    },
    reset() {
      hits.clear()
    },
    get size() {
      return hits.size
    },
  }
}

/**
 * Best-effort client IP. On Vercel `x-forwarded-for` is set by the platform (first entry = client). Elsewhere these
 * headers can be spoofed unless a trusted proxy overwrites them; see known gaps in backlog/done/A17.md.
 */
export function clientIp(headers: Headers): string {
  const xff = headers.get('x-forwarded-for')
  const first = xff?.split(',')[0]?.trim()
  if (first) return first.slice(0, 64)
  const real = headers.get('x-real-ip')?.trim()
  if (real) return real.slice(0, 64)
  return 'unknown'
}
