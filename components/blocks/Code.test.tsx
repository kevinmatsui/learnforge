// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { RunResult } from '@/lib/code-runner'
import type { CodeBlock } from '@/lib/content/schema'

const runner = vi.hoisted(() => ({ runInSandbox: vi.fn<(code: string) => Promise<RunResult>>() }))
vi.mock('@/lib/code-runner', () => runner)
// The real editor lazy-loads CodeMirror; its textarea fallback is the same contract.
vi.mock('./code-editor', () => ({
  CodeEditor: ({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) => (
    <textarea aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}))

import { Code } from './Code'

const block: CodeBlock = {
  type: 'code',
  language: 'js',
  prompt: 'Change the rule to `4 * x - 1` and run it.',
  starter: 'const f = (x) => 2 * x + 3\nfor (const x of [0, 1]) console.log(f(x))',
  expectedOutput: '-1\n3',
}

beforeEach(() => runner.runInSandbox.mockReset())
afterEach(cleanup)

const run = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /Run/ }))
  })
}
const editor = () => screen.getByRole('textbox', { name: 'Code editor' }) as HTMLTextAreaElement

describe('Code block', () => {
  it('runs the edited code in the sandbox and reports a matching output', async () => {
    const onResult = vi.fn()
    runner.runInSandbox.mockResolvedValue({ lines: ['-1', '3'], timedOut: false })
    render(<Code block={block} onResult={onResult} />)
    expect(screen.getByText('Run the code to see what it prints.')).toBeTruthy()
    fireEvent.change(editor(), { target: { value: 'console.log(-1); console.log(3)' } })
    await run()
    expect(runner.runInSandbox).toHaveBeenCalledWith('console.log(-1); console.log(3)')
    expect(screen.getByTestId('code-output').textContent).toBe('-13')
    expect(screen.getByRole('status').textContent).toContain('Output matches!')
    expect(onResult).toHaveBeenCalledWith({ correct: true, attempts: 1, usedHint: false })
  })

  it('shows expected vs actual on a mismatch and resolves after max attempts, staying editable', async () => {
    const onResult = vi.fn()
    runner.runInSandbox.mockResolvedValue({ lines: ['3', '5'], timedOut: false })
    render(<Code block={block} onResult={onResult} />)
    await run()
    const status = screen.getByRole('status').textContent
    expect(status).toContain('Not the expected output yet')
    expect(status).toContain('Expected')
    expect(status).toContain('Yours')
    expect(onResult).not.toHaveBeenCalled()
    await run()
    expect(onResult).toHaveBeenCalledWith({ correct: false, attempts: 2, usedHint: false })
    // Still runnable; a later match updates the feedback but doesn't report again.
    runner.runInSandbox.mockResolvedValue({ lines: ['-1', '3'], timedOut: false })
    await run()
    expect(screen.getByRole('status').textContent).toContain('Output matches!')
    expect(onResult).toHaveBeenCalledTimes(1)
  })

  it('explains timeouts and runtime errors', async () => {
    runner.runInSandbox.mockResolvedValueOnce({ lines: [], timedOut: true })
    render(<Code block={block} />)
    await run()
    expect(screen.getByRole('status').textContent).toContain('took too long')
    expect(screen.getByTestId('code-output').textContent).toContain('more than 2 seconds')

    runner.runInSandbox.mockResolvedValueOnce({ lines: ['partial'], error: 'ReferenceError: y is not defined', timedOut: false })
    await run()
    expect(screen.getByRole('status').textContent).toContain('hit an error')
    expect(screen.getByTestId('code-output').textContent).toContain('ReferenceError: y is not defined')
  })

  it('resets to the starter code', () => {
    render(<Code block={block} />)
    const reset = screen.getByRole('button', { name: 'Reset code' }) as HTMLButtonElement
    expect(reset.disabled).toBe(true)
    fireEvent.change(editor(), { target: { value: 'oops' } })
    fireEvent.click(reset)
    expect(editor().value).toBe(block.starter)
  })
})
