// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { FlashcardsBlock } from '@/lib/content/schema'

import { Flashcards } from './Flashcards'

afterEach(cleanup)

const block: FlashcardsBlock = {
  type: 'flashcards',
  cards: [
    { front: 'Mean', back: 'The average' },
    { front: 'Median', back: 'The middle value' },
    { front: 'Mode', back: 'The most common value' },
  ],
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

describe('Flashcards block', () => {
  it('flips, then Got it / Again; Again requeues the card; reports when the deck is done', () => {
    const onResult = vi.fn()
    const onRate = vi.fn()
    render(<Flashcards block={block} onResult={onResult} onRate={onRate} />)
    expect(screen.getByText('Card 1 of 3')).toBeTruthy()
    // Answer side is hidden from assistive tech until flipped.
    expect(screen.getByText('The average').closest('[aria-hidden]')?.getAttribute('aria-hidden')).toBe('true')
    expect(screen.queryByRole('button', { name: 'Got it' })).toBeNull()

    click(/^Question:\s*Mean/) // tapping the card flips it
    expect(screen.getByText('The average').closest('[aria-hidden]')?.getAttribute('aria-hidden')).toBe('false')
    click('Got it')
    expect(onRate).toHaveBeenLastCalledWith(0, 'got')
    expect(screen.getByText('Median')).toBeTruthy()

    click('Flip card')
    click('Again')
    expect(onRate).toHaveBeenLastCalledWith(1, 'again')
    expect(screen.getByText('Mode')).toBeTruthy()
    expect(screen.getByText(/1 to repeat/)).toBeTruthy()

    click('Flip card')
    click('Got it')
    // The "Again" card comes back.
    expect(screen.getByText('Median')).toBeTruthy()
    expect(onResult).not.toHaveBeenCalled()
    click('Flip card')
    click('Got it')

    expect(screen.getByText('Deck complete')).toBeTruthy()
    expect(screen.getByText(/You knew 2 of 3 first time/)).toBeTruthy()
    expect(onResult).toHaveBeenCalledTimes(1)
    expect(onResult).toHaveBeenCalledWith({ correct: false, attempts: 1, usedHint: false })
    expect(onRate.mock.calls).toEqual([
      [0, 'got'],
      [1, 'again'],
      [2, 'got'],
      [1, 'got'],
    ])
  })

  it('restarts the deck', () => {
    render(<Flashcards block={block} />)
    for (let i = 0; i < 3; i++) {
      click('Flip card')
      click('Got it')
    }
    expect(screen.getByText(/You knew all 3 cards/)).toBeTruthy()
    click('Go through again')
    expect(screen.getByText('Card 1 of 3')).toBeTruthy()
  })
})
