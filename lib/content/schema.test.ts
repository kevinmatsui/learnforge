import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { parse as parseYaml } from 'yaml'
import { describe, expect, it } from 'vitest'

import {
  BLOCK_TYPES,
  Block,
  Catalog,
  Emoji,
  Lesson,
  PlacementQuestion,
  QuestionBlock,
  Topic,
  Tracks,
  checkSliderExpr,
  termAnchor,
} from './schema'

const CONTENT = join(process.cwd(), 'content')
const GOLDEN = join(CONTENT, 'topics', 'intro-statistics')
const readJson = (p: string) => JSON.parse(readFileSync(p, 'utf8')) as Record<string, unknown>
const clone = <T>(x: T): T => structuredClone(x)

/** Every issue message of a failed parse, joined, so table rows can assert on a fragment. */
function failure(schema: { safeParse: (d: unknown) => { success: boolean; error?: { issues: { message: string }[] } } }, data: unknown) {
  const r = schema.safeParse(data)
  expect(r.success, 'expected the fixture to be rejected').toBe(false)
  return r.error!.issues.map((i) => i.message).join(' | ')
}

/** One valid example of each of the 13 block types. */
const VALID: Record<(typeof BLOCK_TYPES)[number], Record<string, unknown>> = {
  text: { type: 'text', md: 'The **mean** is the sum divided by the count.' },
  callout: { type: 'callout', variant: 'tip', md: 'Sort first.' },
  example: { type: 'example', problem: 'Mean of 2, 4?', steps: ['2 + 4 = 6', '6 / 2 = 3'], answer: '3' },
  mcq: { type: 'mcq', prompt: 'Pick one', options: ['a', 'b'], answer: 1, explain: 'b', feedback: ['no', 'yes'], hint: 'Not a.' },
  multi: { type: 'multi', prompt: 'Pick some', options: ['a', 'b', 'c'], answers: [0, 2], explain: 'a and c' },
  fill: { type: 'fill', prompt: '1 + 1 = ___ and 2 + 2 = ___', blanks: [['2', 'two'], ['4']], explain: 'Add.' },
  order: { type: 'order', prompt: 'Order', items: ['one', 'two', 'three'], explain: 'Counting.' },
  match: { type: 'match', prompt: 'Match', pairs: [['a', '1'], ['b', '2'], ['c', '3']], explain: 'In order.' },
  flashcards: { type: 'flashcards', cards: [{ front: 'a', back: '1' }, { front: 'b', back: '2' }, { front: 'c', back: '3' }] },
  slider: {
    type: 'slider',
    prompt: 'Drag',
    var: { name: 'n', min: 1, max: 100, step: 1, initial: 10 },
    expr: 'round(sqrt(n) * 2 ^ 2, 1) + max(n, 3)',
    outputLabel: 'Result',
    unit: 'pts',
  },
  diagram: { type: 'diagram', mermaid: 'graph LR; A-->B', caption: 'A to B' },
  code: { type: 'code', language: 'js', starter: 'console.log(1)', expectedOutput: '1', prompt: 'Run it' },
  recap: { type: 'recap', points: ['one', 'two', 'three'] },
}

describe('golden topic', () => {
  it('topic.json parses', () => {
    const r = Topic.safeParse(readJson(join(GOLDEN, 'topic.json')))
    expect(r.error?.issues ?? []).toEqual([])
    expect(r.data?.slug).toBe('intro-statistics')
  })

  it('every lesson file parses', () => {
    const files = readdirSync(join(GOLDEN, 'lessons'))
    expect(files.length).toBeGreaterThan(0)
    for (const f of files) {
      const r = Lesson.safeParse(readJson(join(GOLDEN, 'lessons', f)))
      expect(r.error?.issues ?? [], f).toEqual([])
    }
  })

  it('every other topic folder on disk parses too', () => {
    for (const slug of readdirSync(join(CONTENT, 'topics'))) {
      const dir = join(CONTENT, 'topics', slug)
      expect(Topic.safeParse(readJson(join(dir, 'topic.json'))).error?.issues ?? [], slug).toEqual([])
      for (const f of readdirSync(join(dir, 'lessons')))
        expect(Lesson.safeParse(readJson(join(dir, 'lessons', f))).error?.issues ?? [], `${slug}/${f}`).toEqual([])
    }
  })

  it('catalog.yaml and tracks.yaml parse', () => {
    expect(Catalog.safeParse(parseYaml(readFileSync(join(CONTENT, 'catalog.yaml'), 'utf8'))).error?.issues ?? []).toEqual([])
    expect(Tracks.safeParse(parseYaml(readFileSync(join(CONTENT, 'tracks.yaml'), 'utf8'))).error?.issues ?? []).toEqual([])
  })
})

