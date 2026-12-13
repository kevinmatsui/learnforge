#!/usr/bin/env node
// Dependency-free content validator. Enforces docs/CONTENT_SCHEMA.md.
// Usage: node scripts/validate-content.mjs [slug ...]   (no args = every topic folder)
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('..', import.meta.url).pathname
const errors = []
const err = (where, msg) => errors.push(`${where}: ${msg}`)

// ---- catalog ----
const catalogText = readFileSync(join(root, 'content/catalog.yaml'), 'utf8')
const categories = new Set()
let inCats = false
for (const line of catalogText.split('\n')) {
  if (/^categories:/.test(line)) { inCats = true; continue }
  if (/^topics:/.test(line)) { inCats = false; continue }
  const m = inCats && line.match(/^  ([a-z0-9-]+):/)
  if (m) categories.add(m[1])
}
const catalog = []
for (const line of catalogText.split('\n')) {
  const m = line.match(/^  - \{slug: ([a-z0-9-]+), title: "([^"]+)", category: ([a-z0-9-]+), tier: ([ABC])\}\s*$/)
  if (m) catalog.push({ slug: m[1], title: m[2], category: m[3], tier: m[4] })
  else if (/^  - /.test(line)) err('catalog.yaml', `malformed topic line: ${line}`)
}
const slugs = new Set()
for (const t of catalog) {
  if (slugs.has(t.slug)) err('catalog.yaml', `duplicate slug ${t.slug}`)
  slugs.add(t.slug)
  if (!categories.has(t.category)) err('catalog.yaml', `${t.slug}: unknown category ${t.category}`)
}

// ---- helpers ----
const isStr = v => typeof v === 'string' && v.trim().length > 0
const isStrArr = (v, min = 1, max = Infinity) => Array.isArray(v) && v.length >= min && v.length <= max && v.every(isStr)
const words = s => s.trim().split(/\s+/).length
const QUESTION = new Set(['mcq', 'multi', 'fill'])
const PRACTICE = new Set(['mcq', 'multi', 'fill', 'order', 'match', 'slider', 'code', 'flashcards'])
const EXPR_OK = /^[0-9a-z_+\-*/^().,\s]*$/i
const EXPR_FUNCS = new Set(['sqrt', 'abs', 'round', 'min', 'max'])

function checkQuestion(q, where) {
  if (!QUESTION.has(q.type)) return err(where, `question type must be mcq|multi|fill, got ${q.type}`)
  if (q.hint !== undefined && !isStr(q.hint)) err(where, 'hint must be a non-empty string')
  checkBlock(q, where)
}

