// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { Example } from './Example'

afterEach(cleanup)

const block = {
  type: 'example' as const,
  problem: 'Find the mean of 2, 4, 6.',
  steps: ['Add them: 12.', 'Divide by 3.', 'Done.'],
  answer: 'The mean is **4**.',
}

describe('Example block', () => {
  it('reveals steps one at a time, then the answer', () => {
    render(<Example block={block} />)
    expect(screen.getByText('Find the mean of 2, 4, 6.')).toBeTruthy()
    expect(screen.queryByText('Add them: 12.')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Show first step/ }))
    expect(screen.getByText('Add them: 12.')).toBeTruthy()
    expect(screen.queryByText('Divide by 3.')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Next step/ }))
    expect(screen.getByText('Divide by 3.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Next step/ }))
    expect(screen.getByText('Done.')).toBeTruthy()
    expect(screen.queryByText('Answer')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Reveal answer/ }))
    expect(screen.getByText('Answer')).toBeTruthy()
    expect(screen.getByText('4').tagName).toBe('STRONG')
    expect(screen.queryByRole('button', { name: /step|Reveal/ })).toBeNull()
  })
})