describe('block schemas', () => {
  it.each(BLOCK_TYPES)('accepts a valid %s block', (type) => {
    const r = Block.safeParse(VALID[type])
    expect(r.error?.issues ?? []).toEqual([])
    expect(r.data?.type).toBe(type)
  })

  it('covers exactly the 13 documented block types', () => {
    expect(BLOCK_TYPES).toHaveLength(13)
    expect(Object.keys(VALID).sort()).toEqual([...BLOCK_TYPES].sort())
  })

  it('only mcq, multi and fill are questions (check / quiz / placement)', () => {
    for (const type of BLOCK_TYPES) {
      expect(QuestionBlock.safeParse(VALID[type]).success, type).toBe(['mcq', 'multi', 'fill'].includes(type))
    }
  })

  const block = (type: keyof typeof VALID, patch: Record<string, unknown>) => ({ ...clone(VALID[type]), ...patch })
  const words = (n: number) => Array.from({ length: n }, () => 'word').join(' ')

  // [name, fixture, expected message fragment]
  const BROKEN: [string, unknown, string][] = [
    ['unknown block type', { type: 'video', url: 'x' }, ''],
    ['missing type', { md: 'hi' }, ''],
    ['text: empty md', block('text', { md: '   ' }), 'non-empty'],
    ['text: over 150 words', block('text', { md: words(151) }), '150 words'],
    ['text: unknown field', block('text', { hint: 'nope' }), ''],
    ['callout: bad variant', block('callout', { variant: 'danger' }), ''],
    ['example: one step', block('example', { steps: ['only'] }), 'at least 2'],
    ['example: missing answer', block('example', { answer: undefined }), ''],
    ['mcq: one option', block('mcq', { options: ['a'], answer: 0, feedback: undefined }), 'at least 2'],
    ['mcq: six options', block('mcq', { options: ['a', 'b', 'c', 'd', 'e', 'f'], feedback: undefined }), 'at most 5'],
    ['mcq: answer out of range', block('mcq', { answer: 2 }), 'out of range'],
    ['mcq: negative answer', block('mcq', { answer: -1 }), ''],
    ['mcq: fractional answer', block('mcq', { answer: 0.5 }), ''],
    ['mcq: feedback length mismatch', block('mcq', { feedback: ['only one'] }), 'one entry per option'],
    ['mcq: missing explain', block('mcq', { explain: undefined }), ''],
    ['mcq: empty hint', block('mcq', { hint: '' }), 'non-empty'],
    ['multi: two options', block('multi', { options: ['a', 'b'], answers: [0] }), 'at least 3'],
    ['multi: no answers', block('multi', { answers: [] }), 'at least 1'],
    ['multi: answer out of range', block('multi', { answers: [0, 3] }), 'out of range'],
    ['multi: repeated answer', block('multi', { answers: [0, 0] }), 'must not repeat'],
    ['fill: fewer blanks than ___', block('fill', { blanks: [['2']] }), '2 "___" in prompt but 1'],
    ['fill: no ___ in prompt', block('fill', { prompt: 'no blanks', blanks: [['x']] }), '0 "___"'],
    ['fill: blank with no accepted answer', block('fill', { blanks: [['2'], []] }), 'at least 1'],
    ['order: two items', block('order', { items: ['a', 'b'] }), 'at least 3'],
    ['order: eight items', block('order', { items: 'abcdefgh'.split('') }), 'at most 7'],
    ['match: two pairs', block('match', { pairs: [['a', '1'], ['b', '2']] }), '3–6'],
    ['match: pair of three', block('match', { pairs: [['a', '1', 'x'], ['b', '2'], ['c', '3']] }), ''],
    ['flashcards: two cards', block('flashcards', { cards: [{ front: 'a', back: '1' }, { front: 'b', back: '2' }] }), '3–10'],
    ['flashcards: card without back', block('flashcards', { cards: [{ front: 'a' }, { front: 'b', back: '2' }, { front: 'c', back: '3' }] }), ''],
    ['slider: min >= max', block('slider', { var: { name: 'n', min: 5, max: 5, step: 1, initial: 5 } }), 'greater than min'],
    ['slider: zero step', block('slider', { var: { name: 'n', min: 0, max: 5, step: 0, initial: 1 } }), ''],
    ['slider: initial outside range', block('slider', { var: { name: 'n', min: 0, max: 5, step: 1, initial: 9 } }), 'within'],
    ['slider: unknown identifier', block('slider', { expr: 'n * pi' }), 'unknown identifier "pi"'],
    ['slider: injection attempt', block('slider', { expr: 'constructor.constructor("alert(1)")()' }), 'disallowed characters'],
    ['slider: property access via brackets', block('slider', { expr: 'n["x"]' }), 'disallowed characters'],
    ['slider: missing outputLabel', block('slider', { outputLabel: undefined }), ''],
    ['diagram: missing caption', block('diagram', { caption: undefined }), ''],
    ['code: language python', block('code', { language: 'python' }), ''],
    ['code: missing expectedOutput', block('code', { expectedOutput: undefined }), ''],
    ['recap: two points', block('recap', { points: ['a', 'b'] }), 'at least 3'],
    ['recap: six points', block('recap', { points: 'abcdef'.split('') }), 'at most 5'],
  ]

  it.each(BROKEN)('rejects %s', (_name, fixture, fragment) => {
    expect(failure(Block, fixture)).toContain(fragment)
  })
})