function checkBlock(b, where) {
  const need = (...keys) => keys.forEach(k => { if (b[k] === undefined) err(where, `${b.type} missing "${k}"`) })
  switch (b.type) {
    case 'text': need('md'); if (isStr(b.md) && words(b.md) > 150) err(where, `text block over 150 words (${words(b.md)})`); break
    case 'callout': need('variant', 'md'); if (!['tip', 'warning', 'key'].includes(b.variant)) err(where, 'callout variant must be tip|warning|key'); break
    case 'example': need('problem', 'steps', 'answer'); if (!isStrArr(b.steps, 2)) err(where, 'example needs ≥2 steps'); break
    case 'mcq':
      need('prompt', 'options', 'answer', 'explain')
      if (!isStrArr(b.options, 2, 5)) err(where, 'mcq needs 2–5 options')
      else if (!Number.isInteger(b.answer) || b.answer < 0 || b.answer >= b.options.length) err(where, 'mcq answer index out of range')
      if (b.feedback && (!isStrArr(b.feedback) || b.feedback.length !== b.options?.length)) err(where, 'mcq feedback must match options length')
      break
    case 'multi':
      need('prompt', 'options', 'answers', 'explain')
      if (!isStrArr(b.options, 3, 6)) err(where, 'multi needs 3–6 options')
      else if (!Array.isArray(b.answers) || !b.answers.length || b.answers.some(i => !Number.isInteger(i) || i < 0 || i >= b.options.length)) err(where, 'multi answers invalid')
      break
    case 'fill': {
      need('prompt', 'blanks', 'explain')
      const n = (b.prompt?.match(/___/g) || []).length
      if (!Array.isArray(b.blanks) || b.blanks.length !== n || n === 0) err(where, `fill: ${n} blanks in prompt but ${b.blanks?.length} answer lists`)
      else if (b.blanks.some(a => !isStrArr(a))) err(where, 'fill: each blank needs ≥1 accepted answer')
      break
    }
    case 'order': need('prompt', 'items', 'explain'); if (!isStrArr(b.items, 3, 7)) err(where, 'order needs 3–7 items'); break
    case 'match':
      need('prompt', 'pairs', 'explain')
      if (!Array.isArray(b.pairs) || b.pairs.length < 3 || b.pairs.length > 6 || b.pairs.some(p => !isStrArr(p, 2, 2))) err(where, 'match needs 3–6 [left,right] pairs')
      break
    case 'flashcards':
      need('cards')
      if (!Array.isArray(b.cards) || b.cards.length < 3 || b.cards.length > 10 || b.cards.some(c => !isStr(c.front) || !isStr(c.back))) err(where, 'flashcards need 3–10 {front,back}')
      break
    case 'slider': {
      need('prompt', 'var', 'expr', 'outputLabel')
      const v = b.var || {}
      if (!isStr(v.name) || ![v.min, v.max, v.step, v.initial].every(Number.isFinite) || v.min >= v.max) err(where, 'slider var invalid')
      if (!isStr(b.expr) || !EXPR_OK.test(b.expr)) err(where, 'slider expr has disallowed characters')
      else for (const id of b.expr.match(/[a-z_][a-z0-9_]*/gi) || []) if (id !== v.name && !EXPR_FUNCS.has(id)) err(where, `slider expr uses unknown identifier "${id}"`)
      break
    }
    case 'diagram': need('mermaid', 'caption'); break
    case 'code': need('language', 'starter', 'expectedOutput', 'prompt'); if (b.language !== 'js') err(where, 'code language must be js'); break
    case 'recap': need('points'); if (!isStrArr(b.points, 3, 5)) err(where, 'recap needs 3–5 points'); break
    default: err(where, `unknown block type "${b.type}"`)
  }
}

