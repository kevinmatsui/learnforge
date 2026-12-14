// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { Recap } from './Recap'

afterEach(cleanup)

describe('Recap block', () => {
  it('lists every point with inline markdown', () => {
    render(<Recap block={{ type: 'recap', points: ['**Mean** is the average', 'Median is the middle', 'Mode is the most common'] }} />)
    expect(screen.getByRole('region', { name: 'Recap' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'What you learned' })).toBeTruthy()
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
    expect(screen.getByText('Mean').tagName).toBe('STRONG')
  })
})
