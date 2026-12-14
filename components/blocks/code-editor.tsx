'use client'

import { useEffect, useRef, useState } from 'react'

import { cn } from '@/lib/utils'

interface CodeEditorProps {
  value: string
  onChange: (value: string) => void
  /** Ctrl/Cmd+Enter. */
  onRun: () => void
  label: string
  className?: string
}

/**
 * CodeMirror 6 editor for `code` blocks, lazy-loaded on mount. Until it loads (or if it fails to), a plain textarea
 * with the same value is fully usable, so the block never waits on the editor bundle. Tab is left to move focus
 * (no keyboard trap); Ctrl/Cmd+Enter runs the code. Syntax colours come from CSS variables, so both themes work.
 */
export function CodeEditor({ value, onChange, onRun, label, className }: CodeEditorProps) {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<import('@codemirror/view').EditorView | null>(null)
  const [ready, setReady] = useState(false)
  const latest = useRef({ value, onChange, onRun })
  useEffect(() => {
    latest.current = { value, onChange, onRun }
  })

  useEffect(() => {
    let destroyed = false
    Promise.all([
      import('@codemirror/view'),
      import('@codemirror/state'),
      import('@codemirror/commands'),
      import('@codemirror/lang-javascript'),
      import('@codemirror/language'),
      import('@lezer/highlight'),
    ])
      .then(([v, s, cmd, js, lang, hl]) => {
        if (destroyed || !host.current) return
        const t = hl.tags
        const highlight = lang.HighlightStyle.define([
          { tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.operatorKeyword], color: 'var(--cm-keyword)' },
          { tag: [t.string, t.special(t.string), t.regexp], color: 'var(--cm-string)' },
          { tag: [t.number, t.bool, t.null, t.atom], color: 'var(--cm-number)' },
          { tag: [t.comment, t.lineComment, t.blockComment], color: 'var(--cm-comment)', fontStyle: 'italic' },
          { tag: [t.function(t.variableName), t.function(t.propertyName)], color: 'var(--cm-function)' },
          { tag: [t.propertyName], color: 'var(--cm-property)' },
          { tag: [t.definition(t.variableName)], color: 'var(--cm-definition)' },
          { tag: [t.operator, t.punctuation, t.bracket], color: 'var(--cm-punctuation)' },
        ])
        const theme = v.EditorView.theme({
          '&': { fontSize: '14px', backgroundColor: 'transparent', color: 'var(--foreground)' },
          '&.cm-focused': { outline: 'none' },
          '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '1.65', padding: '10px 0' },
          '.cm-content': { caretColor: 'var(--foreground)' },
          '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--foreground)', borderLeftWidth: '2px' },
          '.cm-gutters': { backgroundColor: 'transparent', color: 'var(--muted-foreground)', border: 'none' },
          '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 14px', minWidth: '2.5em', opacity: '0.7' },
          '.cm-activeLine': { backgroundColor: 'color-mix(in oklch, var(--primary) 6%, transparent)' },
          '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--foreground)' },
          '.cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, ::selection':
            { backgroundColor: 'color-mix(in oklch, var(--primary) 28%, transparent) !important' },
          '.cm-matchingBracket': { backgroundColor: 'color-mix(in oklch, var(--primary) 18%, transparent)', outline: 'none' },
        })
        const state = s.EditorState.create({
          doc: latest.current.value,
          extensions: [
            v.lineNumbers(),
            v.highlightActiveLine(),
            v.highlightActiveLineGutter(),
            v.drawSelection(),
            cmd.history(),
            lang.indentOnInput(),
            lang.bracketMatching(),
            lang.syntaxHighlighting(highlight),
            js.javascript(),
            s.EditorState.tabSize.of(2),
            v.keymap.of([
              {
                key: 'Mod-Enter',
                run: () => {
                  latest.current.onRun()
                  return true
                },
              },
              ...cmd.defaultKeymap,
              ...cmd.historyKeymap,
            ]),
            v.EditorView.contentAttributes.of({ 'aria-label': label, 'aria-multiline': 'true' }),
            v.EditorView.updateListener.of((u) => {
              if (u.docChanged) latest.current.onChange(u.state.doc.toString())
            }),
            theme,
          ],
        })
        view.current = new v.EditorView({ state, parent: host.current })
        setReady(true)
      })
      .catch(() => {
        // Stay on the textarea fallback.
      })
    return () => {
      destroyed = true
      view.current?.destroy()
      view.current = null
    }
  }, [label])

  // External changes (Reset) flow into the editor.
  useEffect(() => {
    const v = view.current
    if (v && v.state.doc.toString() !== value) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } })
  }, [value])

  return (
    <div
      className={cn(
        'relative',
        // Token colours, light then dark (AA on the editor surface).
        '[--cm-comment:oklch(0.55_0.02_286)] [--cm-definition:oklch(0.45_0.12_250)] [--cm-function:oklch(0.48_0.17_277)] [--cm-keyword:oklch(0.5_0.2_330)] [--cm-number:oklch(0.52_0.13_160)] [--cm-property:oklch(0.45_0.1_220)] [--cm-punctuation:oklch(0.5_0.01_286)] [--cm-string:oklch(0.5_0.13_60)]',
        'dark:[--cm-comment:oklch(0.68_0.02_286)] dark:[--cm-definition:oklch(0.82_0.09_230)] dark:[--cm-function:oklch(0.8_0.12_277)] dark:[--cm-keyword:oklch(0.78_0.14_330)] dark:[--cm-number:oklch(0.82_0.12_160)] dark:[--cm-property:oklch(0.82_0.08_220)] dark:[--cm-punctuation:oklch(0.75_0.01_286)] dark:[--cm-string:oklch(0.84_0.11_80)]',
        className,
      )}
    >
      <div ref={host} hidden={!ready} data-testid="code-editor" />
      {!ready && (
        <textarea
          aria-label={label}
          value={value}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              onRun()
            }
          }}
          rows={Math.min(Math.max(value.split('\n').length, 4), 18)}
          className="block w-full resize-y bg-transparent py-2.5 pr-3 pl-[3.25rem] font-mono text-sm leading-[1.65] outline-none"
        />
      )}
    </div>
  )
}
