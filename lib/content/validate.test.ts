import { cpSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { validateContent } from './validate'

const CONTENT = join(process.cwd(), 'content')
const dirs: string[] = []

/** Copies content/ (catalog, tracks, golden topic only) into a temp dir and lets the test break it. */
function fixture(mutate: (root: string) => void): string {
  const root = mkdtempSync(join(tmpdir(), 'lf-content-'))
  dirs.push(root)
  cpSync(join(CONTENT, 'catalog.yaml'), join(root, 'catalog.yaml'))
  cpSync(join(CONTENT, 'tracks.yaml'), join(root, 'tracks.yaml'))
  cpSync(join(CONTENT, 'topics', 'intro-statistics'), join(root, 'topics', 'intro-statistics'), { recursive: true })
  mutate(root)
  return root
}
const golden = (root: string, ...p: string[]) => join(root, 'topics', 'intro-statistics', ...p)
const editJson = (file: string, fn: (x: Record<string, any>) => void) => { // eslint-disable-line @typescript-eslint/no-explicit-any
  const x = JSON.parse(readFileSync(file, 'utf8'))
  fn(x)
  writeFileSync(file, JSON.stringify(x))
}

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})

describe('validateContent', () => {
  it('passes on the real content/ folder', () => {
    const r = validateContent(CONTENT)
    expect(r.errors).toEqual([])
    expect(r.checked).toContain('intro-statistics')
    expect(r.doneCount).toBeGreaterThanOrEqual(1)
    expect(r.catalogSize).toBeGreaterThan(100)
  })

  it('passes on an untouched copy of the golden topic', () => {
    expect(validateContent(fixture(() => {})).errors).toEqual([])
  })

  it.each<[string, (root: string) => void, string]>([
    ['catalog is not YAML', (r) => writeFileSync(join(r, 'catalog.yaml'), 'topics: [unclosed'), 'catalog.yaml: invalid YAML'],
    ['topic.json is not JSON', (r) => writeFileSync(golden(r, 'topic.json'), '{ nope'), 'invalid JSON'],
    ['topic missing from catalog', (r) => cpSync(golden(r), join(r, 'topics', 'not-in-catalog'), { recursive: true }), 'not in catalog.yaml'],
    ['folder name != slug', (r) => editJson(golden(r, 'topic.json'), (t) => (t.slug = 'algebra-foundations')), 'does not match folder'],
    ['tier differs from catalog', (r) => editJson(golden(r, 'topic.json'), (t) => (t.tier = 'C')), 'catalog tier B'],
    ['category differs from catalog', (r) => editJson(golden(r, 'topic.json'), (t) => (t.category = 'science')), 'catalog category math-data'],
    ['authored lesson file missing', (r) => unlinkSync(golden(r, 'lessons', 'm1-l2.json')), 'm1-l2.json: authored: true but lesson file missing'],
    ['lesson id != file name', (r) => editJson(golden(r, 'lessons', 'm1-l1.json'), (l) => (l.id = 'm1-l3')), 'does not match file name'],
    ['broken lesson block', (r) => editJson(golden(r, 'lessons', 'm1-l1.json'), (l) => l.blocks.pop()), 'last block must be recap'],
    ['orphan lesson file', (r) => writeFileSync(golden(r, 'lessons', 'm9-l1.json'), '{}'), 'orphan lesson file m9-l1.json'],
    ['lesson file for an outline-only lesson', (r) => writeFileSync(golden(r, 'lessons', 'm2-l1.json'), '{}'), 'marked authored: false'],
    ['track lists unknown topic', (r) => writeFileSync(join(r, 'tracks.yaml'), '- {slug: t, title: T, description: D, topics: [nope]}'), 'unknown topic slug nope'],
    ['folder without topic.json', (r) => cpSync(golden(r, 'lessons'), join(r, 'topics', 'empty', 'lessons'), { recursive: true }), 'topics/empty: topic.json missing'],
  ])('reports: %s', (_name, mutate, fragment) => {
    const { errors } = validateContent(fixture(mutate))
    expect(errors.join('\n')).toContain(fragment)
  })

  it('can be limited to some slugs', () => {
    const root = fixture((r) => cpSync(golden(r), join(r, 'topics', 'not-in-catalog'), { recursive: true }))
    expect(validateContent(root, ['intro-statistics']).errors).toEqual([])
  })
})
