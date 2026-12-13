import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'

import {
  ContentError,
  createContentLoader,
  getCatalog,
  getCategories,
  getCategoryName,
  getLesson,
  getLessonLocation,
  getTopic,
  getTopicSummary,
  getTracks,
  isDone,
  listDoneSlugs,
  listDoneTopics,
  searchIndex,
} from './load'

// "Not done" assertions run against a fixture root holding only the golden topic, so they don't break as
// catalog topics land on main. algebra-foundations is in the catalog but has no folder in the fixture.
const NOT_DONE = 'algebra-foundations'
const fixtureRoot = mkdtempSync(join(tmpdir(), 'lf-notdone-'))
afterAll(() => rmSync(fixtureRoot, { recursive: true, force: true }))
cpSync(join(process.cwd(), 'content', 'catalog.yaml'), join(fixtureRoot, 'catalog.yaml'))
cpSync(join(process.cwd(), 'content', 'topics', 'intro-statistics'), join(fixtureRoot, 'topics', 'intro-statistics'), {
  recursive: true,
})
const fixture = createContentLoader(fixtureRoot)

describe('catalog and categories', () => {
  it('reads the catalog with categories and topics', () => {
    const catalog = getCatalog()
    expect(catalog.categories.length).toBeGreaterThanOrEqual(14)
    expect(catalog.topics.find((t) => t.slug === 'intro-statistics')).toMatchObject({ category: 'math-data' })
    expect(getCategoryName('math-data')).toBe('Math & Data')
    expect(getCategoryName('unknown-cat')).toBe('unknown-cat')
  })

  it('counts topics and done topics per category', () => {
    const cats = getCategories()
    expect(cats.map((c) => c.id)).toEqual(getCatalog().categories.map((c) => c.id))
    const math = cats.find((c) => c.id === 'math-data')!
    expect(math.topicCount).toBe(getCatalog().topics.filter((t) => t.category === 'math-data').length)
    expect(math.doneCount).toBeGreaterThanOrEqual(1)
    expect(cats.reduce((n, c) => n + c.topicCount, 0)).toBe(getCatalog().topics.length)
    expect(cats.reduce((n, c) => n + c.doneCount, 0)).toBe(listDoneSlugs().length)
  })

  it('caches: repeated calls return the same object', () => {
    expect(getCatalog()).toBe(getCatalog())
    expect(getTopic('intro-statistics')).toBe(getTopic('intro-statistics'))
    expect(getLesson('intro-statistics', 'm1-l1')).toBe(getLesson('intro-statistics', 'm1-l1'))
    expect(searchIndex()).toBe(searchIndex())
  })
})

describe('topics', () => {
  it('treats a topic as done when its topic.json exists', () => {
    expect(isDone('intro-statistics')).toBe(true)
    expect(isDone('definitely-not-a-topic')).toBe(false)
    expect(isDone('../content')).toBe(false)
    expect(listDoneSlugs()).toContain('intro-statistics')
  })

  it('returns the full validated golden topic', () => {
    const t = getTopic('intro-statistics')!
    expect(t.title).toBe('Intro to Statistics')
    expect(t.modules.length).toBeGreaterThanOrEqual(4)
    expect(t.glossary.length).toBeGreaterThanOrEqual(5)
    expect(t.placement.length).toBeGreaterThanOrEqual(8)
  })

  it('returns undefined for not-done, unknown and unsafe slugs', () => {
    expect(getCatalog().topics.some((t) => t.slug === NOT_DONE)).toBe(true)
    expect(fixture.getTopic(NOT_DONE)).toBeUndefined()
    expect(getTopic('nope')).toBeUndefined()
    expect(getTopic('../catalog')).toBeUndefined()
    expect(getTopicSummary('../catalog')).toBeUndefined()
  })

  it('summarizes the golden topic', () => {
    const t = getTopicSummary('intro-statistics')!
    expect(t.title).toBe('Intro to Statistics')
    expect(t.modules[0]?.lessonCount).toBeGreaterThan(0)
    expect(t.lessonCount).toBe(t.modules.reduce((n, m) => n + m.lessonCount, 0))
    expect(t.authoredLessonCount).toBeGreaterThan(0)
    expect(t.authoredLessonCount).toBeLessThan(t.lessonCount) // tier B: later modules are outline-only
  })

  it('summarizes every done topic folder on disk', () => {
    expect(listDoneTopics().map((t) => t.slug)).toEqual(listDoneSlugs())
  })
})