describe('lesson, topic, catalog and track rules', () => {
  const goldenLesson = readJson(join(GOLDEN, 'lessons', 'm1-l1.json'))
  const goldenTopic = readJson(join(GOLDEN, 'topic.json'))
  const lesson = (fn: (l: Record<string, any>) => void) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    const l = clone(goldenLesson)
    fn(l)
    return l
  }
  const topic = (fn: (t: Record<string, any>) => void) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    const t = clone(goldenTopic)
    fn(t)
    return t
  }

  const BROKEN_LESSONS: [string, unknown, string][] = [
    ['last block is not recap', lesson((l) => l.blocks.push(VALID.text)), 'last block must be recap'],
    ['fewer than 4 blocks', lesson((l) => (l.blocks = [VALID.mcq, VALID.multi, VALID.recap])), '≥4 blocks'],
    ['fewer than 2 practice blocks', lesson((l) => (l.blocks = [VALID.text, VALID.callout, VALID.mcq, VALID.recap])), '≥2 practice'],
    ['check with 1 question', lesson((l) => (l.check = l.check.slice(0, 1))), 'check needs 2–4'],
    ['check with 5 questions', lesson((l) => (l.check = [...l.check, ...l.check].slice(0, 5))), 'check needs 2–4'],
    ['non-question in check', lesson((l) => l.check.push(VALID.order)), ''],
    ['bad id', lesson((l) => (l.id = 'lesson-1')), 'm1-l1'],
    ['unknown top-level field', lesson((l) => (l.extra = true)), ''],
  ]
  it.each(BROKEN_LESSONS)('lesson: rejects %s', (_n, fixture, fragment) => {
    expect(failure(Lesson, fixture)).toContain(fragment)
  })

  const BROKEN_TOPICS: [string, unknown, string][] = [
    ['tagline over 90 chars', topic((t) => (t.tagline = 'x'.repeat(91))), '≤90'],
    ['non-kebab slug', topic((t) => (t.slug = 'Intro_Stats')), 'kebab-case'],
    ['two emoji', topic((t) => (t.emoji = '📊📈')), 'single emoji'],
    ['emoji that is a word', topic((t) => (t.emoji = 'ab')), 'single emoji'],
    ['unknown tier', topic((t) => (t.tier = 'D')), ''],
    ['unknown level', topic((t) => (t.levels = ['expert'])), ''],
    ['2 outcomes', topic((t) => (t.outcomes = t.outcomes.slice(0, 2))), 'at least 3'],
    ['3 modules', topic((t) => (t.modules = t.modules.slice(0, 3))), '4–8'],
    ['module ids out of order', topic((t) => ([t.modules[0].id, t.modules[1].id] = ['m2', 'm1'])), 'should be m1'],
    ['lesson id not matching module', topic((t) => (t.modules[1].lessons[0].id = 'm1-l9')), 'should be m2-l1'],
    ['module with 1 lesson', topic((t) => (t.modules[1].lessons = t.modules[1].lessons.slice(0, 1))), '≥2 lessons'],
    ['lesson of 2 minutes', topic((t) => (t.modules[0].lessons[0].minutes = 2)), '3–8'],
    ['lesson with 4 objectives', topic((t) => (t.modules[0].lessons[0].objectives = ['a', 'b', 'c', 'd'])), 'at most 3'],
    ['lesson missing authored', topic((t) => delete t.modules[0].lessons[0].authored), ''],
    ['module 1 not authored', topic((t) => (t.modules[0].lessons[0].authored = false)), 'must be authored'],
    ['tier A with outline-only lesson', topic((t) => (t.tier = 'A')), 'must be authored'],
    ['quiz with 2 questions', topic((t) => (t.modules[0].quiz = t.modules[0].quiz.slice(0, 2))), '3–6'],
    ['4 glossary terms', topic((t) => (t.glossary = t.glossary.slice(0, 4))), '5–40'],
    ['duplicate glossary term', topic((t) => t.glossary.push({ ...t.glossary[0], term: t.glossary[0].term.toUpperCase() })), 'duplicate glossary'],
    ['too few placement questions', topic((t) => (t.placement = t.placement.slice(0, 7))), 'placement needs ≥8'],
    ['placement for unknown module', topic((t) => (t.placement[0].module = 'm9')), 'unknown module m9'],
    ['placement missing a module', topic((t) => (t.placement = t.placement.filter((q: { module: string }) => q.module !== 'm6'))), "doesn't cover m6"],
    ['placement difficulty 4', topic((t) => (t.placement[0].difficulty = 4)), ''],
    ['duplicate placement id', topic((t) => (t.placement[1].id = t.placement[0].id)), 'duplicate placement id'],
    ['placement question of type order', topic((t) => (t.placement[0] = { ...VALID.order, id: 'px', module: 'm1', difficulty: 1 })), ''],
  ]
  it.each(BROKEN_TOPICS)('topic: rejects %s', (_n, fixture, fragment) => {
    expect(failure(Topic, fixture)).toContain(fragment)
  })

  it('placement questions keep their question fields', () => {
    const r = PlacementQuestion.safeParse({ ...VALID.fill, id: 'p1', module: 'm1', difficulty: 2 })
    expect(r.success).toBe(true)
  })

  const catalog = { categories: { 'math-data': 'Math & Data' }, topics: [{ slug: 'a', title: 'A', category: 'math-data', tier: 'A' }] }
  it.each<[string, unknown, string]>([
    ['duplicate slug', { ...catalog, topics: [...catalog.topics, ...catalog.topics] }, 'duplicate slug'],
    ['unknown category', { ...catalog, topics: [{ ...catalog.topics[0], category: 'cooking' }] }, 'unknown category'],
    ['bad tier', { ...catalog, topics: [{ ...catalog.topics[0], tier: 'S' }] }, ''],
  ])('catalog: rejects %s', (_n, fixture, fragment) => {
    expect(Catalog.safeParse(catalog).success).toBe(true)
    expect(failure(Catalog, fixture)).toContain(fragment)
  })

  const track = { slug: 't', title: 'T', emoji: '🇪🇸', description: 'D', topics: ['a', 'b'] }
  it.each<[string, unknown, string]>([
    ['empty topics', [{ ...track, topics: [] }], 'at least 1'],
    ['duplicate track slug', [track, track], 'duplicate track slug'],
    ['repeated topic', [{ ...track, topics: ['a', 'a'] }], 'twice'],
    ['missing description', [{ ...track, description: undefined }], ''],
  ])('tracks: rejects %s', (_n, fixture, fragment) => {
    expect(Tracks.safeParse([track]).success).toBe(true)
    expect(failure(Tracks, fixture)).toContain(fragment)
  })
})

describe('helpers', () => {
  it('accepts single emoji including flags and variation selectors', () => {
    for (const e of ['📊', '🛡️', '🇪🇸', '👩‍💻']) expect(Emoji.safeParse(e).success, e).toBe(true)
    for (const e of ['', 'A', '📊📊', ':)']) expect(Emoji.safeParse(e).success, e).toBe(false)
  })

  it('checks slider expressions against the whitelist', () => {
    expect(checkSliderExpr('min(x, 10) / 2.5 - abs(x)', 'x')).toBeUndefined()
    expect(checkSliderExpr('x; alert(1)', 'x')).toMatch(/disallowed/)
    expect(checkSliderExpr('Math.PI * x', 'x')).toMatch(/unknown identifier "Math"/)
    expect(checkSliderExpr('', 'x')).toMatch(/non-empty/)
  })

  it('makes stable glossary anchors', () => {
    expect(termAnchor('Standard deviation')).toBe('standard-deviation')
    expect(termAnchor('  Résumé / CV ')).toBe('resume-cv')
  })
})
