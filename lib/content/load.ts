/**
 * Build-time content access. Reads content/ from disk with node:fs and validates every file with the Zod schemas in
 * lib/content/schema.ts; pages that use it are statically generated. Results are cached per process.
 *
 * Invalid content throws a ContentError (failing the build loudly) rather than rendering a half-broken page.
 * Unknown or unsafe slugs/ids return undefined.
 *
 * Server-only: never import this from a client component (import types from lib/content/schema.ts instead).
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { parse as parseYaml } from 'yaml'
import type { z } from 'zod'

import {
  Catalog as CatalogSchema,
  Lesson as LessonSchema,
  LESSON_ID_RE,
  SLUG_RE,
  Topic as TopicSchema,
  Tracks as TracksSchema,
  formatIssues,
  termAnchor,
  type CatalogEntry,
  type Lesson,
  type LessonRef,
  type Level,
  type Module,
  type Tier,
  type Topic,
  type Track,
} from './schema'

export type { CatalogEntry, Lesson, LessonRef, Module, Tier, Topic, Track }
export { termAnchor }

export const CONTENT_DIR = join(process.cwd(), 'content')

export class ContentError extends Error {
  constructor(
    message: string,
    readonly issues: string[] = [],
  ) {
    super(issues.length ? `${message}\n${issues.map((i) => '  - ' + i).join('\n')}` : message)
    this.name = 'ContentError'
  }
}

export interface Category {
  id: string
  name: string
}

export interface CategoryWithCounts extends Category {
  /** Topics in the catalog for this category. */
  topicCount: number
  /** Of those, how many have a topic folder (are done). */
  doneCount: number
}

export interface Catalog {
  categories: Category[]
  topics: CatalogEntry[]
}

/** The fields of topic.json that cards and lists need. */
export interface TopicSummary {
  slug: string
  title: string
  category: string
  emoji?: string
  tier: Tier
  tagline: string
  description: string
  estHours: number
  levels: Level[]
  outcomes: string[]
  lessonCount: number
  authoredLessonCount: number
  modules: { id: string; title: string; summary: string; lessonCount: number }[]
}

export interface LessonLocation {
  module: Module
  ref: LessonRef
  /** Previous / next lesson in course order (across modules). */
  prev?: LessonRef
  next?: LessonRef
}

export type SearchKind = 'topic' | 'lesson' | 'glossary' | 'track'

export interface SearchEntry {
  kind: SearchKind
  /** Unique across the index, e.g. `lesson:intro-statistics/m1-l2`. */
  id: string
  title: string
  /** Short secondary line (tagline, definition, "Topic · Module"). */
  subtitle: string
  /** Extra searchable text (objectives, category, track topic titles). */
  keywords: string[]
  href: string
  /** Topic slug for topic/lesson/glossary entries. */
  topic?: string
  category?: string
  emoji?: string
  /** For topics: folder exists. For lessons: authored (not outline-only). */
  done?: boolean
}

function parseWith<S extends z.ZodType>(schema: S, data: unknown, where: string): z.infer<S> {
  const r = schema.safeParse(data)
  if (!r.success) throw new ContentError(`Invalid content in ${where}`, formatIssues(where, r.error))
  return r.data
}

function readJson(file: string, where: string): unknown {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch (e) {
    throw new ContentError(`${where}: invalid JSON: ${(e as Error).message}`)
  }
}

function readYaml(file: string, where: string): unknown {
  try {
    return parseYaml(readFileSync(file, 'utf8'))
  } catch (e) {
    throw new ContentError(`${where}: invalid YAML: ${(e as Error).message}`)
  }
}

