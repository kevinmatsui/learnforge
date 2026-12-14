// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mermaid = vi.hoisted(() => ({ initialize: vi.fn(), render: vi.fn() }))
vi.mock('mermaid', () => ({ default: mermaid }))

import { Diagram } from './Diagram'

const block = { type: 'diagram' as const, mermaid: 'flowchart LR\n  A --> B', caption: 'From **A** to B.' }

beforeEach(() => {
  mermaid.initialize.mockReset()
  mermaid.render.mockReset()
})
afterEach(cleanup)

describe('Diagram block', () => {
  it('shows a loading state, then the sanitized SVG with its caption', async () => {
    mermaid.render.mockResolvedValue({
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 50" onload="alert(1)"><script>alert(1)</script><text>A</text></svg>',
    })
    render(<Diagram block={block} />)
    expect(screen.getByRole('status', { name: 'Loading diagram' })).toBeTruthy()
    const img = await screen.findByRole('img', { name: 'Diagram: From **A** to B.' })
    expect(img.querySelector('svg')).toBeTruthy()
    expect(img.innerHTML).not.toMatch(/script|onload/)
    expect(screen.getByText('A', { selector: 'strong' })).toBeTruthy() // caption markdown
    expect(mermaid.render).toHaveBeenCalledWith(expect.stringMatching(/^lf-mermaid-\d+$/), block.mermaid)
    const config = mermaid.initialize.mock.calls[0]![0]
    expect(config.securityLevel).toBe('strict')
    expect(config.startOnLoad).toBe(false)
  })

  it('themes the diagram from the nearest forced theme', async () => {
    mermaid.render.mockResolvedValue({ svg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' })
    render(
      <div className="dark">
        <Diagram block={block} />
      </div>,
    )
    await screen.findByTestId('diagram-svg')
    expect(mermaid.initialize.mock.calls[0]![0].darkMode).toBe(true)
  })

  it('falls back to the caption and source when Mermaid fails, and can retry', async () => {
    mermaid.render.mockRejectedValueOnce(new Error('Parse error on line 2'))
    render(<Diagram block={block} />)
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain("couldn't be drawn")
    expect(alert.textContent).toContain('flowchart LR')
    expect(screen.getByText(/to B\./)).toBeTruthy()

    mermaid.render.mockResolvedValueOnce({ svg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' })
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(screen.getByTestId('diagram-svg')).toBeTruthy())
  })
})
