// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { Callout } from './Callout'

afterEach(cleanup)

describe('Callout block', () => {
  it.each([
    ['tip', 'Tip'],
    ['warning', 'Watch out'],
    ['key', 'Key idea'],
  ] as const)('labels the %s variant', (variant, label) => {
    const { container } = render(<Callout block={{ type: 'callout', variant, md: 'Use the **median** here.' }} />)
    expect(screen.getByRole('region', { name: label })).toBeTruthy()
    expect(container.querySelector(`[data-variant="${variant}"]`)).toBeTruthy()
    expect(screen.getByText('median').tagName).toBe('STRONG')
  })
})
