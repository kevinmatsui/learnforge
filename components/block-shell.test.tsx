// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { BLOCK_META, BLOCK_TYPES } from '@/lib/design/blocks'

import { BlockShell } from './block-shell'

afterEach(cleanup)

describe('BlockShell', () => {
  it('labels the section by block type for every block type', () => {
    for (const type of BLOCK_TYPES) {
      render(
        <BlockShell type={type}>
          <p>body</p>
        </BlockShell>,
      )
      expect(screen.getByRole('region', { name: BLOCK_META[type].label })).toBeTruthy()
      cleanup()
    }
  })

  it('renders title, position, footer and feedback in a live region', () => {
    render(
      <BlockShell
        type="mcq"
        title="Which measure resists outliers?"
        position="3 of 8"
        feedback={{ status: 'correct', title: 'Correct!', body: 'The median ignores extreme values.' }}
        footer={<button>Continue</button>}
      >
        <p>Options here</p>
      </BlockShell>,
    )
    expect(screen.getByRole('heading', { name: 'Which measure resists outliers?' })).toBeTruthy()
    expect(screen.getByText('3 of 8')).toBeTruthy()
    const status = screen.getByRole('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.textContent).toContain('Correct!')
    expect(status.querySelector('[data-status="correct"]')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy()
  })

  it('accepts a label override and unknown block types', () => {
    render(
      <BlockShell type="callout" label="Watch out">
        x
      </BlockShell>,
    )
    expect(screen.getByRole('region', { name: 'Watch out' })).toBeTruthy()
    cleanup()
    render(<BlockShell type="future-thing">x</BlockShell>)
    expect(screen.getByRole('region', { name: 'Lesson' })).toBeTruthy()
  })
})
