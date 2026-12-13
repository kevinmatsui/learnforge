/**
 * POST /api/tutor handler (SPEC §8, §11.5). The route file only delegates here, so all logic is unit-testable.
 *
 * Order of checks: rate limit (per IP) → content type → body size → JSON → Zod (2,000-char message cap) →
 * server-side lesson context → stream the provider's reply, capped at `maxTokens`.
 *
 * Responses:
 * - 200 `text/plain; charset=utf-8`, streamed. Headers: `x-tutor-provider`, `x-tutor-prompt`, `x-ratelimit-remaining`.
 * - JSON `{ error, issues? }` with 400 / 404 / 413 / 415 / 429 (+ `Retry-After`) / 502.
 * The API key is never included in any response; upstream error bodies are never forwarded.
 */
import * as content from '@/lib/content/load'

import { buildTutorContext } from './context'
import { buildTutorPrompt } from './prompts/tutor.v1'
import { getProvider, type TutorProvider, type TutorRequest } from './provider'
import { clientIp, createRateLimiter, type RateLimiter } from './rate-limit'
import { MAX_BODY_BYTES, TutorInput } from './schema'

/** Absolute ceiling on generated tokens, whatever TUTOR_MAX_TOKENS says. */
export const HARD_MAX_TOKENS = 1_024
export const DEFAULT_MAX_TOKENS = 600
export const DEFAULT_RATE_PER_MINUTE = 10
export const DEFAULT_RATE_PER_DAY = 200
/** Rough chars-per-token used to cap any provider's output (the real model also gets `max_tokens`). */
export const CHARS_PER_TOKEN = 4

type Env = Record<string, string | undefined>

function intEnv(v: string | undefined, fallback: number, min: number, max: number): number {
  const n = Number.parseInt(v ?? '', 10)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

export function maxTokensFromEnv(env: Env = process.env): number {
  return intEnv(env.TUTOR_MAX_TOKENS, DEFAULT_MAX_TOKENS, 32, HARD_MAX_TOKENS)
}

export function rateLimiterFromEnv(env: Env = process.env): RateLimiter {
  return createRateLimiter([
    { limit: intEnv(env.TUTOR_RATE_LIMIT_PER_MINUTE, DEFAULT_RATE_PER_MINUTE, 1, 1_000), windowMs: 60_000 },
    { limit: intEnv(env.TUTOR_RATE_LIMIT_PER_DAY, DEFAULT_RATE_PER_DAY, 1, 100_000), windowMs: 86_400_000 },
  ])
}

/** Stops a text stream once it reaches ~maxTokens (by character estimate). */
export async function* capTokens(source: AsyncIterable<string>, maxTokens: number): AsyncGenerator<string> {
  let budget = maxTokens * CHARS_PER_TOKEN
  for await (const chunk of source) {
    if (chunk.length >= budget) {
      if (budget > 0) yield chunk.slice(0, budget)
      return
    }
    budget -= chunk.length
    yield chunk
  }
}

export interface TutorDeps {
  provider?: TutorProvider
  limiter?: RateLimiter
  loader?: Parameters<typeof buildTutorContext>[1]
  maxTokens?: number
  now?: () => number
}

let sharedLimiter: RateLimiter | undefined
let sharedProvider: TutorProvider | undefined

function json(status: number, body: Record<string, unknown>, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  })
}

/** Reads the body as text, refusing more than `limit` bytes even if content-length lies or is missing. */
async function readBodyCapped(req: Request, limit: number): Promise<string | undefined> {
  if (!req.body) return ''
  const reader = req.body.getReader()
  const parts: Uint8Array[] = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > limit) {
      await reader.cancel().catch(() => {})
      return undefined
    }
    parts.push(value)
  }
  const all = new Uint8Array(size)
  let off = 0
  for (const p of parts) {
    all.set(p, off)
    off += p.byteLength
  }
  return new TextDecoder().decode(all)
}

export const INTERRUPTED_NOTE = '\n\n_The tutor was interrupted. Please try again._'

export async function handleTutorRequest(req: Request, deps: TutorDeps = {}): Promise<Response> {
  const limiter = deps.limiter ?? (sharedLimiter ??= rateLimiterFromEnv())
  const provider = deps.provider ?? (sharedProvider ??= getProvider(process.env, { mockChunkDelayMs: 15 }))
  const loader = deps.loader ?? content
  const maxTokens = Math.min(deps.maxTokens ?? maxTokensFromEnv(), HARD_MAX_TOKENS)

  // 1. Rate limit every request (including malformed ones) per client IP.
  const rate = limiter.check(clientIp(req.headers), deps.now?.())
  if (!rate.ok) {
    return json(
      429,
      { error: 'Too many tutor requests. Please wait a moment and try again.', retryAfter: rate.retryAfter },
      { 'retry-after': String(rate.retryAfter) },
    )
  }

  // 2. Content type and size, before parsing anything.
  const type = req.headers.get('content-type') ?? ''
  if (!/^application\/json\b/i.test(type)) return json(415, { error: 'Send JSON (content-type: application/json).' })
  const declared = Number(req.headers.get('content-length') ?? '0')
  if (declared > MAX_BODY_BYTES) return json(413, { error: 'Request too large.' })
  const text = await readBodyCapped(req, MAX_BODY_BYTES)
  if (text === undefined) return json(413, { error: 'Request too large.' })

  // 3. JSON + Zod.
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return json(400, { error: 'Invalid JSON.' })
  }
  const parsed = TutorInput.safeParse(raw)
  if (!parsed.success) {
    return json(400, {
      error: 'Invalid tutor request.',
      issues: parsed.error.issues.slice(0, 10).map((i) => ({ path: i.path.join('.'), message: i.message })),
    })
  }
  const input = parsed.data

  // 4. Lesson context from our own content files (never from the client).
  const ctx = buildTutorContext(input, loader)
  if (!ctx.ok) return json(ctx.status, { error: ctx.error })

  const request: TutorRequest = { mode: input.mode, context: ctx.context, history: input.history, message: input.message }
  const prompt = buildTutorPrompt(request)

  // 5. Stream. Pull the first chunk before answering so an upstream failure becomes a clean 502.
  const iterator = capTokens(provider.stream(request, prompt, { maxTokens, signal: req.signal }), maxTokens)[
    Symbol.asyncIterator
  ]()
  let first: IteratorResult<string>
  try {
    first = await iterator.next()
  } catch {
    return json(502, { error: 'The tutor is unavailable right now. Please try again later.' })
  }

  const encoder = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      if (!first.done && first.value) controller.enqueue(encoder.encode(first.value))
      if (first.done) controller.close()
    },
    async pull(controller) {
      if (first.done) return
      try {
        const { done, value } = await iterator.next()
        if (done) controller.close()
        else if (value) controller.enqueue(encoder.encode(value))
      } catch {
        controller.enqueue(encoder.encode(INTERRUPTED_NOTE))
        controller.close()
      }
    },
    async cancel() {
      await iterator.return?.(undefined)
    },
  })

  return new Response(stream, {
    status: 200,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'x-tutor-provider': provider.name,
      'x-tutor-prompt': prompt.version,
      'x-ratelimit-remaining': String(rate.remaining),
    },
  })
}

/** Test helper: forget the shared limiter/provider so env changes take effect. */
export function resetTutorState(): void {
  sharedLimiter = undefined
  sharedProvider = undefined
}
