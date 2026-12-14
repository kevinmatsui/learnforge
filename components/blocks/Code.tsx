'use client'

import { Loader2, Play, RotateCcw, TerminalSquare } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { BlockShell, type BlockFeedbackData } from '@/components/block-shell'
import { Markdown } from '@/components/markdown'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { normalizeOutput, outputMatches } from '@/lib/blocks'
import { runInSandbox, type RunResult } from '@/lib/code-runner'
import type { CodeBlock } from '@/lib/content/schema'
import { cn } from '@/lib/utils'

import { CodeEditor } from './code-editor'
import { useAttempts, type GradedBlockProps } from './shared'

type RunState = { status: 'idle' } | { status: 'running' } | { status: 'done'; result: RunResult; output: string }

/**
 * Editable JavaScript, run in a sandboxed iframe (lib/code-runner: sandbox="allow-scripts", no same-origin, worker,
 * 2 s timeout). console output is compared with `expectedOutput`. The block stays editable after it resolves;
 * the result is reported once (first matching run, or after `maxAttempts` non-matching runs).
 */
export function Code({ block, onResult, position, className, maxAttempts = 2 }: GradedBlockProps<CodeBlock>) {
  const [code, setCode] = useState(block.starter)
  const [run, setRun] = useState<RunState>({ status: 'idle' })
  const [runs, setRuns] = useState(0)
  const { state, submit, retry } = useAttempts(onResult, maxAttempts)
  const stateRef = useRef(state)
  useEffect(() => {
    stateRef.current = state
  }, [state])
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const execute = async () => {
    if (run.status === 'running') return
    setRun({ status: 'running' })
    const result = await runInSandbox(code)
    if (!mounted.current) return
    const output = result.lines.join('\n')
    const matches = !result.error && !result.timedOut && outputMatches(output, block.expectedOutput)
    setRun({ status: 'done', result, output })
    setRuns((r) => r + 1)
    if (stateRef.current.status === 'retry') retry()
    submit(matches)
  }

  const reset = () => {
    setCode(block.starter)
    setRun({ status: 'idle' })
  }

  const matches = run.status === 'done' && !run.result.error && !run.result.timedOut && outputMatches(run.output, block.expectedOutput)

  let feedback: BlockFeedbackData | null = null
  if (run.status === 'done') {
    if (matches) feedback = { status: 'correct', title: 'Output matches!', body: runs > 1 ? `Nice debugging: solved in ${runs} runs.` : 'Exactly what we expected.' }
    else if (run.result.timedOut)
      feedback = { status: 'incorrect', title: 'Your code took too long', body: 'It was stopped after 2 seconds. Is there a loop that never ends?' }
    else if (run.result.error) feedback = { status: 'incorrect', title: 'Your code hit an error', body: 'Read the error in the output, fix the line it points to, and run again.' }
    else feedback = { status: 'incorrect', title: 'Not the expected output yet', body: <ExpectedVsActual expected={block.expectedOutput} actual={run.output} /> }
  }

  return (
    <BlockShell
      type="code"
      position={position}
      className={className}
      feedback={feedback}
      footer={
        <>
          <Button size="lg" onClick={execute} disabled={run.status === 'running'} className="flex-1 sm:flex-none">
            {run.status === 'running' ? <Loader2 aria-hidden className="animate-spin" /> : <Play aria-hidden />}
            {run.status === 'running' ? 'Running…' : runs ? 'Run again' : 'Run code'}
          </Button>
          <span className="hidden text-xs text-muted-foreground pointer-fine:inline">
            or <kbd className="rounded border bg-secondary px-1.5 py-0.5 font-mono text-[11px]">Ctrl/⌘</kbd>
            {' + '}
            <kbd className="rounded border bg-secondary px-1.5 py-0.5 font-mono text-[11px]">Enter</kbd>
          </span>
          {state.result && !state.result.correct && !matches && (
            <span className="text-sm text-muted-foreground sm:ml-auto">You can keep trying, or continue.</span>
          )}
        </>
      }
    >
      <Markdown source={block.prompt} className="mb-5" />

      <div className="overflow-hidden rounded-xl border bg-secondary/30 dark:bg-black/20">
        <div className="flex items-center justify-between gap-2 border-b bg-secondary/60 py-1 pr-1 pl-3.5">
          <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">JavaScript</span>
          <IconButton
            label="Reset code"
            icon={<RotateCcw aria-hidden />}
            size="sm"
            disabled={code === block.starter}
            onClick={reset}
          />
        </div>
        <CodeEditor value={code} onChange={setCode} onRun={execute} label="Code editor" className="max-h-[28rem] overflow-auto" />
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border">
        <div className="flex items-center gap-2 border-b bg-secondary/60 px-3.5 py-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          <TerminalSquare aria-hidden className="size-3.5" />
          Output
        </div>
        <div
          data-testid="code-output"
          aria-live="polite"
          aria-busy={run.status === 'running'}
          className="min-h-16 bg-card px-4 py-3 font-mono text-sm leading-relaxed"
        >
          {run.status === 'idle' && <p className="font-sans text-muted-foreground">Run the code to see what it prints.</p>}
          {run.status === 'running' && <p className="font-sans text-muted-foreground">Running in a sandbox…</p>}
          {run.status === 'done' && (
            <>
              {run.result.lines.length === 0 && !run.result.error && !run.result.timedOut && (
                <p className="font-sans text-muted-foreground">Nothing was printed. Use console.log(…) to print a value.</p>
              )}
              {run.result.lines.map((line, i) => (
                <pre key={i} className="whitespace-pre-wrap break-words">
                  {line === '' ? ' ' : line}
                </pre>
              ))}
              {run.result.error && <pre className="whitespace-pre-wrap break-words text-danger-foreground">{run.result.error}</pre>}
              {run.result.timedOut && (
                <p className="font-sans text-danger-foreground">Stopped: the code ran for more than 2 seconds.</p>
              )}
            </>
          )}
        </div>
      </div>
    </BlockShell>
  )
}

/** Expected output next to the learner's, with differing lines highlighted. */
function ExpectedVsActual({ expected, actual }: { expected: string; actual: string }) {
  const exp = normalizeOutput(expected).split('\n')
  const act = normalizeOutput(actual).split('\n')
  return (
    <div className="mt-1 grid gap-3 sm:grid-cols-2">
      <OutputColumn title="Expected" lines={exp} other={act} />
      <OutputColumn title="Yours" lines={act} other={exp} mark />
    </div>
  )
}

function OutputColumn({ title, lines, other, mark = false }: { title: string; lines: string[]; other: string[]; mark?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</p>
      <div className="rounded-lg border bg-card px-3 py-2 font-mono text-[13px] leading-relaxed">
        {lines.map((l, i) => (
          <pre key={i} className={cn('whitespace-pre-wrap break-words', mark && l !== other[i] && 'rounded bg-danger-soft px-1 -mx-1')}>
            {l === '' ? ' ' : l}
          </pre>
        ))}
      </div>
    </div>
  )
}