/** Creates a cached loader over a content directory. The app uses the default instance below; tests use fixtures. */
export function createContentLoader(root: string = CONTENT_DIR) {
  let catalogCache: Catalog | undefined
  let tracksCache: Track[] | undefined
  let searchCache: SearchEntry[] | undefined
  const topicCache = new Map<string, Topic | undefined>()
  const lessonCache = new Map<string, Lesson | undefined>()

  const topicDir = (slug: string) => join(root, 'topics', slug)

  function getCatalog(): Catalog {
    if (catalogCache) return catalogCache
    const raw = parseWith(CatalogSchema, readYaml(join(root, 'catalog.yaml'), 'catalog.yaml'), 'catalog.yaml')
    catalogCache = {
      categories: Object.entries(raw.categories).map(([id, name]) => ({ id, name })),
      topics: raw.topics,
    }
    return catalogCache
  }

  function getCatalogEntry(slug: string): CatalogEntry | undefined {
    return getCatalog().topics.find((t) => t.slug === slug)
  }

  function getCategoryName(id: string): string {
    return getCatalog().categories.find((c) => c.id === id)?.name ?? id
  }

  /** A topic is done when content/topics/<slug>/topic.json exists. */
  function isDone(slug: string): boolean {
    return SLUG_RE.test(slug) && existsSync(join(topicDir(slug), 'topic.json'))
  }

  /** Slugs of every topic folder with a topic.json, in catalog order (unknown folders last, alphabetically). */
  function listDoneSlugs(): string[] {
    const dir = join(root, 'topics')
    if (!existsSync(dir)) return []
    const folders = readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && isDone(d.name))
      .map((d) => d.name)
    const order = new Map(getCatalog().topics.map((t, i) => [t.slug, i]))
    return folders.sort((a, b) => (order.get(a) ?? Infinity) - (order.get(b) ?? Infinity) || a.localeCompare(b))
  }

  function getCategories(): CategoryWithCounts[] {
    const { categories, topics } = getCatalog()
    return categories.map((c) => {
      const inCat = topics.filter((t) => t.category === c.id)
      return { ...c, topicCount: inCat.length, doneCount: inCat.filter((t) => isDone(t.slug)).length }
    })
  }

  /** Full, validated topic.json. Undefined when the topic isn't done or the slug is unsafe. */
  function getTopic(slug: string): Topic | undefined {
    if (topicCache.has(slug)) return topicCache.get(slug)
    let topic: Topic | undefined
    if (isDone(slug)) {
      const where = `topics/${slug}/topic.json`
      topic = parseWith(TopicSchema, readJson(join(topicDir(slug), 'topic.json'), where), where)
      if (topic.slug !== slug) throw new ContentError(`${where}: slug "${topic.slug}" does not match folder "${slug}"`)
    }
    topicCache.set(slug, topic)
    return topic
  }

  /** Where a lesson sits in its topic's outline (works for outline-only lessons too). */
  function getLessonLocation(slug: string, id: string): LessonLocation | undefined {
    const topic = getTopic(slug)
    if (!topic || !LESSON_ID_RE.test(id)) return undefined
    const flat = topic.modules.flatMap((module) => module.lessons.map((ref) => ({ module, ref })))
    const i = flat.findIndex((x) => x.ref.id === id)
    const hit = flat[i]
    if (!hit) return undefined
    return { ...hit, prev: flat[i - 1]?.ref, next: flat[i + 1]?.ref }
  }

  /** Validated lesson file. Undefined for unknown ids and for outline-only (authored: false) lessons. */
  function getLesson(slug: string, id: string): Lesson | undefined {
    const key = `${slug}/${id}`
    if (lessonCache.has(key)) return lessonCache.get(key)
    let lesson: Lesson | undefined
    const loc = getLessonLocation(slug, id)
    if (loc?.ref.authored) {
      const where = `topics/${slug}/lessons/${id}.json`
      const file = join(topicDir(slug), 'lessons', `${id}.json`)
      if (!existsSync(file)) throw new ContentError(`${where}: marked authored but the file is missing`)
      lesson = parseWith(LessonSchema, readJson(file, where), where)
      if (lesson.id !== id) throw new ContentError(`${where}: id "${lesson.id}" does not match file name`)
    }
    lessonCache.set(key, lesson)
    return lesson
  }

  function getTracks(): Track[] {
    if (tracksCache) return tracksCache
    const file = join(root, 'tracks.yaml')
    tracksCache = existsSync(file) ? parseWith(TracksSchema, readYaml(file, 'tracks.yaml') ?? [], 'tracks.yaml') : []
    return tracksCache
  }

  function getTopicSummary(slug: string): TopicSummary | undefined {
    const t = getTopic(slug)
    if (!t) return undefined
    const lessons = t.modules.flatMap((m) => m.lessons)
    return {
      slug: t.slug,
      title: t.title,
      category: t.category,
      emoji: t.emoji,
      tier: t.tier,
      tagline: t.tagline,
      description: t.description,
      estHours: t.estHours,
      levels: t.levels,
      outcomes: t.outcomes,
      lessonCount: lessons.length,
      authoredLessonCount: lessons.filter((l) => l.authored).length,
      modules: t.modules.map((m) => ({ id: m.id, title: m.title, summary: m.summary, lessonCount: m.lessons.length })),
    }
  }

  function listDoneTopics(): TopicSummary[] {
    return listDoneSlugs()
      .map(getTopicSummary)
      .filter((t): t is TopicSummary => t !== undefined)
  }

  /**
   * Flat search documents for topics (every catalog topic, done or not), lessons (titles + objectives) and glossary
   * terms of done topics, and tracks. Ranking is the consumer's job (A06).
   */
  function searchIndex(): SearchEntry[] {
    if (searchCache) return searchCache
    const entries: SearchEntry[] = []
    const { topics } = getCatalog()
    const titleOf = new Map(topics.map((t) => [t.slug, t.title]))

    for (const entry of topics) {
      const topic = getTopic(entry.slug)
      const categoryName = getCategoryName(entry.category)
      entries.push({
        kind: 'topic',
        id: `topic:${entry.slug}`,
        title: topic?.title ?? entry.title,
        subtitle: topic?.tagline ?? categoryName,
        keywords: [categoryName, ...(topic?.levels ?? []), ...(topic?.outcomes ?? [])],
        href: `/learn/${entry.slug}`,
        topic: entry.slug,
        category: entry.category,
        emoji: topic?.emoji,
        done: topic !== undefined,
      })
      if (!topic) continue
      for (const m of topic.modules) {
        for (const l of m.lessons) {
          entries.push({
            kind: 'lesson',
            id: `lesson:${topic.slug}/${l.id}`,
            title: l.title,
            subtitle: `${topic.title} · ${m.title}`,
            keywords: l.objectives,
            href: `/learn/${topic.slug}/${l.id}`,
            topic: topic.slug,
            category: topic.category,
            emoji: topic.emoji,
            done: l.authored,
          })
        }
      }
      for (const g of topic.glossary) {
        entries.push({
          kind: 'glossary',
          id: `glossary:${topic.slug}/${termAnchor(g.term)}`,
          title: g.term,
          subtitle: g.definition,
          keywords: [topic.title],
          href: `/learn/${topic.slug}/glossary#${termAnchor(g.term)}`,
          topic: topic.slug,
          category: topic.category,
          emoji: topic.emoji,
        })
      }
    }

    for (const track of getTracks()) {
      entries.push({
        kind: 'track',
        id: `track:${track.slug}`,
        title: track.title,
        subtitle: track.description,
        keywords: track.topics.map((s) => titleOf.get(s) ?? s),
        href: `/tracks/${track.slug}`,
        emoji: track.emoji,
      })
    }
    searchCache = entries
    return entries
  }

  return {
    root,
    getCatalog,
    getCatalogEntry,
    getCategories,
    getCategoryName,
    isDone,
    listDoneSlugs,
    getTopic,
    getTopicSummary,
    listDoneTopics,
    getLesson,
    getLessonLocation,
    getTracks,
    searchIndex,
  }
}

export type ContentLoader = ReturnType<typeof createContentLoader>

const content = createContentLoader()

export const {
  getCatalog,
  getCatalogEntry,
  getCategories,
  getCategoryName,
  isDone,
  listDoneSlugs,
  getTopic,
  getTopicSummary,
  listDoneTopics,
  getLesson,
  getLessonLocation,
  getTracks,
  searchIndex,
} = content
