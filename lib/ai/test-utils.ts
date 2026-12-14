/** Shared helpers for lib/ai tests. Not imported by app code. */
import { afterEach, beforeEach, vi } from 'vitest'

import type { TutorContext, TutorRequest } from './provider'

/**
 * Makes any real network call fail loudly: the tutor tests must never reach a live model or external API.
 * Fakes are always injected explicitly (`createAnthropicProvider({ fetch })`).
 */
export function forbidNetwork(): void {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => {
        throw new Error('Network access is forbidden in tests (CLAUDE.md rule 3)')
      }),
    )
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })
}

export function makeContext(over: Partial<TutorContext> = {}): TutorContext {
  return {
    topicSlug: 'intro-statistics',
    topicTitle: 'Intro to Statistics',
    moduleTitle: 'Describing data',
    lessonId: 'm1-l1',
    lessonTitle: 'What kind of data is this?',
    objectives: ['Tell categorical from numerical data', 'Tell discrete from continuous numerical data'],
    authored: true,
    block: {
      index: 2,
      inCheck: false,
      type: 'mcq',
      label: 'A survey asks for each person’s phone area code.',
      detail: 'Question: A survey asks for each person’s phone area code.\nA. Numerical\nB. Categorical\nCorrect: B\nExplanation: Area codes identify places.',
    },
    recentMistakes: [],
    ...over,
  }
}

export function makeRequest(over: Partial<TutorRequest> = {}): TutorRequest {
  return { mode: 'ask', context: makeContext(), history: [], message: 'Why is it categorical?', ...over }
}

export async function collect(it: AsyncIterable<string>): Promise<string> {
  let out = ''
  for await (const c of it) out += c
  return out
}
