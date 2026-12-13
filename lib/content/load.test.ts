import { describe, expect, it } from 'vitest'

import { getCatalog, getCategoryName, getTopicSummary, isDone, listDoneSlugs, listDoneTopics } from './load'

describe('content loading (build time)', () => {
  it('reads the catalog with categories and topics', () => {
    const catalog = getCatalog()
    expect(catalog.categories.length).toBeGreaterThanOrEqual(14)
    expect(catalog.topics.find((t) => t.slug === 'intro-statistics')).toMatchObject({ category: 'math-data' })
    expect(getCategoryName('math-data')).toBe('Math & Data')
  })

  it('treats a topic as done when its topic.json exists', () => {
    expect(isDone('intro-statistics')).toBe(true)
    expect(isDone('definitely-not-a-topic')).toBe(false)
    expect(listDoneSlugs()).toContain('intro-statistics')
  })

  it('summarizes the golden topic', () => {
    const t = getTopicSummary('intro-statistics')
    expect(t?.title).toBe('Intro to Statistics')
    expect(t?.modules.length).toBeGreaterThanOrEqual(4)
    expect(t?.modules[0]?.lessonCount).toBeGreaterThan(0)
    expect(t?.outcomes.length).toBeGreaterThan(0)
  })

  it('rejects unknown or unsafe slugs', () => {
    expect(getTopicSummary('nope')).toBeUndefined()
    expect(getTopicSummary('../catalog')).toBeUndefined()
  })

  it('summarizes every done topic folder on disk', () => {
    expect(listDoneTopics().map((t) => t.slug)).toEqual(listDoneSlugs())
  })
})
