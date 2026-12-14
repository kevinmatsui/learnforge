// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { MatchBlock } from '@/lib/content/schema'

import { Match } from './Match'

afterEach(cleanup)

const block: MatchBlock = {
  type: 'match',
  prompt: 'Match each variable to its type.',
  pairs: [
    ['Music genre', 'Categorical'],
    ['Emails today', 'Discrete'],
    ['Commute time', 'Continuous'],
  ],
  explain: 'Labels, counts, measurements.',
}

const pool = () => screen.queryByRole('list', { name: 'Answers to place' })
const chip = (name: string) => within(pool()!).getByRole('button', { name })
const slot = (left: string) => screen.getByRole('button', { name: new RegExp(`^${left}:`) })

function placeAll(pairs: [string, string][]) {
  for (const [left, right] of pairs) {
    fireEvent.click(chip(right))
    fireEvent.click(slot(left))
  }
}

describe('Match block', () => {
  it('tap an answer then a slot; reports when all correct', () => {
    const onResult = vi.fn()
    render(<Match block={block} onResult={onResult} />)
    expect((screen.getByRole('button', { name: 'Check' }) as HTMLButtonElement).disabled).toBe(true)
    placeAll(block.pairs)
    expect(pool()).toBeNull()
    expect(screen.getByText('All answers placed')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Check' }))
    expect(screen.getByRole('status').textContent).toContain('All matched!')
    expect(onResult).toHaveBeenCalledWith({ correct: true, attempts: 1, usedHint: false })
  })

  it('slot first, then answer; tapping a filled slot returns the answer', () => {
    render(<Match block={block} />)
    fireEvent.click(slot('Music genre'))
    expect(slot('Music genre').getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(chip('Categorical'))
    expect(slot('Music genre').getAttribute('aria-label')).toContain('matched with Categorical')
    fireEvent.click(slot('Music genre'))
    expect(slot('Music genre').getAttribute('aria-label')).toContain('empty slot')
    expect(chip('Categorical')).toBeTruthy()
  })

  it('placing into a filled slot sends the old answer back', () => {
    render(<Match block={block} />)
    placeAll([['Music genre', 'Discrete']])
    placeAll([['Music genre', 'Categorical']])
    expect(chip('Discrete')).toBeTruthy()
  })

  it('drag and drop onto a slot', () => {
    render(<Match block={block} />)
    const data: Record<string, string> = {}
    const dataTransfer = {
      setData: (k: string, v: string) => (data[k] = v),
      getData: (k: string) => data[k] ?? '',
      effectAllowed: '',
      dropEffect: '',
    }
    fireEvent.dragStart(chip('Continuous'), { dataTransfer })
    fireEvent.dragOver(slot('Commute time'), { dataTransfer })
    fireEvent.drop(slot('Commute time'), { dataTransfer })
    expect(slot('Commute time').getAttribute('aria-label')).toContain('matched with Continuous')
  })

  it('retry keeps right pairs and returns wrong ones; reveal shows the answers', () => {
    const onResult = vi.fn()
    render(<Match block={block} onResult={onResult} />)
    placeAll([
      ['Music genre', 'Categorical'],
      ['Emails today', 'Continuous'],
      ['Commute time', 'Discrete'],
    ])
    fireEvent.click(screen.getByRole('button', { name: 'Check' }))
    expect(screen.getByRole('status').textContent).toContain('1 of 3 pairs are right')
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(slot('Music genre').getAttribute('aria-label')).toContain('matched with Categorical')
    expect(slot('Emails today').getAttribute('aria-label')).toContain('empty slot')
    placeAll([
      ['Emails today', 'Continuous'],
      ['Commute time', 'Discrete'],
    ])
    fireEvent.click(screen.getByRole('button', { name: 'Check' }))
    expect(onResult).toHaveBeenCalledWith({ correct: false, attempts: 2, usedHint: false })
    expect(screen.getAllByText('Correct match:')).toHaveLength(2)
  })
})
