// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { OrderBlock } from '@/lib/content/schema'

import { Order } from './Order'

afterEach(cleanup)

const block: OrderBlock = {
  type: 'order',
  prompt: 'Put the steps in order.',
  items: ['Sort the values', 'Count them', 'Take the middle'],
  explain: 'Sort, count, then pick the middle.',
}

/** Item texts in on-screen order. */
const current = () =>
  within(screen.getByRole('list')).getAllByRole('listitem').map((li) => block.items.find((t) => li.textContent?.includes(t)))

/** Uses the ↑/↓ buttons to put the items in the correct order. */
function solveWithButtons() {
  for (let target = 0; target < block.items.length; target++) {
    let pos = current().indexOf(block.items[target])
    while (pos > target) {
      fireEvent.click(screen.getByRole('button', { name: `Move "${block.items[target]}" up` }))
      pos--
    }
  }
}

describe('Order block', () => {
  it('starts shuffled (never already solved) and the same on every render', () => {
    render(<Order block={block} />)
    const first = current()
    expect(first).not.toEqual(block.items)
    cleanup()
    render(<Order block={block} />)
    expect(current()).toEqual(first)
  })

  it('reorders with the arrow buttons and reports a correct order', () => {
    const onResult = vi.fn()
    render(<Order block={block} onResult={onResult} />)
    solveWithButtons()
    expect(current()).toEqual(block.items)
    fireEvent.click(screen.getByRole('button', { name: 'Check' }))
    expect(screen.getByRole('status').textContent).toContain('Correct order!')
    expect(onResult).toHaveBeenCalledWith({ correct: true, attempts: 1, usedHint: false })
  })

  it('keyboard: pick up, move with arrows, drop with Escape', () => {
    render(<Order block={block} />)
    const before = current()
    const last = before[2]!
    const row = screen.getByRole('button', { name: new RegExp(`Position 3:\\s*${last}`) })
    fireEvent.click(row) // Enter/Space on a button = click
    expect(row.getAttribute('aria-pressed')).toBe('true')
    fireEvent.keyDown(row, { key: 'ArrowUp' })
    expect(current()[1]).toBe(last)
    fireEvent.keyDown(row, { key: 'ArrowUp' })
    expect(current()[0]).toBe(last)
    expect(document.activeElement).toBe(row)
    fireEvent.keyDown(row, { key: 'Escape' })
    expect(row.getAttribute('aria-pressed')).toBe('false')
    // Arrow keys do nothing when nothing is picked up.
    fireEvent.keyDown(row, { key: 'ArrowDown' })
    expect(current()[0]).toBe(last)
  })

  it('tap: pick a row, then tap where it should go', () => {
    render(<Order block={block} />)
    const [a, , c] = current()
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`Position 3:\\s*${c}`) }))
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`Position 1:\\s*${a}`) }))
    expect(current()[0]).toBe(c)
    expect(screen.queryAllByRole('button', { pressed: true })).toHaveLength(0)
  })

  it('drag and drop moves a row', () => {
    render(<Order block={block} />)
    const rows = within(screen.getByRole('list')).getAllByRole('listitem')
    const moved = current()[0]
    const dataTransfer = { setData: vi.fn(), effectAllowed: '', dropEffect: '' }
    fireEvent.dragStart(rows[0]!, { dataTransfer })
    fireEvent.dragOver(rows[2]!, { dataTransfer })
    fireEvent.drop(rows[2]!, { dataTransfer })
    expect(current()[2]).toBe(moved)
  })

  it('marks positions on a wrong check and shows the correct order when revealed', () => {
    const onResult = vi.fn()
    const { container } = render(<Order block={block} onResult={onResult} maxAttempts={1} />)
    fireEvent.click(screen.getByRole('button', { name: 'Check' }))
    expect(container.querySelectorAll('[data-mark="wrong"]').length).toBeGreaterThan(0)
    expect(screen.getByText('Correct order')).toBeTruthy()
    expect(onResult).toHaveBeenCalledWith({ correct: false, attempts: 1, usedHint: false })
    // Locked: no more moving.
    expect(screen.queryByRole('button', { name: /Move ".*" up/ })).toBeNull()
  })
})
