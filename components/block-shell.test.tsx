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
        feedback={{
          status: 'correct',
          title: 'Correct!',
          body: 'The median ignores extreme values.',
        }}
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

  it('renders the live region before any feedback, without hiding it', () => {
    const { rerender } = render(
      <BlockShell type="mcq" feedback={null}>
        <p>Options here</p>
      </BlockShell>,
    )
    const status = screen.getByRole('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.textContent).toBe('')
    // No display:none / visibility utilities and not hidden from the accessibility tree.
    expect(status.className).not.toMatch(/(^|\s|:)(hidden|invisible|sr-only)(\s|$)/)
    expect(status.hasAttribute('hidden')).toBe(false)
    expect(status.getAttribute('aria-hidden')).toBeNull()
    expect(window.getComputedStyle(status).display).not.toBe('none')

    rerender(
      <BlockShell type="mcq" feedback={{ status: 'incorrect', title: 'Not quite' }}>
        <p>Options here</p>
      </BlockShell>,
    )
    // Same node is updated in place, so the announcement fires.
    expect(screen.getByRole('status')).toBe(status)
    expect(status.textContent).toContain('Not quite')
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
