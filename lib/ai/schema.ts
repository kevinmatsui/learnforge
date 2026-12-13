/**
 * Zod schema for POST /api/tutor. Client-safe (zod only), so the tutor panel (A18) can share the types and limits.
 */
import { z } from 'zod'

import { LESSON_ID_RE, SLUG_RE } from '@/lib/content/schema'

import { TUTOR_MODES } from './modes'

/** Max characters in one learner message (and in any history message). */
export const MAX_MESSAGE_CHARS = 2_000
/** Max previous turns sent with a request. */
export const MAX_HISTORY_MESSAGES = 12
/** Max characters across all history messages. */
export const MAX_HISTORY_CHARS = 12_000
/** Max request body size in bytes, checked before JSON parsing. */
export const MAX_BODY_BYTES = 64 * 1024
export const MAX_MISTAKES = 3

const HistoryMessage = z.strictObject({
  role: z.enum(['user', 'assistant']),
  content: z.string().max(MAX_MESSAGE_CHARS, `history messages are capped at ${MAX_MESSAGE_CHARS} characters`),
})

const Mistake = z.strictObject({
  prompt: z.string().trim().min(1).max(300),
  given: z.string().trim().max(200).optional(),
})

export const TutorInput = z
  .strictObject({
    topic: z.string().max(100).regex(SLUG_RE, 'invalid topic slug'),
    lessonId: z.string().max(20).regex(LESSON_ID_RE, 'invalid lesson id'),
    mode: z.enum(TUTOR_MODES).default('ask'),
    message: z
      .string()
      .max(MAX_MESSAGE_CHARS, `message is capped at ${MAX_MESSAGE_CHARS} characters`)
      .default(''),
    history: z
      .array(HistoryMessage)
      .max(MAX_HISTORY_MESSAGES, `history is capped at ${MAX_HISTORY_MESSAGES} messages`)
      .default([]),
    blockIndex: z.number().int().min(0).max(199).optional(),
    inCheck: z.boolean().optional(),
    mastery: z.number().min(0).max(1).optional(),
    recentMistakes: z.array(Mistake).max(MAX_MISTAKES).optional(),
    learnerAnswer: z.string().trim().max(300).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.mode === 'ask' && v.message.trim() === '')
      ctx.addIssue({ code: 'custom', path: ['message'], message: 'message is required in ask mode' })
    const total = v.history.reduce((n, m) => n + m.content.length, 0)
    if (total > MAX_HISTORY_CHARS)
      ctx.addIssue({ code: 'custom', path: ['history'], message: `history is capped at ${MAX_HISTORY_CHARS} characters in total` })
    if (v.inCheck && v.blockIndex === undefined)
      ctx.addIssue({ code: 'custom', path: ['inCheck'], message: 'inCheck needs a blockIndex' })
  })

export type TutorInput = z.infer<typeof TutorInput>
/** What the client sends (defaults optional). */
export type TutorInputBody = z.input<typeof TutorInput>