function checkTopic(slug) {
  const dir = join(root, 'content/topics', slug)
  const where = `topics/${slug}`
  if (!existsSync(join(dir, 'topic.json'))) return err(where, 'topic.json missing')
  let t
  try { t = JSON.parse(readFileSync(join(dir, 'topic.json'), 'utf8')) } catch (e) { return err(where, `topic.json invalid JSON: ${e.message}`) }
  const cat = catalog.find(c => c.slug === slug)
  if (!cat) err(where, 'not in catalog.yaml')
  if (t.slug !== slug) err(where, 'slug mismatch with folder')
  if (cat && t.tier !== cat.tier) err(where, `tier ${t.tier} != catalog tier ${cat.tier}`)
  if (cat && t.category !== cat.category) err(where, 'category mismatch with catalog')
  for (const k of ['title', 'tagline', 'description']) if (!isStr(t[k])) err(where, `missing ${k}`)
  if (isStr(t.tagline) && t.tagline.length > 90) err(where, 'tagline over 90 chars')
  if (!Number.isFinite(t.estHours)) err(where, 'estHours missing')
  if (!isStrArr(t.outcomes, 3, 6)) err(where, 'outcomes must be 3–6')
  if (!Array.isArray(t.prerequisites)) err(where, 'prerequisites must be an array')
  if (t.emoji !== undefined && (!isStr(t.emoji) || [...t.emoji].length > 4)) err(where, 'emoji must be a single emoji')
  if (!Array.isArray(t.glossary) || t.glossary.length < 5 || t.glossary.length > 40 || t.glossary.some(g => !isStr(g.term) || !isStr(g.definition)))
    err(where, 'glossary needs 5–40 {term, definition}')
  if (!Array.isArray(t.modules) || t.modules.length < 4 || t.modules.length > 8) return err(where, 'need 4–8 modules')

  const moduleIds = new Set()
  const lessonIds = new Set()
  t.modules.forEach((m, mi) => {
    const mw = `${where}/${m.id}`
    if (m.id !== `m${mi + 1}`) err(mw, `module id should be m${mi + 1}`)
    moduleIds.add(m.id)
    if (!isStr(m.title) || !isStr(m.summary)) err(mw, 'module needs title and summary')
    if (!Array.isArray(m.lessons) || m.lessons.length < 2) return err(mw, 'module needs ≥2 lessons')
    ;(m.quiz || []).forEach((q, i) => checkQuestion(q, `${mw}/quiz[${i}]`))
    m.lessons.forEach((l, li) => {
      const lw = `${mw}/${l.id}`
      if (l.id !== `${m.id}-l${li + 1}`) err(lw, `lesson id should be ${m.id}-l${li + 1}`)
      lessonIds.add(l.id)
      if (!isStr(l.title) || !Number.isFinite(l.minutes) || l.minutes < 3 || l.minutes > 8) err(lw, 'lesson needs title and minutes 3–8')
      if (!isStrArr(l.objectives, 1, 3)) err(lw, 'lesson needs 1–3 objectives')
      const mustAuthor = t.tier === 'A' || m.id === 'm1'
      if (mustAuthor && !l.authored) err(lw, `tier ${t.tier}: this lesson must be authored`)
      if (l.authored) checkLesson(join(dir, 'lessons', `${l.id}.json`), l.id, lw)
    })
  })
  if (existsSync(join(dir, 'lessons'))) for (const f of readdirSync(join(dir, 'lessons'))) {
    if (!lessonIds.has(f.replace(/\.json$/, ''))) err(where, `orphan lesson file ${f}`)
  }
  const minPlacement = t.tier === 'A' ? 12 : 8
  if (!Array.isArray(t.placement) || t.placement.length < minPlacement) err(where, `placement needs ≥${minPlacement} questions`)
  else {
    const covered = new Set()
    t.placement.forEach((q, i) => {
      const pw = `${where}/placement[${i}]`
      if (!moduleIds.has(q.module)) err(pw, `unknown module ${q.module}`)
      covered.add(q.module)
      if (![1, 2, 3].includes(q.difficulty)) err(pw, 'difficulty must be 1–3')
      checkQuestion(q, pw)
    })
    for (const id of moduleIds) if (!covered.has(id)) err(where, `placement doesn't cover ${id}`)
  }
}

function checkLesson(file, id, where) {
  if (!existsSync(file)) return err(where, 'authored: true but lesson file missing')
  let l
  try { l = JSON.parse(readFileSync(file, 'utf8')) } catch (e) { return err(where, `invalid JSON: ${e.message}`) }
  if (l.id !== id) err(where, 'lesson id mismatch')
  if (!Array.isArray(l.blocks) || l.blocks.length < 4) return err(where, 'lesson needs ≥4 blocks')
  l.blocks.forEach((b, i) => checkBlock(b, `${where}/blocks[${i}]`))
  if (l.blocks.filter(b => PRACTICE.has(b.type)).length < 2) err(where, 'lesson needs ≥2 practice blocks')
  if (l.blocks.at(-1).type !== 'recap') err(where, 'last block must be recap')
  if (!Array.isArray(l.check) || l.check.length < 2 || l.check.length > 4) err(where, 'check needs 2–4 questions')
  else l.check.forEach((q, i) => checkQuestion(q, `${where}/check[${i}]`))
}

const args = process.argv.slice(2)
// tracks.yaml: every listed slug must be in the catalog
const tracksPath = join(root, 'content/tracks.yaml')
if (existsSync(tracksPath)) {
  for (const m of readFileSync(tracksPath, 'utf8').matchAll(/^  topics: \[([^\]]*)\]/gm))
    for (const s of m[1].split(',').map(x => x.trim()).filter(Boolean))
      if (!slugs.has(s)) err('tracks.yaml', `unknown topic slug ${s}`)
}

const folders = readdirSync(join(root, 'content/topics'))
const targets = args.length ? args : folders
for (const s of targets) checkTopic(s)
const done = folders.filter(d => slugs.has(d)).length
if (errors.length) {
  console.error(`✗ ${errors.length} content error(s):\n` + errors.map(e => '  - ' + e).join('\n'))
  process.exit(1)
}
console.log(`✓ content valid — ${targets.length} topic(s) checked, ${done}/${catalog.length} catalog topics done`)
