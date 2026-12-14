// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { MultiBlock } from '@/lib/content/schema'

import { Multi } from './Multi'

afterEach(cleanup)

const block: MultiBlock = {
  type: 'multi',
  prompt: 'Which are continuous?',
  options: ['Temperature', 'Number of children', 'Distance', 'Shoe brand'],
  answers: [0, 2],
  explain: 'Measured quantities are continuous.',
  hint: 'Can there be a value in between?',
}

const toggle = (name: string) => fireEvent.click(screen.getByRole('checkbox', { name: new RegExp(name) }))
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

describe('Multi block', () => {
  it('grades the exact set and reports', () => {
    const onResult = vi.fn()
    render(<Multi block={block} onResult={onResult} />)
    toggle('Temperature')
    toggle('Distance')
    click('Check')
    expect(screen.getByRole('status').textContent).toContain('Correct')
    expect(screen.getByRole('status').textContent).toContain('Measured quantities are continuous.')
    expect(onResult).toHaveBeenCalledWith({ correct: true, attempts: 1, usedHint: false })
  })

  it('explains a partial answer, then marks every option when revealed', () => {
    const onResult = vi.fn()
    const { container } = render(<Multi block={block} onResult={onResult} />)
    toggle('Temperature')
    toggle('Shoe brand')
    click('Check')
    expect(screen.getByRole('status').textContent).toContain('You found 1 of 2 correct answers and picked 1 option that doesn')
    click('Try again')
    toggle('Shoe brand') // untick
    toggle('Number of children')
    click('Check')
    expect(onResult).toHaveBeenCalledWith({ correct: false, attempts: 2, usedHint: false })
    const marks = [...container.querySelectorAll('[data-mark]')].map((el) => el.getAttribute('data-mark'))
    expect(marks).toEqual(['correct', 'wrong', 'missed'])
  })

  it('needs at least one selection to check', () => {
    render(<Multi block={block} />)
    expect((screen.getByRole('button', { name: 'Check' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
