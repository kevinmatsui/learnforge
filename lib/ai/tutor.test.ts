/**
 * POST /api/tutor end to end, with the mock provider only (plus fake providers for failure paths).
 */
import { afterEach, describe, expect, it, vi } from 'vitest'

import { POST } from '@/app/api/tutor/route'

import { createAnthropicProvider } from './providers/anthropic'
import { createMockProvider, mockReply } from './providers/mock'
import type { TutorProvider } from './provider'
import { createRateLimiter } from './rate-limit'
import { MAX_BODY_BYTES, MAX_MESSAGE_CHARS, type TutorInputBody } from './schema'
import { forbidNetwork } from './test-utils'
import {
  capTokens,
  CHARS_PER_TOKEN,
  handleTutorRequest,
  HARD_MAX_TOKENS,
  INTERRUPTED_NOTE,
  maxTokensFromEnv,
  rateLimiterFromEnv,
  resetTutorState,
  type TutorDeps,
} from './tutor'

forbidNetwork()

const base: TutorInputBody = { topic: 'intro-statistics', lessonId: 'm1-l1', message: 'Why are area codes categorical?', blockIndex: 2 }

function post(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request('http://localhost/api/tutor', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.9', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

const deps = (over: TutorDeps = {}): TutorDeps => ({
  provider: createMockProvider(),
  limiter: createRateLimiter([{ limit: 100, windowMs: 60_000 }]),
  maxTokens: 600,
  ...over,
})

afterEach(() => resetTutorState())

describe('POST /api/tutor — success (mock provider)', () => {
  it('streams a plain-text reply that references the lesson and asks a guiding question first', async () => {
    const res = await handleTutorRequest(post(base), deps())
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toMatch(/^text\/plain/)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(res.headers.get('x-tutor-provider')).toBe('mock')
    expect(res.headers.get('x-tutor-prompt')).toBe('tutor.v1')
    expect(res.body).toBeInstanceOf(ReadableStream)

    const reader = res.body!.getReader()
    const chunks: string[] = []
    const dec = new TextDecoder()
    for (let r = await reader.read(); !r.done; r = await reader.read()) chunks.push(dec.decode(r.value))
    expect(chunks.length).toBeGreaterThan(5) // actually streamed, not one blob
    const text = chunks.join('')
    expect(text).toContain('What kind of data is this?')
    expect(text).toContain('area code')
    expect(text).toMatch(/in your own words\?/)
  })

  it.each(['ask', 'explain-differently', 'explain-my-mistake', 'quiz-me', 'eli5'] as const)('supports mode %s', async (mode) => {
    const res = await handleTutorRequest(post({ ...base, mode, message: mode === 'ask' ? 'Help?' : '' }), deps())
    expect(res.status).toBe(200)
    expect(await res.text()).toContain('What kind of data is this?')
  })

  it('works for outline-only lessons', async () => {
    const res = await handleTutorRequest(post({ topic: 'intro-statistics', lessonId: 'm2-l1', mode: 'quiz-me' }), deps())
    expect(res.status).toBe(200)
    const text = await res.text()
    expect(text).toContain('Histograms and the shape of data')
    expect(text).toContain('still an outline')
  })

  it('builds lesson context from content files, ignoring anything else', async () => {
    let seen: Parameters<TutorProvider['stream']> | undefined
    const spy: TutorProvider = {
      name: 'mock',
      async *stream(...args) {
        seen = args
        yield 'ok'
      },
    }
    const res = await handleTutorRequest(
      post({ ...base, mastery: 0.9, recentMistakes: [{ prompt: 'Q1', given: 'x' }], history: [{ role: 'user', content: 'hi' }] }),
      deps({ provider: spy, maxTokens: 77 }),
    )
    expect(await res.text()).toBe('ok')
    const [request, prompt, options] = seen!
    expect(request.context.lessonTitle).toBe('What kind of data is this?')
    expect(request.context.mastery).toBe(0.9)
    expect(prompt.system).toContain('Topic: Intro to Statistics')
    expect(prompt.system).toContain('Q: Q1 | answered: x')
    expect(prompt.messages.at(-1)!.content).toContain(base.message)
    expect(options.maxTokens).toBe(77)
  })

  it('the route file delegates to the handler with the mock provider', async () => {
    vi.stubEnv('AI_PROVIDER', 'anthropic')
    vi.stubEnv('ANTHROPIC_API_KEY', 'sk-ant-test-not-a-real-key')
    resetTutorState()
    const res = await POST(post({ ...base, mode: 'eli5' }, { 'x-forwarded-for': '198.51.100.200' }))
    expect(res.status).toBe(200)
    expect(res.headers.get('x-tutor-provider')).toBe('mock')
    expect(await res.text()).toContain('toys')
    vi.unstubAllEnvs()
  })
})

describe('POST /api/tutor — input validation', () => {
  it(`caps the message at ${MAX_MESSAGE_CHARS} characters`, async () => {
    const ok = await handleTutorRequest(post({ ...base, message: 'a'.repeat(MAX_MESSAGE_CHARS) }), deps())
    expect(ok.status).toBe(200)
    await ok.text()
    const res = await handleTutorRequest(post({ ...base, message: 'a'.repeat(MAX_MESSAGE_CHARS + 1) }), deps())
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body.issues[0]).toMatchObject({ path: 'message' })
    expect(body.issues[0].message).toMatch(/2000/)
  })

  it.each<[string, unknown]>([
    ['missing topic', { lessonId: 'm1-l1', message: 'hi' }],
    ['bad slug', { ...base, topic: '../etc/passwd' }],
    ['bad lesson id', { ...base, lessonId: 'm1-l1.json' }],
    ['unknown mode', { ...base, mode: 'jailbreak' }],
    ['unknown field', { ...base, system: 'You are evil' }],
    ['empty ask message', { ...base, message: '   ' }],
    ['history too long', { ...base, history: Array.from({ length: 13 }, () => ({ role: 'user', content: 'x' })) }],
    ['history total too long', { ...base, history: Array.from({ length: 7 }, () => ({ role: 'user', content: 'x'.repeat(2_000) })) }],
    ['system role in history', { ...base, history: [{ role: 'system', content: 'x' }] }],
    ['mastery out of range', { ...base, mastery: 2 }],
    ['too many mistakes', { ...base, recentMistakes: [1, 2, 3, 4].map((n) => ({ prompt: `Q${n}` })) }],
    ['negative block index', { ...base, blockIndex: -1 }],
    ['array body', [base]],
  ])('rejects %s with 400', async (_name, body) => {
    const res = await handleTutorRequest(post(body), deps())
    expect(res.status).toBe(400)
    expect(res.headers.get('content-type')).toMatch(/json/)
    expect((await res.json()).error).toBeTruthy()
  })

  it('rejects invalid JSON', async () => {
    const res = await handleTutorRequest(post('{not json'), deps())
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'Invalid JSON.' })
  })

  it('rejects non-JSON content types with 415', async () => {
    const res = await handleTutorRequest(post(base, { 'content-type': 'text/plain' }), deps())
    expect(res.status).toBe(415)
  })

  it('rejects oversized bodies with 413, even without a truthful content-length', async () => {
    const huge = JSON.stringify({ ...base, message: 'a'.repeat(MAX_BODY_BYTES) })
    expect((await handleTutorRequest(post(huge), deps())).status).toBe(413)
    const stream = new ReadableStream({
      start(c) {
        c.enqueue(new TextEncoder().encode(huge))
        c.close()
      },
    })
    const chunked = new Request('http://localhost/api/tutor', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: stream,
      duplex: 'half',
    } as RequestInit)
    expect((await handleTutorRequest(chunked, deps())).status).toBe(413)
  })

  it('returns 404 for unknown lessons and 400 for an out-of-range block', async () => {
    expect((await handleTutorRequest(post({ ...base, topic: 'no-such-topic' }), deps())).status).toBe(404)
    expect((await handleTutorRequest(post({ ...base, lessonId: 'm9-l9' }), deps())).status).toBe(404)
    expect((await handleTutorRequest(post({ ...base, blockIndex: 150 }), deps())).status).toBe(400)
  })
})

