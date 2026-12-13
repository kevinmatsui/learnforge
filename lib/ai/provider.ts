/**
 * Tutor provider interface (SPEC §8).
 *
 * A provider turns a fully built tutor request (lesson context + conversation) into a stream of text chunks.
 * - `mock` is the default: deterministic, offline, used by every test and by CI.
 * - `anthropic` is used ONLY when the owner sets both `AI_PROVIDER=anthropic` and `ANTHROPIC_API_KEY`,
 *   and never under a test runner (see `selectProviderName`).
 *
 * Server-only: this module may construct the Anthropic provider, which reads the API key. Never import it from a client
 * component; the client talks to POST /api/tutor.
 */
import { createAnthropicProvider } from './providers/anthropic'
import type { TutorMode } from './modes'
import { createMockProvider } from './providers/mock'

export { TUTOR_MODES, type TutorMode } from './modes'

export interface TutorMessage {
  role: 'user' | 'assistant'
  content: string
}

/** A short, plain-text description of the block the learner is looking at. */
export interface TutorBlockContext {
  /** 0-based index in `lesson.blocks`, or in the end-of-lesson check when `inCheck`. */
  index: number
  inCheck: boolean
  type: string
  /** One-line label for the block, e.g. the question prompt or the first sentence of a text block. */
  label: string
  /** Plain-text body for the prompt (question, options, correct answer and explanation for practice blocks). */
  detail: string
}

export interface TutorMistake {
  prompt: string
  given?: string
}

/** Everything the tutor knows about where the learner is. Built on the server from content files. */
export interface TutorContext {
  topicSlug: string
  topicTitle: string
  moduleTitle: string
  lessonId: string
  lessonTitle: string
  objectives: string[]
  /** False for outline-only lessons (no lesson file yet). */
  authored: boolean
  block?: TutorBlockContext
  /** Learner's estimated mastery of the current module, 0–1, if known. */
  mastery?: number
  /** Up to 3 recent mistakes, oldest first. */
  recentMistakes: TutorMistake[]
  /** For explain-my-mistake: what the learner answered on the current block. */
  learnerAnswer?: string
}

export interface TutorRequest {
  mode: TutorMode
  context: TutorContext
  /** Previous turns of this conversation, oldest first. Does not include `message`. */
  history: TutorMessage[]
  /** The learner's new message. May be empty for one-tap modes (quiz-me, explain-differently, ...). */
  message: string
}

/** The rendered prompt a real model receives (see lib/ai/prompts/tutor.v1.ts). */
export interface TutorPrompt {
  version: string
  system: string
  messages: TutorMessage[]
}

export interface StreamOptions {
  /** Hard cap on generated tokens. */
  maxTokens: number
  signal?: AbortSignal
}

export interface TutorProvider {
  readonly name: ProviderName
  /** Streams the reply as text chunks. Must stop when `signal` aborts. */
  stream(request: TutorRequest, prompt: TutorPrompt, options: StreamOptions): AsyncIterable<string>
}

export type ProviderName = 'mock' | 'anthropic'

type Env = Record<string, string | undefined>

/** True when running under a test runner. The live provider is never selected there, whatever the env says. */
export function isTestRuntime(env: Env): boolean {
  return env.NODE_ENV === 'test' || !!env.VITEST || !!env.PLAYWRIGHT_TEST
}

/** Pure selection rule: anthropic only with AI_PROVIDER=anthropic AND a non-empty key AND not under a test runner. */
export function selectProviderName(env: Env): ProviderName {
  const wanted = (env.AI_PROVIDER ?? 'mock').trim().toLowerCase()
  const key = (env.ANTHROPIC_API_KEY ?? '').trim()
  if (wanted === 'anthropic' && key !== '' && !isTestRuntime(env)) return 'anthropic'
  return 'mock'
}

export interface GetProviderOptions {
  /** Delay between mock chunks so the UI visibly streams. Ignored for the real provider. */
  mockChunkDelayMs?: number
}

export function getProvider(env: Env = process.env, opts: GetProviderOptions = {}): TutorProvider {
  if (selectProviderName(env) === 'anthropic') {
    return createAnthropicProvider({
      apiKey: (env.ANTHROPIC_API_KEY ?? '').trim(),
      model: env.ANTHROPIC_MODEL?.trim() || undefined,
    })
  }
  return createMockProvider({ chunkDelayMs: opts.mockChunkDelayMs })
}
