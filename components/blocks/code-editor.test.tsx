// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { CodeEditor } from './code-editor'

afterEach(cleanup)

describe('CodeEditor', () => {
  it('is usable as a textarea before CodeMirror loads; Ctrl/Cmd+Enter runs', () => {
    const onChange = vi.fn()
    const onRun = vi.fn()
    render(<CodeEditor value={'console.log(1)'} onChange={onChange} onRun={onRun} label="Code editor" />)
    const ta = screen.getByRole('textbox', { name: 'Code editor' })
    fireEvent.change(ta, { target: { value: 'console.log(2)' } })
    expect(onChange).toHaveBeenCalledWith('console.log(2)')
    fireEvent.keyDown(ta, { key: 'Enter', ctrlKey: true })
    fireEvent.keyDown(ta, { key: 'Enter', metaKey: true })
    expect(onRun).toHaveBeenCalledTimes(2)
    fireEvent.keyDown(ta, { key: 'Enter' })
    expect(onRun).toHaveBeenCalledTimes(2)
  })
})