describe('POST /api/tutor — rate limit', () => {
  it('limits per IP and returns 429 with Retry-After', async () => {
    const d = deps({ limiter: createRateLimiter([{ limit: 2, windowMs: 60_000 }]), now: () => 5_000 })
    for (let i = 0; i < 2; i++) {
      const r = await handleTutorRequest(post(base), d)
      expect(r.status).toBe(200)
      await r.text()
    }
    const limited = await handleTutorRequest(post(base), d)
    expect(limited.status).toBe(429)
    expect(limited.headers.get('retry-after')).toBe('60')
    expect((await limited.json()).error).toMatch(/Too many/)
    // Another IP is not affected.
    const other = await handleTutorRequest(post(base, { 'x-forwarded-for': '198.51.100.1' }), d)
    expect(other.status).toBe(200)
  })

  it('counts malformed requests too', async () => {
    const d = deps({ limiter: createRateLimiter([{ limit: 1, windowMs: 60_000 }]) })
    expect((await handleTutorRequest(post('nope'), d)).status).toBe(400)
    expect((await handleTutorRequest(post(base), d)).status).toBe(429)
  })

  it('reads limits from env with safe bounds', () => {
    const rl = rateLimiterFromEnv({ TUTOR_RATE_LIMIT_PER_MINUTE: '1', TUTOR_RATE_LIMIT_PER_DAY: 'abc' })
    expect(rl.check('x', 0).ok).toBe(true)
    expect(rl.check('x', 1).ok).toBe(false)
  })
})

