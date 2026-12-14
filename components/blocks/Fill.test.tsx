// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { FillBlock } from '@/lib/content/schema'

import { Fill } from './Fill'

afterEach(cleanup)

const two: FillBlock = {
  type: 'fill',
  prompt: '−6 + 10 = ___ and the **median** of 1, 2, 9 is ___.',
  blanks: [['4'], ['2', 'two']],
  explain: 'Add the distances; the median is the middle value.',
  hint: 'Sort first.',
}

describe('Fill block', () => {
  it('turns each ___ into an input and grades case-insensitively', () => {
    const onResult = vi.fn()
    render(<Fill block={two} onResult={onResult} />)
    const a = screen.getByRole('textbox', { name: 'Blank 1 of 2' })
    const b = screen.getByRole('textbox', { name: 'Blank 2 of 2' })
    expect(screen.getByText('median').tagName).toBe('STRONG')
    expect((screen.getByRole('button', { name: 'Check' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(a, { target: { value: ' 4 ' } })
    fireEvent.change(b, { target: { value: 'TWO' } })
    fireEvent.keyDown(b, { key: 'Enter' })
    expect(screen.getByRole('status').textContent).toContain('Correct!')
    expect(onResult).toHaveBeenCalledWith({ correct: true, attempts: 1, usedHint: false })
    // Alternatives are listed once resolved.
    expect(screen.getByText(/Also accepted/)).toBeTruthy()
  })

  it('Enter in an earlier blank moves to the next empty one', () => {
    render(<Fill block={two} />)
    const a = screen.getByRole('textbox', { name: 'Blank 1 of 2' })
    fireEvent.change(a, { target: { value: '4' } })
    fireEvent.keyDown(a, { key: 'Enter' })
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Blank 2 of 2' }))
    expect(screen.getByRole('status').textContent).toBe('')
  })

  it('marks wrong blanks, lets you edit to retry, then reveals answers', () => {
    const onResult = vi.fn()
    render(<Fill block={two} onResult={onResult} />)
    const a = screen.getByRole('textbox', { name: 'Blank 1 of 2' })
    const b = screen.getByRole('textbox', { name: 'Blank 2 of 2' })
    fireEvent.change(a, { target: { value: '4' } })
    fireEvent.change(b, { target: { value: '9' } })
    fireEvent.click(screen.getByRole('button', { name: 'Check' }))
    expect(screen.getByRole('status').textContent).toContain("1 of 2 blanks isn't right yet")
    expect(b.getAttribute('aria-invalid')).toBe('true')
    expect(a.getAttribute('aria-invalid')).toBeNull()
    // Editing starts the next attempt.
    fireEvent.change(b, { target: { value: '1' } })
    expect(b.getAttribute('aria-invalid')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Check' }))
    expect(onResult).toHaveBeenCalledWith({ correct: false, attempts: 2, usedHint: false })
    expect(screen.getByText('Correct answer:').parentElement?.textContent).toContain('2')
  })

  it('supports a blank inside a code fence', () => {
    render(<Fill block={{ type: 'fill', prompt: 'Complete:\n\n```python\nwhile n ___ 6:\n    n += 2\n```', blanks: [['<=']], explain: 'x' }} />)
    const input = screen.getByRole('textbox', { name: 'Your answer' })
    expect(input.closest('pre')).toBeTruthy()
  })
})
