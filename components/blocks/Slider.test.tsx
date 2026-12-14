// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { SliderBlock } from '@/lib/content/schema'

import { Slider } from './Slider'

afterEach(cleanup)

const block: SliderBlock = {
  type: 'slider',
  prompt: 'Explore F = 9C/5 + 32.',
  var: { name: 'C', min: -40, max: 100, step: 5, initial: 20 },
  expr: '9 * C / 5 + 32',
  outputLabel: 'Fahrenheit',
  unit: '°F',
}

const output = () => screen.getByTestId('slider-output').textContent

describe('Slider block', () => {
  it('computes the output live from the whitelisted expression, without eval', () => {
    const evalSpy = vi.spyOn(globalThis, 'eval')
    const fnSpy = vi.spyOn(globalThis, 'Function')
    const onResult = vi.fn()
    render(<Slider block={block} onResult={onResult} />)
    expect(output()).toBe('68°F')
    const slider = screen.getByRole('slider')
    expect(slider.getAttribute('aria-valuetext')).toBe('C = 20; Fahrenheit: 68°F')

    fireEvent.change(slider, { target: { value: '100' } })
    expect(output()).toBe('212°F')
    fireEvent.change(slider, { target: { value: '-40' } })
    expect(output()).toBe('−40°F')
    expect(onResult).toHaveBeenCalledTimes(1)
    expect(onResult).toHaveBeenCalledWith({ correct: true, attempts: 1, usedHint: false })
    expect(evalSpy).not.toHaveBeenCalled()
    expect(fnSpy).not.toHaveBeenCalled()
  })

  it('steps with the − / + buttons and clamps to the range', () => {
    render(<Slider block={{ ...block, var: { ...block.var, initial: 95 } }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Increase C' }))
    expect(output()).toBe('212°F')
    expect((screen.getByRole('button', { name: 'Increase C' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Decrease C' }))
    expect(output()).toBe('203°F')
  })

  it('snaps fractional steps without float noise', () => {
    render(<Slider block={{ ...block, var: { name: 'x', min: 0, max: 1, step: 0.1, initial: 0.1 }, expr: 'x', unit: '' }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Increase x' }))
    expect(output()).toBe('0.2')
  })

  it('shows a calm fallback when the expression cannot be parsed', () => {
    render(<Slider block={{ ...block, expr: 'alert(1)' }} />)
    expect(screen.getByRole('alert').textContent).toContain("can't run")
    expect(screen.queryByRole('slider')).toBeNull()
  })
})