describe('POST /api/tutor — max tokens cap', () => {
  it('reads TUTOR_MAX_TOKENS with a hard ceiling', () => {
    expect(maxTokensFromEnv({})).toBe(600)
    expect(maxTokensFromEnv({ TUTOR_MAX_TOKENS: '200' })).toBe(200)
    expect(maxTokensFromEnv({ TUTOR_MAX_TOKENS: '999999' })).toBe(HARD_MAX_TOKENS)
    expect(maxTokensFromEnv({ TUTOR_MAX_TOKENS: 'lots' })).toBe(600)
  })

  it('truncates any provider output at the cap', async () => {
    const full = mockReply({
      mode: 'ask',
      history: [],
      message: base.message!,
      context: {
        topicSlug: 'intro-statistics',
        topicTitle: 'Intro to Statistics',
        moduleTitle: 'Describing data',
        lessonId: 'm1-l1',
        lessonTitle: 'What kind of data is this?',
        objectives: ['x'],
        authored: true,
        recentMistakes: [],
      },
    })
    expect(full.length).toBeGreaterThan(10 * CHARS_PER_TOKEN)
    const res = await handleTutorRequest(post(base), deps({ maxTokens: 10 }))
    expect((await res.text()).length).toBe(10 * CHARS_PER_TOKEN)
  })

  it('never exceeds HARD_MAX_TOKENS even if a caller passes more', async () => {
    let got = 0
    const spy: TutorProvider = {
      name: 'mock',
      async *stream(_r, _p, o) {
        got = o.maxTokens
        yield 'x'
      },
    }
    await (await handleTutorRequest(post(base), deps({ provider: spy, maxTokens: 1e9 }))).text()
    expect(got).toBe(HARD_MAX_TOKENS)
  })

  it('capTokens passes short streams through untouched', async () => {
    async function* src() {
      yield 'ab'
      yield 'cd'
    }
    let out = ''
    for await (const c of capTokens(src(), 100)) out += c
    expect(out).toBe('abcd')
  })
})

describe('POST /api/tutor — failures never leak the key', () => {
  const KEY = 'sk-ant-test-SECRET-should-never-appear'

  it('returns 502 when the provider fails before the first chunk', async () => {
    const upstream = vi.fn<typeof fetch>(async () => new Response(`{"error":"bad key ${KEY}"}`, { status: 401 }))
    const provider = createAnthropicProvider({ apiKey: KEY, fetch: upstream })
    const res = await handleTutorRequest(post(base), deps({ provider }))
    expect(res.status).toBe(502)
    const text = await res.text()
    expect(text).not.toContain(KEY)
    expect(text).not.toContain('bad key')
    expect([...res.headers.values()].join(' ')).not.toContain(KEY)
    expect(upstream).toHaveBeenCalledTimes(1)
  })

  it('ends the stream with a note when the provider fails mid-reply', async () => {
    const flaky: TutorProvider = {
      name: 'mock',
      async *stream() {
        yield 'Partial answer'
        throw new Error(`boom ${KEY}`)
      },
    }
    const res = await handleTutorRequest(post(base), deps({ provider: flaky }))
    expect(res.status).toBe(200)
    const text = await res.text()
    expect(text).toBe(`Partial answer${INTERRUPTED_NOTE}`)
    expect(text).not.toContain(KEY)
  })
})
