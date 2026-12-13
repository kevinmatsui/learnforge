import { describe, expect, it } from 'vitest'

import { clientIp, createRateLimiter } from './rate-limit'

describe('createRateLimiter', () => {
  it('allows up to the limit per window, then reports Retry-After', () => {
    const rl = createRateLimiter([{ limit: 3, windowMs: 60_000 }])
    const t = 1_000_000
    expect(rl.check('a', t)).toMatchObject({ ok: true, remaining: 2 })
    expect(rl.check('a', t + 1)).toMatchObject({ ok: true, remaining: 1 })
    expect(rl.check('a', t + 2)).toMatchObject({ ok: true, remaining: 0 })
    const denied = rl.check('a', t + 10_000)
    expect(denied.ok).toBe(false)
    expect(denied.retryAfter).toBe(50)
    // Other keys are independent.
    expect(rl.check('b', t + 10_000).ok).toBe(true)
  })

  it('slides: requests free up as they age out', () => {
    const rl = createRateLimiter([{ limit: 2, windowMs: 1_000 }])
    expect(rl.check('a', 0).ok).toBe(true)
    expect(rl.check('a', 500).ok).toBe(true)
    expect(rl.check('a', 900).ok).toBe(false)
    expect(rl.check('a', 1_001).ok).toBe(true)
    expect(rl.check('a', 1_200).ok).toBe(false)
    expect(rl.check('a', 1_501).ok).toBe(true)
  })

  it('denied requests do not extend the penalty', () => {
    const rl = createRateLimiter([{ limit: 1, windowMs: 1_000 }])
    rl.check('a', 0)
    for (let t = 100; t < 1_000; t += 100) expect(rl.check('a', t).ok).toBe(false)
    expect(rl.check('a', 1_000).ok).toBe(true)
  })

  it('enforces every window (per-minute and per-day)', () => {
    const rl = createRateLimiter([
      { limit: 2, windowMs: 60_000 },
      { limit: 3, windowMs: 86_400_000 },
    ])
    expect(rl.check('a', 0).ok).toBe(true)
    expect(rl.check('a', 1).ok).toBe(true)
    expect(rl.check('a', 2).ok).toBe(false)
    expect(rl.check('a', 60_001).ok).toBe(true)
    const day = rl.check('a', 120_002)
    expect(day.ok).toBe(false)
    expect(day.retryAfter).toBeGreaterThan(3_600)
  })

  it('stays bounded under many distinct keys', () => {
    const rl = createRateLimiter([{ limit: 1, windowMs: 1_000 }])
    for (let i = 0; i < 10_050; i++) rl.check(`ip-${i}`, i)
    rl.check('late', 1_000_000)
    expect(rl.size).toBeLessThanOrEqual(10_001)
  })
})

describe('clientIp', () => {
  it('uses the first x-forwarded-for entry, then x-real-ip', () => {
    expect(clientIp(new Headers({ 'x-forwarded-for': '203.0.113.5, 10.0.0.1' }))).toBe('203.0.113.5')
    expect(clientIp(new Headers({ 'x-real-ip': '198.51.100.7' }))).toBe('198.51.100.7')
    expect(clientIp(new Headers())).toBe('unknown')
    expect(clientIp(new Headers({ 'x-forwarded-for': 'x'.repeat(500) })).length).toBe(64)
  })
})
