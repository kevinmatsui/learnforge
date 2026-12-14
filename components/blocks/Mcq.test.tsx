// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { McqBlock } from '@/lib/content/schema'

import { Mcq } from './Mcq'

afterEach(cleanup)

const block: McqBlock = {
  type: 'mcq',
  prompt: 'Which is a **label**?',
  options: ['Height', 'Zip code', 'Weight'],
  answer: 1,
  feedback: ['Height is measured.', 'Right, it names a place.', 'Weight is measured.'],
  explain: 'Zip codes identify places.',
  hint: 'Would averaging it make sense?',
}

const pick = (name: string) => fireEvent.click(screen.getByRole('radio', { name: new RegExp(name) }))
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const status = () => screen.getByRole('status')

describe('Mcq block', () => {
  it('reports a first-try correct answer with explain and option feedback', () => {
    const onResult = vi.fn()
    render(<Mcq block={block} onResult={onResult} />)
    expect(screen.getByRole('heading').textContent).toBe('Which is a label?')
    expect((screen.getByRole('button', { name: 'Check' }) as HTMLButtonElement).disabled).toBe(true)
    pick('Zip code')
    click('Check')
    expect(status().textContent).toContain('Correct!')
    expect(status().textContent).toContain('Zip codes identify places.')
    expect(screen.getByText('Right, it names a place.')).toBeTruthy()
    expect(onResult).toHaveBeenCalledTimes(1)
    expect(onResult).toHaveBeenCalledWith({ correct: true, attempts: 1, usedHint: false })
    // Locked once resolved.
    expect(screen.getAllByRole('radio').every((r) => (r as HTMLInputElement).disabled)).toBe(true)
    expect(screen.queryByRole('button', { name: 'Check' })).toBeNull()
  })

  it('shows per-option feedback on a wrong answer, then allows a retry', () => {
    const onResult = vi.fn()
    render(<Mcq block={block} onResult={onResult} />)
    pick('Height')
    click('Check')
    expect(status().textContent).toContain('Not quite')
    expect(status().textContent).toContain('Height is measured.')
    expect(onResult).not.toHaveBeenCalled()

    click('Try again')
    // The wrong option stays disabled.
    expect((screen.getByRole('radio', { name: /Height/ }) as HTMLInputElement).disabled).toBe(true)
    pick('Zip code')
    click('Check')
    expect(onResult).toHaveBeenCalledWith({ correct: true, attempts: 2, usedHint: false })
  })

  it('records hint use', () => {
    const onResult = vi.fn()
    render(<Mcq block={block} onResult={onResult} />)
    click('Show hint')
    expect(screen.getByText('Would averaging it make sense?')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Show hint' })).toBeNull()
    pick('Zip code')
    click('Check')
    expect(onResult).toHaveBeenCalledWith({ correct: true, attempts: 1, usedHint: true })
  })

  it('reveals the answer after the last allowed attempt', () => {
    const onResult = vi.fn()
    const { container } = render(<Mcq block={block} onResult={onResult} maxAttempts={1} />)
    pick('Weight')
    click('Check')
    expect(status().textContent).toContain('The answer is B')
    expect(status().textContent).toContain('Zip codes identify places.')
    expect(container.querySelector('[data-mark="correct"]')?.textContent).toContain('Zip code')
    expect(container.querySelector('[data-mark="wrong"]')?.textContent).toContain('Weight')
    expect(onResult).toHaveBeenCalledWith({ correct: false, attempts: 1, usedHint: false })
  })

  it('"Show answer" resolves as incorrect, once', () => {
    const onResult = vi.fn()
    render(<Mcq block={block} onResult={onResult} />)
    pick('Height')
    click('Check')
    click('Show answer')
    expect(onResult).toHaveBeenCalledTimes(1)
    expect(onResult).toHaveBeenCalledWith({ correct: false, attempts: 1, usedHint: false })
  })

  it('renders multi-line prompts as body markdown and hides the hint button without a hint', () => {
    render(<Mcq block={{ ...block, prompt: 'What prints?\n\n```python\nprint(1)\n```', hint: undefined }} />)
    expect(screen.queryByRole('heading')).toBeNull()
    expect(screen.getByText('print(1)')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Show hint' })).toBeNull()
  })
})
