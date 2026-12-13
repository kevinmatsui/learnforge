/**
 * Whole-repo content validation with the Zod schemas plus the rules that span files:
 * topic ↔ catalog (listed, tier, category), folder name ↔ slug, authored lessons ↔ lesson files (exist, ids match,
 * no orphans), tracks ↔ catalog. Used by `pnpm validate:content` (scripts/validate-content.ts) and the unit tests.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { parse as parseYaml } from 'yaml'

import { Catalog, Lesson, Topic, Tracks, formatIssues, type CatalogFile } from './schema'

export interface ValidationResult {
  errors: string[]
  /** Topic folders that were checked. */
  checked: string[]
  catalogSize: number
  /** Topic folders that are listed in the catalog. */
  doneCount: number
}

function read(file: string, kind: 'json' | 'yaml'): { data?: unknown; error?: string } {
  try {
    const text = readFileSync(file, 'utf8')
    return { data: kind === 'json' ? JSON.parse(text) : parseYaml(text) }
  } catch (e) {
    return { error: `invalid ${kind.toUpperCase()}: ${(e as Error).message}` }
  }
}

/** Validates `root` (a content/ directory). Pass `only` to restrict topic checks to some slugs. */
export function validateContent(root: string, only?: string[]): ValidationResult {
  const errors: string[] = []
  const err = (where: string, msg: string) => errors.push(`${where}: ${msg}`)

  // ---- catalog
  let catalog: CatalogFile | undefined
  const cat = read(join(root, 'catalog.yaml'), 'yaml')
  if (cat.error) err('catalog.yaml', cat.error)
  else {
    const r = Catalog.safeParse(cat.data)
    if (r.success) catalog = r.data
    else errors.push(...formatIssues('catalog.yaml', r.error))
  }
  const bySlug = new Map((catalog?.topics ?? []).map((t) => [t.slug, t]))

  // ---- tracks
  const tracksFile = join(root, 'tracks.yaml')
  if (existsSync(tracksFile)) {
    const tr = read(tracksFile, 'yaml')
    if (tr.error) err('tracks.yaml', tr.error)
    else {
      const r = Tracks.safeParse(tr.data ?? [])
      if (!r.success) errors.push(...formatIssues('tracks.yaml', r.error))
      else if (catalog)
        r.data.forEach((track, i) =>
          track.topics.forEach((s) => {
            if (!bySlug.has(s)) err(`tracks.yaml/${i}`, `${track.slug}: unknown topic slug ${s}`)
          }),
        )
    }
  }

  // ---- topics
  const topicsDir = join(root, 'topics')
  const folders = existsSync(topicsDir)
    ? readdirSync(topicsDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
        .sort()
    : []
  const targets = only?.length ? only : folders

  for (const slug of targets) {
    const where = `topics/${slug}`
    const dir = join(topicsDir, slug)
    if (!existsSync(join(dir, 'topic.json'))) {
      err(where, 'topic.json missing')
      continue
    }
    const raw = read(join(dir, 'topic.json'), 'json')
    if (raw.error) {
      err(`${where}/topic.json`, raw.error)
      continue
    }
    const parsed = Topic.safeParse(raw.data)
    if (!parsed.success) {
      errors.push(...formatIssues(`${where}/topic.json`, parsed.error))
      continue
    }
    const t = parsed.data
    if (t.slug !== slug) err(where, `slug "${t.slug}" does not match folder name`)
    const entry = bySlug.get(slug)
    if (catalog && !entry) err(where, 'not in catalog.yaml')
    if (entry && t.tier !== entry.tier) err(where, `tier ${t.tier} != catalog tier ${entry.tier}`)
    if (entry && t.category !== entry.category) err(where, `category ${t.category} != catalog category ${entry.category}`)

    const lessonIds = new Set<string>()
    for (const m of t.modules) {
      for (const l of m.lessons) {
        lessonIds.add(l.id)
        if (!l.authored) continue
        const lw = `${where}/lessons/${l.id}.json`
        const file = join(dir, 'lessons', `${l.id}.json`)
        if (!existsSync(file)) {
          err(lw, 'authored: true but lesson file missing')
          continue
        }
        const lr = read(file, 'json')
        if (lr.error) {
          err(lw, lr.error)
          continue
        }
        const lp = Lesson.safeParse(lr.data)
        if (!lp.success) errors.push(...formatIssues(lw, lp.error))
        else if (lp.data.id !== l.id) err(lw, `id "${lp.data.id}" does not match file name`)
      }
    }
    const lessonsDir = join(dir, 'lessons')
    if (existsSync(lessonsDir))
      for (const f of readdirSync(lessonsDir)) {
        const id = f.replace(/\.json$/, '')
        if (!f.endsWith('.json') || !lessonIds.has(id)) err(where, `orphan lesson file ${f}`)
        else {
          const ref = t.modules.flatMap((m) => m.lessons).find((l) => l.id === id)
          if (ref && !ref.authored) err(where, `lessons/${f} exists but ${id} is marked authored: false`)
        }
      }
  }

  return {
    errors,
    checked: targets,
    catalogSize: catalog?.topics.length ?? 0,
    doneCount: folders.filter((f) => bySlug.has(f)).length,
  }
}