describe('lessons', () => {
  it('loads an authored golden lesson', () => {
    const l = getLesson('intro-statistics', 'm1-l1')!
    expect(l.id).toBe('m1-l1')
    expect(l.blocks.at(-1)?.type).toBe('recap')
    expect(l.check.length).toBeGreaterThanOrEqual(2)
  })

  it('returns undefined for outline-only, unknown and unsafe lesson ids', () => {
    expect(getLesson('intro-statistics', 'm2-l1')).toBeUndefined()
    expect(getLesson('intro-statistics', 'm9-l9')).toBeUndefined()
    expect(getLesson('intro-statistics', '../topic')).toBeUndefined()
    expect(fixture.getLesson(NOT_DONE, 'm1-l1')).toBeUndefined()
  })

  it('locates outline-only lessons with prev/next across modules', () => {
    const t = getTopic('intro-statistics')!
    const lastOfM1 = t.modules[0]!.lessons.at(-1)!
    const loc = getLessonLocation('intro-statistics', lastOfM1.id)!
    expect(loc.module.id).toBe('m1')
    expect(loc.next?.id).toBe('m2-l1')
    const outline = getLessonLocation('intro-statistics', 'm2-l1')!
    expect(outline.ref.authored).toBe(false)
    expect(outline.ref.objectives.length).toBeGreaterThan(0)
    expect(outline.prev?.id).toBe(lastOfM1.id)
    expect(getLessonLocation('intro-statistics', 'm1-l1')!.prev).toBeUndefined()
  })

  it('loads every authored lesson of every done topic', () => {
    for (const slug of listDoneSlugs()) {
      for (const m of getTopic(slug)!.modules)
        for (const l of m.lessons) expect(getLesson(slug, l.id) !== undefined, `${slug}/${l.id}`).toBe(l.authored)
    }
  })
})

describe('tracks', () => {
  it('reads tracks.yaml', () => {
    const tracks = getTracks()
    expect(tracks.length).toBeGreaterThan(0)
    expect(tracks.find((t) => t.slug === 'data-analyst')?.topics).toContain('intro-statistics')
  })
})

describe('searchIndex', () => {
  const index = searchIndex()

  it('has unique ids', () => {
    expect(new Set(index.map((e) => e.id)).size).toBe(index.length)
  })

  it('includes every catalog topic, flagged done or not', () => {
    const topics = index.filter((e) => e.kind === 'topic')
    expect(topics).toHaveLength(getCatalog().topics.length)
    expect(topics.find((e) => e.topic === 'intro-statistics')).toMatchObject({ done: true, href: '/learn/intro-statistics' })
    const fixtureTopics = fixture.searchIndex().filter((e) => e.kind === 'topic')
    expect(fixtureTopics).toHaveLength(getCatalog().topics.length)
    expect(fixtureTopics.find((e) => e.topic === NOT_DONE)).toMatchObject({ done: false, subtitle: 'Math & Data' })
  })

  it('includes lessons with objectives as keywords, and marks outline-only ones', () => {
    const lesson = index.find((e) => e.id === 'lesson:intro-statistics/m1-l1')!
    expect(lesson.href).toBe('/learn/intro-statistics/m1-l1')
    expect(lesson.keywords.length).toBeGreaterThan(0)
    expect(lesson.done).toBe(true)
    expect(index.find((e) => e.id === 'lesson:intro-statistics/m2-l1')?.done).toBe(false)
  })

  it('includes glossary terms and tracks', () => {
    const terms = index.filter((e) => e.kind === 'glossary' && e.topic === 'intro-statistics')
    expect(terms).toHaveLength(getTopic('intro-statistics')!.glossary.length)
    expect(terms[0]?.href).toMatch(/^\/learn\/intro-statistics\/glossary#[a-z0-9-]+$/)
    const track = index.find((e) => e.id === 'track:data-analyst')!
    expect(track.href).toBe('/tracks/data-analyst')
    expect(track.keywords).toContain('Intro to Statistics')
  })
})

describe('invalid content fails loudly', () => {
  const root = mkdtempSync(join(tmpdir(), 'lf-load-'))
  afterAll(() => rmSync(root, { recursive: true, force: true }))
  const CONTENT = join(process.cwd(), 'content')
  cpSync(join(CONTENT, 'catalog.yaml'), join(root, 'catalog.yaml'))
  cpSync(join(CONTENT, 'topics', 'intro-statistics'), join(root, 'topics', 'intro-statistics'), { recursive: true })
  const lessonFile = join(root, 'topics', 'intro-statistics', 'lessons', 'm1-l1.json')
  const lesson = JSON.parse(readFileSync(lessonFile, 'utf8'))
  lesson.blocks.pop()
  writeFileSync(lessonFile, JSON.stringify(lesson))

  it('throws a ContentError naming the file and the rule', () => {
    const loader = createContentLoader(root)
    expect(loader.getTopic('intro-statistics')?.slug).toBe('intro-statistics')
    expect(() => loader.getLesson('intro-statistics', 'm1-l1')).toThrow(ContentError)
    expect(() => loader.getLesson('intro-statistics', 'm1-l1')).toThrow(/lessons\/m1-l1\.json.*last block must be recap/s)
  })

  it('treats a missing tracks.yaml as no tracks', () => {
    expect(createContentLoader(root).getTracks()).toEqual([])
  })
})
