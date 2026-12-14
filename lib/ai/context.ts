/**
 * Builds the tutor's lesson context on the server from content files. The client only sends ids (topic slug,
 * lesson id, block index); titles, objectives and block text come from our own content, so a client cannot
 * inject a fake lesson into the system prompt.
 */
import type { ContentLoader } from '@/lib/content/load'
import type { Block, QuestionBlock } from '@/lib/content/schema'

import type { TutorBlockContext, TutorContext, TutorMistake } from './provider'

/** Max characters of block detail put in the prompt. */
export const MAX_BLOCK_DETAIL = 1_500

const letters = (i: number) => String.fromCharCode(65 + i)

/** Turns Markdown-ish content into plain one-line text. */
export function plain(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*_`#>]+/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

function firstSentence(s: string, max = 120): string {
  const p = plain(s)
  const m = p.match(/^(.+?[.!?])(\s|$)/)
  const out = m?.[1] ?? p
  return out.length > max ? `${out.slice(0, max - 1).trimEnd()}…` : out
}

function clip(s: string, max = MAX_BLOCK_DETAIL): string {
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s
}

/** One-line label + prompt-ready detail for every block type. */
export function describeBlock(block: Block | QuestionBlock): { label: string; detail: string } {
  switch (block.type) {
    case 'text':
      return { label: firstSentence(block.md), detail: plain(block.md) }
    case 'callout':
      return { label: firstSentence(block.md), detail: `${block.variant} callout: ${plain(block.md)}` }
    case 'example':
      return {
        label: firstSentence(block.problem),
        detail: [
          `Worked example: ${plain(block.problem)}`,
          ...block.steps.map((s, i) => `Step ${i + 1}: ${plain(s)}`),
          `Answer: ${plain(block.answer)}`,
        ].join('\n'),
      }
    case 'mcq':
      return {
        label: firstSentence(block.prompt),
        detail: [
          `Question: ${plain(block.prompt)}`,
          ...block.options.map((o, i) => `${letters(i)}. ${plain(o)}`),
          `Correct: ${letters(block.answer)}`,
          `Explanation: ${plain(block.explain)}`,
        ].join('\n'),
      }
    case 'multi':
      return {
        label: firstSentence(block.prompt),
        detail: [
          `Select all that apply: ${plain(block.prompt)}`,
          ...block.options.map((o, i) => `${letters(i)}. ${plain(o)}`),
          `Correct: ${block.answers.map(letters).join(', ')}`,
          `Explanation: ${plain(block.explain)}`,
        ].join('\n'),
      }
    case 'fill':
      return {
        label: firstSentence(block.prompt),
        detail: [
          `Fill in the blank(s): ${plain(block.prompt)}`,
          `Accepted: ${block.blanks.map((b) => b.join(' / ')).join('; ')}`,
          `Explanation: ${plain(block.explain)}`,
        ].join('\n'),
      }
    case 'order':
      return {
        label: firstSentence(block.prompt),
        detail: [`Put in order: ${plain(block.prompt)}`, ...block.items.map((s, i) => `${i + 1}. ${plain(s)}`), `Why: ${plain(block.explain)}`].join(
          '\n',
        ),
      }
    case 'match':
      return {
        label: firstSentence(block.prompt),
        detail: [`Match: ${plain(block.prompt)}`, ...block.pairs.map(([l, r]) => `${plain(l)} → ${plain(r)}`), `Why: ${plain(block.explain)}`].join(
          '\n',
        ),
      }
    case 'flashcards':
      return {
        label: `Flashcards: ${block.cards.map((c) => plain(c.front)).slice(0, 3).join(', ')}`,
        detail: ['Flashcards:', ...block.cards.map((c) => `${plain(c.front)}: ${plain(c.back)}`)].join('\n'),
      }
    case 'slider':
      return {
        label: firstSentence(block.prompt),
        detail: `Interactive slider: ${plain(block.prompt)} (${block.var.name} from ${block.var.min} to ${block.var.max}; ${block.outputLabel} = ${block.expr}${block.unit ? ` ${block.unit}` : ''})`,
      }
    case 'diagram':
      return { label: firstSentence(block.caption), detail: `Diagram: ${plain(block.caption)}` }
    case 'code':
      return {
        label: firstSentence(block.prompt),
        detail: [`JavaScript exercise: ${plain(block.prompt)}`, 'Starter code:', block.starter, `Expected output: ${block.expectedOutput}`].join('\n'),
      }
    case 'recap':
      return { label: 'Lesson recap', detail: ['Recap:', ...block.points.map((p) => `- ${plain(p)}`)].join('\n') }
  }
}

export interface ContextInput {
  topic: string
  lessonId: string
  blockIndex?: number
  inCheck?: boolean
  mastery?: number
  recentMistakes?: TutorMistake[]
  learnerAnswer?: string
}

export type ContextResult = { ok: true; context: TutorContext } | { ok: false; status: 404 | 400; error: string }

type Loader = Pick<ContentLoader, 'getTopic' | 'getLesson' | 'getLessonLocation'>

export function buildTutorContext(input: ContextInput, loader: Loader): ContextResult {
  const topic = loader.getTopic(input.topic)
  const location = topic ? loader.getLessonLocation(input.topic, input.lessonId) : undefined
  if (!topic || !location) return { ok: false, status: 404, error: 'Unknown topic or lesson.' }

  const lesson = location.ref.authored ? loader.getLesson(input.topic, input.lessonId) : undefined

  let block: TutorBlockContext | undefined
  if (input.blockIndex !== undefined) {
    if (!lesson) return { ok: false, status: 400, error: 'This lesson has no blocks yet.' }
    const list: (Block | QuestionBlock)[] = input.inCheck ? lesson.check : lesson.blocks
    const b = list[input.blockIndex]
    if (!b) return { ok: false, status: 400, error: 'Block index out of range.' }
    const { label, detail } = describeBlock(b)
    block = { index: input.blockIndex, inCheck: !!input.inCheck, type: b.type, label, detail: clip(detail) }
  }

  return {
    ok: true,
    context: {
      topicSlug: topic.slug,
      topicTitle: topic.title,
      moduleTitle: location.module.title,
      lessonId: location.ref.id,
      lessonTitle: lesson?.title ?? location.ref.title,
      objectives: [...location.ref.objectives],
      authored: !!lesson,
      block,
      mastery: input.mastery,
      recentMistakes: (input.recentMistakes ?? []).slice(-3),
      learnerAnswer: input.learnerAnswer,
    },
  }
}
