// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { Text } from './Text'

afterEach(cleanup)

describe('Text block', () => {
  it('renders sanitized markdown inside a BlockShell', () => {
    const { container } = render(
      <Text block={{ type: 'text', md: 'Data is **categorical** or *numerical*.\n\n- one\n- two\n\n<script>alert(1)</script>' }} position="1 of 5" />,
    )
    expect(screen.getByRole('region', { name: 'Read' })).toBeTruthy()
    expect(screen.getByText('categorical').tagName).toBe('STRONG')
    expect(container.querySelectorAll('li')).toHaveLength(2)
    expect(container.querySelector('script')).toBeNull()
    expect(container.textContent).toContain('<script>alert(1)</script>')
    expect(screen.getByText('1 of 5')).toBeTruthy()
  })
})
