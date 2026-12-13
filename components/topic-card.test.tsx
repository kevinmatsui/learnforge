// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { TopicCard, type TopicCardData } from './topic-card'
import { TopicCover } from './topic-cover'

afterEach(cleanup)

const stats: TopicCardData = {
  slug: 'intro-statistics',
  title: 'Intro to Statistics',
  category: 'math-data',
  categoryName: 'Math & Data',
  emoji: '📊',
  tagline: 'Make sense of numbers.',
  estHours: 6,
  moduleCount: 6,
}

describe('TopicCard', () => {
  it.each(['sm', 'md', 'lg'] as const)('size %s links to the topic page', (size) => {
    render(<TopicCard topic={stats} size={size} />)
    const link = screen.getByRole('link', { name: /Intro to Statistics/ })
    expect(link.getAttribute('href')).toBe('/learn/intro-statistics')
    expect(link.getAttribute('style')).toContain('--cat-h: 250')
  })

  it('md shows meta; progress replaces meta when started', () => {
    const { rerender } = render(<TopicCard topic={stats} />)
    expect(screen.getByText('6 modules')).toBeTruthy()
    rerender(<TopicCard topic={{ ...stats, progress: 0.4 }} />)
    expect(
      screen.getByRole('progressbar', { name: 'Intro to Statistics progress' }).getAttribute('aria-valuenow'),
    ).toBe('40')
  })

  it.each(['sm', 'md', 'lg'] as const)('%s progress uses the category hue', (size) => {
    render(<TopicCard topic={{ ...stats, progress: 0.4 }} size={size} />)
    const bar = screen.getByRole('progressbar', { name: 'Intro to Statistics progress' })
    expect(bar.querySelector('.bg-cat')).toBeTruthy()
  })

  it('lg has a CTA that switches to Continue', () => {
    const { rerender } = render(<TopicCard topic={stats} size="lg" />)
    expect(screen.getByText('Start learning')).toBeTruthy()
    rerender(<TopicCard topic={{ ...stats, progress: 0.2 }} size="lg" />)
    expect(screen.getByText('Continue')).toBeTruthy()
  })

  it.each(['sm', 'md', 'lg'] as const)('coming-soon topics (%s) are not links and say so', (size) => {
    render(
      <TopicCard
        size={size}
        topic={{
          slug: 'linear-algebra',
          title: 'Linear Algebra',
          category: 'math-data',
          categoryName: 'Math & Data',
          comingSoon: true,
        }}
      />,
    )
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.getByRole('article', { name: 'Linear Algebra, coming soon' })).toBeTruthy()
    expect(screen.getByText('Coming soon')).toBeTruthy()
  })

  it('handles unknown categories and missing optional fields', () => {
    render(<TopicCard topic={{ slug: 'x', title: 'X', category: 'unknown', categoryName: 'Other' }} />)
    expect(screen.getByRole('link', { name: /X/ })).toBeTruthy()
  })
})

describe('TopicCover', () => {
  it('renders the same deterministic, decorative SVG for a slug', () => {
    const a = render(<TopicCover slug="intro-statistics" category="math-data" />).container.innerHTML
    cleanup()
    const b = render(<TopicCover slug="intro-statistics" category="math-data" />).container.innerHTML
    const stripIds = (html: string) => html.replace(/cover-[\w-]+/g, 'ID')
    expect(stripIds(a)).toBe(stripIds(b))
    const svg = document.querySelector('svg')!
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    const fill = svg.querySelector('rect')!.getAttribute('fill')!
    const id = fill.match(/url\(#(.+)\)/)![1]!
    expect(svg.querySelector(`[id="${id}"]`)).toBeTruthy()
  })
})
