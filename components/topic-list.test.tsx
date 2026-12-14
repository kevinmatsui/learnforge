// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { TopicList } from './topic-list'

afterEach(cleanup)

describe('TopicList', () => {
  it('links each topic to its course page', () => {
    render(
      <TopicList
        topics={[
          {
            slug: 'intro-statistics',
            title: 'Intro to Statistics',
            category: 'math-data',
            emoji: '📊',
            tagline: 'Make sense of numbers.',
            categoryName: 'Math & Data',
            estHours: 6,
            moduleCount: 6,
          },
        ]}
      />,
    )
    expect(screen.getByRole('link', { name: /Intro to Statistics/ }).getAttribute('href')).toBe(
      '/learn/intro-statistics',
    )
    expect(screen.getByText('6 modules')).toBeTruthy()
  })

  it('shows an empty state when there are no courses', () => {
    render(<TopicList topics={[]} />)
    expect(screen.getByText('No courses yet')).toBeTruthy()
  })
})
