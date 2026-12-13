/**
 * Build-time content access. Reads content/ from disk with node:fs; pages that use it are statically generated.
 *
 * This is the A01 scaffold: just enough to prove static generation from content/. A02 replaces the loose types
 * below with Zod schemas (lib/content/schema.ts) and adds getTopic/getLesson/getTracks/searchIndex.
 * Server-only: never import this from a client component.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'

export const CONTENT_DIR = join(process.cwd(), 'content')

export type Tier = 'A' | 'B' | 'C'

export interface CatalogEntry {
  slug: string
  title: string
  category: string
  tier: Tier
}

export interface Category {
  id: string
  name: string
}

export interface Catalog {
  categories: Category[]
  topics: CatalogEntry[]
}

/** The fields of topic.json the scaffold pages need. */
export interface TopicSummary {
  slug: string
  title: string
  category: string
  emoji?: string
  tagline: string
  description: string
  estHours: number
  outcomes: string[]
  modules: { id: string; title: string; summary: string; lessonCount: number }[]
}

let catalogCache: Catalog | undefined

export function getCatalog(): Catalog {
  if (catalogCache) return catalogCache
  const raw = parse(readFileSync(join(CONTENT_DIR, 'catalog.yaml'), 'utf8')) as {
    categories: Record<string, string>
    topics: CatalogEntry[]
  }
  catalogCache = {
    categories: Object.entries(raw.categories).map(([id, name]) => ({ id, name })),
    topics: raw.topics,
  }
  return catalogCache
}

export function getCategoryName(id: string): string {
  return getCatalog().categories.find((c) => c.id === id)?.name ?? id
}

/** A topic is done when content/topics/<slug>/topic.json exists. */
export function isDone(slug: string): boolean {
  return existsSync(join(CONTENT_DIR, 'topics', slug, 'topic.json'))
}

/** Slugs of every topic folder with a topic.json, in catalog order (unknown folders last, alphabetically). */
export function listDoneSlugs(): string[] {
  const dir = join(CONTENT_DIR, 'topics')
  if (!existsSync(dir)) return []
  const folders = readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && isDone(d.name))
    .map((d) => d.name)
  const order = new Map(getCatalog().topics.map((t, i) => [t.slug, i]))
  return folders.sort((a, b) => (order.get(a) ?? Infinity) - (order.get(b) ?? Infinity) || a.localeCompare(b))
}

export function getTopicSummary(slug: string): TopicSummary | undefined {
  if (!/^[a-z0-9-]+$/.test(slug) || !isDone(slug)) return undefined
  const t = JSON.parse(readFileSync(join(CONTENT_DIR, 'topics', slug, 'topic.json'), 'utf8')) as {
    slug: string
    title: string
    category: string
    emoji?: string
    tagline: string
    description: string
    estHours: number
    outcomes?: string[]
    modules?: { id: string; title: string; summary: string; lessons?: unknown[] }[]
  }
  return {
    slug: t.slug,
    title: t.title,
    category: t.category,
    emoji: t.emoji,
    tagline: t.tagline,
    description: t.description,
    estHours: t.estHours,
    outcomes: t.outcomes ?? [],
    modules: (t.modules ?? []).map((m) => ({
      id: m.id,
      title: m.title,
      summary: m.summary,
      lessonCount: m.lessons?.length ?? 0,
    })),
  }
}

export function listDoneTopics(): TopicSummary[] {
  return listDoneSlugs()
    .map(getTopicSummary)
    .filter((t): t is TopicSummary => t !== undefined)
}
