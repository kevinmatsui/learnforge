// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'

import { cleanError, RUNNER_HTML, runInSandbox, SANDBOX } from './index'

afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const frame = () => document.querySelector('iframe') as HTMLIFrameElement

/** Simulates a message from `source` to the parent window. */
function fromFrame(source: Window | null, data: unknown) {
  window.dispatchEvent(new MessageEvent('message', { data, source }))
}

describe('runInSandbox', () => {
  it('creates a sandboxed frame with scripts only (no same-origin)', () => {
    void runInSandbox('console.log(1)')
    const f = frame()
    expect(f.getAttribute('sandbox')).toBe('allow-scripts')
    expect(SANDBOX).toBe('allow-scripts')
    expect(f.getAttribute('sandbox')).not.toMatch(/same-origin|top-navigation|popups|forms|modals/)
    expect(f.srcdoc).toBe(RUNNER_HTML)
    expect(f.getAttribute('aria-hidden')).toBe('true')
  })

  it('never interpolates the code into the frame document', () => {
    void runInSandbox('console.log("UNIQUE_MARKER_123")')
    expect(frame().srcdoc).not.toContain('UNIQUE_MARKER_123')
  })

  it('the runner document blocks the network and uses no eval / Function', () => {
    expect(RUNNER_HTML).toContain("default-src 'none'")
    expect(RUNNER_HTML).not.toMatch(/\beval\s*\(|new\s+Function|Function\s*\(/)
    expect(RUNNER_HTML).toContain('new Worker(')
  })

  it('sends the code once the frame is ready and resolves with its result', async () => {
    const p = runInSandbox('console.log(1 + 1)')
    const f = frame()
    const post = vi.spyOn(f.contentWindow!, 'postMessage')
    fromFrame(f.contentWindow, { type: 'lf-ready' })
    expect(post).toHaveBeenCalledTimes(1)
    const [msg, target] = post.mock.calls[0]! as unknown as [{ type: string; id: string; code: string }, string]
    expect(msg).toMatchObject({ type: 'lf-run', code: 'console.log(1 + 1)', timeoutMs: 2000 })
    expect(target).toBe('*')
    fromFrame(f.contentWindow, { type: 'lf-result', id: msg.id, lines: ['2'], timedOut: false })
    await expect(p).resolves.toEqual({ lines: ['2'], error: undefined, timedOut: false })
    expect(frame()).toBeNull() // cleaned up
  })

  it('ignores messages from any other window', async () => {
    const p = runInSandbox('x')
    const f = frame()
    const post = vi.spyOn(f.contentWindow!, 'postMessage')
    fromFrame(window, { type: 'lf-ready' })
    fromFrame(null, { type: 'lf-result', id: 'run-1', lines: ['spoofed'] })
    expect(post).not.toHaveBeenCalled()
    fromFrame(f.contentWindow, { type: 'lf-ready' })
    const id = (post.mock.calls[0]![0] as { id: string }).id
    fromFrame(f.contentWindow, { type: 'lf-result', id: 'other', lines: ['wrong id'] })
    fromFrame(f.contentWindow, { type: 'lf-result', id, lines: ['ok'], error: 'ReferenceError: y is not defined' })
    await expect(p).resolves.toEqual({ lines: ['ok'], error: 'ReferenceError: y is not defined', timedOut: false })
  })

  it('times out and removes the frame if it never answers', async () => {
    vi.useFakeTimers()
    const p = runInSandbox('while (true) {}', { timeoutMs: 2000 })
    expect(frame()).not.toBeNull()
    vi.advanceTimersByTime(5000)
    await expect(p).resolves.toEqual({ lines: [], timedOut: true })
    expect(frame()).toBeNull()
  })

  it('sanitises the shape of the result', async () => {
    const p = runInSandbox('x')
    const f = frame()
    const post = vi.spyOn(f.contentWindow!, 'postMessage')
    fromFrame(f.contentWindow, { type: 'lf-ready' })
    const id = (post.mock.calls[0]![0] as { id: string }).id
    fromFrame(f.contentWindow, { type: 'lf-result', id, lines: [{ toString: () => 'obj' }, 3], error: 42, timedOut: 'yes' })
    await expect(p).resolves.toEqual({ lines: ['obj', '3'], error: undefined, timedOut: false })
  })
})

describe('cleanError', () => {
  it('drops engine plumbing', () => {
    expect(
      cleanError("SyntaxError: Failed to execute 'importScripts' on 'WorkerGlobalScope': Unexpected identifier 'error'"),
    ).toBe("SyntaxError: Unexpected identifier 'error'")
    expect(cleanError('Uncaught TypeError: x')).toBe('TypeError: x')
  })
})
