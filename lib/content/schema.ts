/**
 * Zod schemas for everything under content/. Source of truth: docs/CONTENT_SCHEMA.md — keep the two in lockstep.
 *
 * These schemas validate ONE file at a time (catalog.yaml, tracks.yaml, topic.json, a lesson file). Rules that span
 * files (topic ↔ catalog, authored lesson ↔ lesson file, tracks ↔ catalog) live in lib/content/validate.ts.
 *
 * Client-safe: depends only on zod, so components may import the inferred types from here.
 */
import { z } from 'zod'

// ---------------------------------------------------------------- primitives

/** Non-empty after trimming. */
export const NonEmpty = z.string().trim().min(1, 'must be a non-empty string')

const strings = (min: number, max = Infinity) => {
  const arr = z.array(NonEmpty).min(min, `needs at least ${min} item(s)`)
  return Number.isFinite(max) ? arr.max(max, `allows at most ${max} item(s)`) : arr
}

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const Slug = z.string().regex(SLUG_RE, 'must be kebab-case (a-z, 0-9, single hyphens)')

export const Tier = z.enum(['A', 'B', 'C'])
export const Level = z.enum(['beginner', 'intermediate', 'advanced'])

const graphemes = (s: string) => [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(s)].length

/** Exactly one emoji (a single grapheme that is pictographic or a flag), e.g. "📊", "🛡️", "🇪🇸". */
export const Emoji = z
  .string()
  .refine((s) => graphemes(s) === 1 && /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(s), 'must be a single emoji')

/** A nudge that doesn't give the answer away. Only question blocks (mcq, multi, fill) may carry one. */
export const Hint = NonEmpty

