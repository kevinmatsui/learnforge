// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MasteryBar } from './mastery-bar'
import { ProgressBar, SegmentedProgress } from './progress-bar'
import { ProgressRing } from './progress-ring'
import { StreakFlame, streakLabel } from './streak-flame'
import { formatXp, XPCounter } from './xp-counter'

afterEach(cleanup)

describe('ProgressBar', () => {
  it('exposes a clamped 0-100 value', () => {
    render(
      <>
        <ProgressBar value={0.426} label="Course progress" showValue />
        <ProgressBar value={3} label="Over" />
      </>,
    )
    expect(screen.getByRole('progressbar', { name: 'Course progress' }).getAttribute('aria-valuenow')).toBe('43')
    expect(screen.getByText('43%')).toBeTruthy()
    expect(screen.getByRole('progressbar', { name: 'Over' }).getAttribute('aria-valuenow')).toBe('100')
  })

  it('segmented strip marks done, current and todo', () => {
    const { container } = render(<SegmentedProgress total={5} completed={2} label="Lesson progress" />)
    const bar = screen.getByRole('progressbar', { name: 'Lesson progress' })
    expect(bar.getAttribute('aria-valuetext')).toBe('2 of 5')
    const states = [...container.querySelectorAll('[data-state]')].map((e) => e.getAttribute('data-state'))
    expect(states).toEqual(['done', 'done', 'current', 'todo', 'todo'])
  })
})

describe('ProgressRing', () => {
  it('shows the percentage by default and custom centre content', () => {
    render(
      <>
        <ProgressRing value={0.5} label="Daily goal" />
        <ProgressRing value={1} label="Topic">
          Done
        </ProgressRing>
      </>,
    )
    expect(screen.getByRole('progressbar', { name: 'Daily goal' }).textContent).toBe('50%')
    const done = screen.getByRole('progressbar', { name: 'Topic' })
    expect(done.getAttribute('aria-valuenow')).toBe('100')
    expect(done.querySelector('.stroke-success')).toBeTruthy()
  })
})

describe('MasteryBar', () => {
  it('describes level in words, not just colour', () => {
    render(<MasteryBar value={0.64} label="Describing data" />)
    const meter = screen.getByRole('meter', { name: 'Describing data mastery' })
    expect(meter.getAttribute('aria-valuetext')).toBe('Proficient, 64%')
    expect(screen.getByText('Proficient')).toBeTruthy()
  })

  it('handles zero and full', () => {
    const { container, rerender } = render(<MasteryBar value={0} label="M" />)
    expect(container.firstElementChild?.getAttribute('data-level')).toBe('not-started')
    rerender(<MasteryBar value={0.95} label="M" />)
    expect(container.firstElementChild?.getAttribute('data-level')).toBe('mastered')
  })
})

describe('StreakFlame', () => {
  it('labels the streak state', () => {
    expect(streakLabel(1, true)).toBe('1-day streak, extended today')
    expect(streakLabel(12, false, 1)).toBe('12-day streak, not yet extended today, 1 freeze available')
    expect(streakLabel(0, false)).toBe('Start a streak today')
    render(<StreakFlame days={7} activeToday />)
    const el = screen.getByRole('img', { name: '7-day streak, extended today' })
    expect(el.getAttribute('data-active')).toBe('true')
  })
})

describe('XPCounter', () => {
  beforeEach(() => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia
  })

  it('formats and announces totals and gains', () => {
    expect(formatXp(12345.4)).toBe('12,345')
    expect(formatXp(-5)).toBe('0')
    const { rerender } = render(<XPCounter xp={1200} />)
    expect(screen.getByText('1,200 XP')).toBeTruthy()
    act(() => rerender(<XPCounter xp={1215} gained={15} />))
    expect(screen.getByText('1,215 XP')).toBeTruthy()
    expect(screen.getByText('+15')).toBeTruthy()
  })
})
