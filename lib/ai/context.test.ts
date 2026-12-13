import { describe, expect, it } from 'vitest'

import * as content from '@/lib/content/load'
import { Block, BLOCK_TYPES } from '@/lib/content/schema'

import { buildTutorContext, describeBlock, MAX_BLOCK_DETAIL, plain } from './context'

const fixtures: unknown[] = [
  { type: 'text', md: 'The **mean** is the average. It moves with outliers.' },
  { type: 'callout', variant: 'tip', md: 'Check the *units* first.' },
  { type: 'example', problem: 'Find the mean of 2, 4, 6.', steps: ['Add: 12.', 'Divide by 3.'], answer: '4' },
  { type: 'mcq', prompt: 'Pick one.', options: ['a', 'b'], answer: 1, explain: 'Because b.' },
  { type: 'multi', prompt: 'Pick some.', options: ['a', 'b', 'c'], answers: [0, 2], explain: 'a and c.' },
  { type: 'fill', prompt: 'The ___ is the middle value.', blanks: [['median']], explain: 'Median = middle.' },
  { type: 'order', prompt: 'Order these.', items: ['one', 'two', 'three'], explain: 'Counting.' },
  { type: 'match', prompt: 'Match them.', pairs: [['a', '1'], ['b', '2'], ['c', '3']], explain: 'Alphabet.' },
  { type: 'flashcards', cards: [{ front: 'Mean', back: 'Average' }, { front: 'Median', back: 'Middle' }, { front: 'Mode', back: 'Most common' }] },
  { type: 'slider', prompt: 'Move n.', var: { name: 'n', min: 1, max: 10, step: 1, initial: 5 }, expr: 'n * 2', outputLabel: 'Double' },
  { type: 'diagram', mermaid: 'graph TD; A-->B', caption: 'A leads to B.' },
  { type: 'code', language: 'js', starter: 'console.log(1 + 1)', expectedOutput: '2', prompt: 'Run it.' },
  { type: 'recap', points: ['One.', 'Two.', 'Three.'] },
]

describe('describeBlock', () => {
  it('covers all 13 block types with a label and detail', () => {
    const seen = new Set<string>()
    for (const raw of fixtures) {
      const b = Block.parse(raw)
      const d = describeBlock(b)
      expect(d.label.length, b.type).toBeGreaterThan(0)
      expect(d.detail.length, b.type).toBeGreaterThan(0)
      expect(d.detail).not.toMatch(/\*\*/)
      seen.add(b.type)
    }
    expect([...seen].sort()).toEqual([...BLOCK_TYPES].sort())
  })

  it('includes the answer key for practice blocks so the tutor can explain mistakes', () => {
    expect(describeBlock(Block.parse(fixtures[3])).detail).toContain('Correct: B')
    expect(describeBlock(Block.parse(fixtures[4])).detail).toContain('Correct: A, C')
    expect(describeBlock(Block.parse(fixtures[5])).detail).toContain('Accepted: median')
  })

  it('plain() strips markdown', () => {
    expect(plain('**Bold** and _it_ [link](http://x) `code`')).toBe('Bold and it link code')
  })
})

describe('buildTutorContext (golden topic)', () => {
  it('builds context for an authored lesson and block from content files', () => {
    const r = buildTutorContext({ topic: 'intro-statistics', lessonId: 'm1-l1', blockIndex: 2, mastery: 0.3 }, content)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.context).toMatchObject({
      topicTitle: 'Intro to Statistics',
      moduleTitle: 'Describing data',
      lessonTitle: 'What kind of data is this?',
      authored: true,
      mastery: 0.3,
      block: { index: 2, inCheck: false, type: 'mcq' },
    })
    expect(r.context.objectives).toContain('Tell categorical from numerical data')
    expect(r.context.block!.label).toContain('area code')
    expect(r.context.block!.detail.length).toBeLessThanOrEqual(MAX_BLOCK_DETAIL)
  })

  it('supports end-of-lesson check questions', () => {
    const r = buildTutorContext({ topic: 'intro-statistics', lessonId: 'm1-l1', blockIndex: 0, inCheck: true }, content)
    expect(r.ok && r.context.block).toMatchObject({ inCheck: true, type: 'mcq' })
  })

  it('handles outline-only lessons using the lesson ref', () => {
    const r = buildTutorContext({ topic: 'intro-statistics', lessonId: 'm2-l1' }, content)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.context).toMatchObject({ authored: false, lessonTitle: 'Histograms and the shape of data', block: undefined })
    expect(r.context.objectives).toEqual(['Read a histogram', 'Describe skew and modality'])
  })

  it('rejects a block index on an outline-only lesson, or out of range', () => {
    expect(buildTutorContext({ topic: 'intro-statistics', lessonId: 'm2-l1', blockIndex: 0 }, content)).toMatchObject({ ok: false, status: 400 })
    expect(buildTutorContext({ topic: 'intro-statistics', lessonId: 'm1-l1', blockIndex: 199 }, content)).toMatchObject({ ok: false, status: 400 })
  })

  it('returns 404 for unknown topics and lessons', () => {
    expect(buildTutorContext({ topic: 'not-a-topic', lessonId: 'm1-l1' }, content)).toMatchObject({ ok: false, status: 404 })
    expect(buildTutorContext({ topic: 'intro-statistics', lessonId: 'm9-l9' }, content)).toMatchObject({ ok: false, status: 404 })
  })

  it('keeps only the last 3 mistakes', () => {
    const mistakes = [1, 2, 3, 4].map((n) => ({ prompt: `Q${n}` }))
    const r = buildTutorContext({ topic: 'intro-statistics', lessonId: 'm1-l1', recentMistakes: mistakes }, content)
    expect(r.ok && r.context.recentMistakes.map((m) => m.prompt)).toEqual(['Q2', 'Q3', 'Q4'])
  })

  it('works for every lesson of every topic on disk', () => {
    for (const slug of content.listDoneSlugs()) {
      const topic = content.getTopic(slug)!
      for (const m of topic.modules) {
        for (const l of m.lessons) {
          const r = buildTutorContext({ topic: slug, lessonId: l.id }, content)
          expect(r.ok, `${slug}/${l.id}`).toBe(true)
          if (!l.authored) continue
          const lesson = content.getLesson(slug, l.id)!
          lesson.blocks.forEach((_, i) => {
            expect(buildTutorContext({ topic: slug, lessonId: l.id, blockIndex: i }, content).ok, `${slug}/${l.id}#${i}`).toBe(true)
          })
        }
      }
    }
  })
})