/** URL fragment / stable key for a glossary term ("Standard deviation" -> "standard-deviation"). */
export function termAnchor(term: string): string {
  return term
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export const MAX_TEXT_WORDS = 150
export const countWords = (s: string) => s.trim().split(/\s+/).filter(Boolean).length

// ---------------------------------------------------------------- slider expression whitelist

export const EXPR_FUNCTIONS = ['sqrt', 'abs', 'round', 'min', 'max'] as const
const EXPR_CHARS = /^[0-9a-z_+\-*/^().,\s]*$/i
const EXPR_IDENT = /[a-z_][a-z0-9_]*/gi

/**
 * Returns a problem description, or undefined when `expr` only uses numbers, `varName`, + - * / ^ ( ) , and the
 * whitelisted functions. This is a static check only; evaluation is the job of the sandboxed expression parser.
 */
export function checkSliderExpr(expr: string, varName: string): string | undefined {
  if (!expr.trim()) return 'expr must be a non-empty string'
  if (!EXPR_CHARS.test(expr)) return 'expr has disallowed characters'
  for (const id of expr.match(EXPR_IDENT) ?? []) {
    if (id !== varName && !(EXPR_FUNCTIONS as readonly string[]).includes(id)) return `expr uses unknown identifier "${id}"`
  }
  return undefined
}

// ---------------------------------------------------------------- question blocks (also used in check/quiz/placement)

const McqFields = {
  type: z.literal('mcq'),
  prompt: NonEmpty,
  options: strings(2, 5),
  answer: z.number().int().nonnegative(),
  explain: NonEmpty,
  feedback: z.array(NonEmpty).optional(),
  hint: Hint.optional(),
}
const MultiFields = {
  type: z.literal('multi'),
  prompt: NonEmpty,
  options: strings(3, 6),
  answers: z.array(z.number().int().nonnegative()).min(1, 'needs at least 1 correct answer'),
  explain: NonEmpty,
  hint: Hint.optional(),
}
const FillFields = {
  type: z.literal('fill'),
  prompt: NonEmpty,
  blanks: z.array(strings(1)).min(1, 'needs at least 1 blank'),
  explain: NonEmpty,
  hint: Hint.optional(),
}

type McqShape = { options: string[]; answer: number; feedback?: string[] | undefined }
type MultiShape = { options: string[]; answers: number[] }
type FillShape = { prompt: string; blanks: string[][] }

function refineMcq(b: McqShape, ctx: z.RefinementCtx) {
  if (b.answer >= b.options.length) ctx.addIssue({ code: 'custom', path: ['answer'], message: 'mcq answer index out of range' })
  if (b.feedback && b.feedback.length !== b.options.length)
    ctx.addIssue({ code: 'custom', path: ['feedback'], message: 'mcq feedback must have one entry per option' })
}
function refineMulti(b: MultiShape, ctx: z.RefinementCtx) {
  if (b.answers.some((i) => i >= b.options.length))
    ctx.addIssue({ code: 'custom', path: ['answers'], message: 'multi answer index out of range' })
  if (new Set(b.answers).size !== b.answers.length)
    ctx.addIssue({ code: 'custom', path: ['answers'], message: 'multi answers must not repeat' })
}
function refineFill(b: FillShape, ctx: z.RefinementCtx) {
  const n = b.prompt.split('___').length - 1
  if (n !== b.blanks.length)
    ctx.addIssue({ code: 'custom', path: ['blanks'], message: `fill: ${n} "___" in prompt but ${b.blanks.length} answer list(s)` })
}

export const McqBlock = z.strictObject(McqFields).superRefine(refineMcq)
export const MultiBlock = z.strictObject(MultiFields).superRefine(refineMulti)
export const FillBlock = z.strictObject(FillFields).superRefine(refineFill)

export const QuestionBlock = z.discriminatedUnion('type', [McqBlock, MultiBlock, FillBlock])

// ---------------------------------------------------------------- the other block types

export const TextBlock = z.strictObject({
  type: z.literal('text'),
  md: NonEmpty.refine((s) => countWords(s) <= MAX_TEXT_WORDS, `text block must be ≤${MAX_TEXT_WORDS} words`),
})

export const CalloutBlock = z.strictObject({
  type: z.literal('callout'),
  variant: z.enum(['tip', 'warning', 'key']),
  md: NonEmpty,
})

export const ExampleBlock = z.strictObject({
  type: z.literal('example'),
  problem: NonEmpty,
  steps: strings(2),
  answer: NonEmpty,
})

export const OrderBlock = z.strictObject({
  type: z.literal('order'),
  prompt: NonEmpty,
  /** Listed in the CORRECT order; the app shuffles. */
  items: strings(3, 7),
  explain: NonEmpty,
})

export const MatchBlock = z.strictObject({
  type: z.literal('match'),
  prompt: NonEmpty,
  pairs: z.array(z.tuple([NonEmpty, NonEmpty])).min(3, 'needs 3–6 pairs').max(6, 'needs 3–6 pairs'),
  explain: NonEmpty,
})

export const Flashcard = z.strictObject({ front: NonEmpty, back: NonEmpty })
export const FlashcardsBlock = z.strictObject({
  type: z.literal('flashcards'),
  cards: z.array(Flashcard).min(3, 'needs 3–10 cards').max(10, 'needs 3–10 cards'),
})

export const SliderVar = z
  .strictObject({
    name: z.string().regex(/^[a-z_][a-z0-9_]*$/i, 'must be an identifier'),
    min: z.number(),
    max: z.number(),
    step: z.number().positive(),
    initial: z.number(),
  })
  .superRefine((v, ctx) => {
    if (v.min >= v.max) ctx.addIssue({ code: 'custom', path: ['max'], message: 'max must be greater than min' })
    if (v.initial < v.min || v.initial > v.max)
      ctx.addIssue({ code: 'custom', path: ['initial'], message: 'initial must be within [min, max]' })
    if ((EXPR_FUNCTIONS as readonly string[]).includes(v.name))
      ctx.addIssue({ code: 'custom', path: ['name'], message: 'name must not shadow a whitelisted function' })
  })

export const SliderBlock = z
  .strictObject({
    type: z.literal('slider'),
    prompt: NonEmpty,
    var: SliderVar,
    expr: z.string(),
    outputLabel: NonEmpty,
    unit: z.string().optional(),
  })
  .superRefine((b, ctx) => {
    const problem = checkSliderExpr(b.expr, b.var.name)
    if (problem) ctx.addIssue({ code: 'custom', path: ['expr'], message: problem })
  })

export const DiagramBlock = z.strictObject({
  type: z.literal('diagram'),
  mermaid: NonEmpty,
  caption: NonEmpty,
})

export const CodeBlock = z.strictObject({
  type: z.literal('code'),
  language: z.literal('js'),
  starter: z.string(),
  expectedOutput: z.string(),
  prompt: NonEmpty,
})

export const RecapBlock = z.strictObject({
  type: z.literal('recap'),
  points: strings(3, 5),
})

/** All 13 block types. */
export const Block = z.discriminatedUnion('type', [
  TextBlock,
  CalloutBlock,
  ExampleBlock,
  McqBlock,
  MultiBlock,
  FillBlock,
  OrderBlock,
  MatchBlock,
  FlashcardsBlock,
  SliderBlock,
  DiagramBlock,
  CodeBlock,
  RecapBlock,
])

export const BLOCK_TYPES = [
  'text',
  'callout',
  'example',
  'mcq',
  'multi',
  'fill',
  'order',
  'match',
  'flashcards',
  'slider',
  'diagram',
  'code',
  'recap',
] as const
export const QUESTION_TYPES = ['mcq', 'multi', 'fill'] as const
export const PRACTICE_TYPES = ['mcq', 'multi', 'fill', 'order', 'match', 'slider', 'code', 'flashcards'] as const

// ---------------------------------------------------------------- lesson file

export const LESSON_ID_RE = /^m[1-9]\d*-l[1-9]\d*$/
export const LessonId = z.string().regex(LESSON_ID_RE, 'must look like m1-l1')
export const MIN_LESSON_BLOCKS = 4

export const Lesson = z
  .strictObject({
    id: LessonId,
    title: NonEmpty,
    blocks: z.array(Block).min(MIN_LESSON_BLOCKS, `lesson needs ≥${MIN_LESSON_BLOCKS} blocks`),
    check: z.array(QuestionBlock).min(2, 'check needs 2–4 questions').max(4, 'check needs 2–4 questions'),
  })
  .superRefine((l, ctx) => {
    const practice = l.blocks.filter((b) => (PRACTICE_TYPES as readonly string[]).includes(b.type)).length
    if (practice < 2) ctx.addIssue({ code: 'custom', path: ['blocks'], message: `lesson needs ≥2 practice blocks (has ${practice})` })
    const last = l.blocks.at(-1)
    if (last && last.type !== 'recap')
      ctx.addIssue({ code: 'custom', path: ['blocks', l.blocks.length - 1], message: 'last block must be recap' })
  })

// ---------------------------------------------------------------- topic.json

export const MODULE_ID_RE = /^m[1-9]\d*$/

export const LessonRef = z.strictObject({
  id: LessonId,
  title: NonEmpty,
  minutes: z.number().int().min(3, 'minutes must be 3–8').max(8, 'minutes must be 3–8'),
  objectives: strings(1, 3),
  /** true => lessons/<id>.json must exist. false => outline-only lesson. */
  authored: z.boolean(),
})

export const Module = z.strictObject({
  id: z.string().regex(MODULE_ID_RE, 'must look like m1'),
  title: NonEmpty,
  summary: NonEmpty,
  lessons: z.array(LessonRef).min(2, 'module needs ≥2 lessons'),
  quiz: z.array(QuestionBlock).min(3, 'quiz needs 3–6 questions').max(6, 'quiz needs 3–6 questions').optional(),
})

export const GlossaryEntry = z.strictObject({ term: NonEmpty, definition: NonEmpty })

const placementFields = {
  id: NonEmpty,
  module: z.string().regex(MODULE_ID_RE, 'must look like m1'),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
}
export const PlacementQuestion = z.discriminatedUnion('type', [
  z.strictObject({ ...McqFields, ...placementFields }).superRefine(refineMcq),
  z.strictObject({ ...MultiFields, ...placementFields }).superRefine(refineMulti),
  z.strictObject({ ...FillFields, ...placementFields }).superRefine(refineFill),
])

export const MIN_PLACEMENT: Record<z.infer<typeof Tier>, number> = { A: 12, B: 8, C: 8 }

export const Topic = z
  .strictObject({
    slug: Slug,
    title: NonEmpty,
    category: Slug,
    emoji: Emoji.optional(),
    tier: Tier,
    tagline: NonEmpty.max(90, 'tagline must be ≤90 chars'),
    description: NonEmpty,
    estHours: z.number().positive(),
    levels: z.array(Level).min(1, 'needs at least 1 level'),
    prerequisites: z.array(NonEmpty),
    outcomes: strings(3, 6),
    modules: z.array(Module).min(4, 'need 4–8 modules').max(8, 'need 4–8 modules'),
    glossary: z.array(GlossaryEntry).min(5, 'glossary needs 5–40 terms').max(40, 'glossary needs 5–40 terms'),
    placement: z.array(PlacementQuestion),
  })
  .superRefine((t, ctx) => {
    const moduleIds = new Set<string>()
    t.modules.forEach((m, mi) => {
      if (m.id !== `m${mi + 1}`) ctx.addIssue({ code: 'custom', path: ['modules', mi, 'id'], message: `module id should be m${mi + 1}` })
      moduleIds.add(m.id)
      m.lessons.forEach((l, li) => {
        if (l.id !== `${m.id}-l${li + 1}`)
          ctx.addIssue({ code: 'custom', path: ['modules', mi, 'lessons', li, 'id'], message: `lesson id should be ${m.id}-l${li + 1}` })
        if ((t.tier === 'A' || m.id === 'm1') && !l.authored)
          ctx.addIssue({
            code: 'custom',
            path: ['modules', mi, 'lessons', li, 'authored'],
            message: `tier ${t.tier}: this lesson must be authored`,
          })
      })
    })

    const min = MIN_PLACEMENT[t.tier]
    if (t.placement.length < min)
      ctx.addIssue({ code: 'custom', path: ['placement'], message: `placement needs ≥${min} questions for tier ${t.tier}` })
    const covered = new Set<string>()
    const ids = new Set<string>()
    t.placement.forEach((q, i) => {
      if (!moduleIds.has(q.module)) ctx.addIssue({ code: 'custom', path: ['placement', i, 'module'], message: `unknown module ${q.module}` })
      if (ids.has(q.id)) ctx.addIssue({ code: 'custom', path: ['placement', i, 'id'], message: `duplicate placement id ${q.id}` })
      covered.add(q.module)
      ids.add(q.id)
    })
    for (const id of moduleIds)
      if (!covered.has(id)) ctx.addIssue({ code: 'custom', path: ['placement'], message: `placement doesn't cover ${id}` })

    const terms = new Set<string>()
    t.glossary.forEach((g, i) => {
      const key = termAnchor(g.term) || g.term
      if (terms.has(key)) ctx.addIssue({ code: 'custom', path: ['glossary', i, 'term'], message: `duplicate glossary term "${g.term}"` })
      terms.add(key)
    })
  })

// ---------------------------------------------------------------- catalog.yaml

export const CatalogEntry = z.strictObject({
  slug: Slug,
  title: NonEmpty,
  category: Slug,
  tier: Tier,
})

export const Catalog = z
  .strictObject({
    categories: z.record(Slug, NonEmpty),
    topics: z.array(CatalogEntry),
  })
  .superRefine((c, ctx) => {
    const seen = new Set<string>()
    c.topics.forEach((t, i) => {
      if (seen.has(t.slug)) ctx.addIssue({ code: 'custom', path: ['topics', i, 'slug'], message: `duplicate slug ${t.slug}` })
      seen.add(t.slug)
      if (!(t.category in c.categories))
        ctx.addIssue({ code: 'custom', path: ['topics', i, 'category'], message: `unknown category ${t.category}` })
    })
  })

// ---------------------------------------------------------------- tracks.yaml

export const Track = z.strictObject({
  slug: Slug,
  title: NonEmpty,
  emoji: Emoji.optional(),
  description: NonEmpty,
  /** Ordered steps; catalog topic slugs. */
  topics: z.array(Slug).min(1, 'track needs at least 1 topic'),
})

export const Tracks = z.array(Track).superRefine((tracks, ctx) => {
  const seen = new Set<string>()
  tracks.forEach((t, i) => {
    if (seen.has(t.slug)) ctx.addIssue({ code: 'custom', path: [i, 'slug'], message: `duplicate track slug ${t.slug}` })
    seen.add(t.slug)
    if (new Set(t.topics).size !== t.topics.length)
      ctx.addIssue({ code: 'custom', path: [i, 'topics'], message: 'track lists a topic twice' })
  })
})

// ---------------------------------------------------------------- inferred types

export type Tier = z.infer<typeof Tier>
export type Level = z.infer<typeof Level>
export type McqBlock = z.infer<typeof McqBlock>
export type MultiBlock = z.infer<typeof MultiBlock>
export type FillBlock = z.infer<typeof FillBlock>
export type QuestionBlock = z.infer<typeof QuestionBlock>
export type TextBlock = z.infer<typeof TextBlock>
export type CalloutBlock = z.infer<typeof CalloutBlock>
export type ExampleBlock = z.infer<typeof ExampleBlock>
export type OrderBlock = z.infer<typeof OrderBlock>
export type MatchBlock = z.infer<typeof MatchBlock>
export type Flashcard = z.infer<typeof Flashcard>
export type FlashcardsBlock = z.infer<typeof FlashcardsBlock>
export type SliderVar = z.infer<typeof SliderVar>
export type SliderBlock = z.infer<typeof SliderBlock>
export type DiagramBlock = z.infer<typeof DiagramBlock>
export type CodeBlock = z.infer<typeof CodeBlock>
export type RecapBlock = z.infer<typeof RecapBlock>
export type Block = z.infer<typeof Block>
export type BlockType = Block['type']
export type Lesson = z.infer<typeof Lesson>
export type LessonRef = z.infer<typeof LessonRef>
export type Module = z.infer<typeof Module>
export type GlossaryEntry = z.infer<typeof GlossaryEntry>
export type PlacementQuestion = z.infer<typeof PlacementQuestion>
export type Topic = z.infer<typeof Topic>
export type CatalogEntry = z.infer<typeof CatalogEntry>
export type CatalogFile = z.infer<typeof Catalog>
export type Track = z.infer<typeof Track>

/** Formats a ZodError as `where/path: message` lines. */
export function formatIssues(where: string, error: z.ZodError): string[] {
  return error.issues.map((i) => `${where}${i.path.length ? '/' + i.path.join('.') : ''}: ${i.message}`)
}
