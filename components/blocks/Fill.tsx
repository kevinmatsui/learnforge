'use client'

import { useId, useRef, useState } from 'react'

import { BlockShell, type BlockFeedbackData } from '@/components/block-shell'
import { InlineMarkdown, Markdown } from '@/components/markdown'
import { gradeFill } from '@/lib/blocks'
import type { FillBlock } from '@/lib/content/schema'
import { cn } from '@/lib/utils'

import { Explain, HintPanel, QuestionActions, useAttempts, type GradedBlockProps } from './shared'

/** Fill in the blank(s): each `___` in the prompt becomes a text input. Case-insensitive. */
export function Fill({ block, onResult, position, className, maxAttempts }: GradedBlockProps<FillBlock>) {
  const id = useId()
  const { state, resolved, submit, retry, hint, reveal } = useAttempts(onResult, maxAttempts)
  const [values, setValues] = useState<string[]>(() => block.blanks.map(() => ''))
  const inputs = useRef<(HTMLInputElement | null)[]>([])
  const grade = gradeFill(block.blanks, values)
  const graded = state.status !== 'answering'
  const n = block.blanks.length
  const allFilled = values.every((v) => v.trim() !== '')

  const check = () => {
    if (!allFilled || state.status !== 'answering') return
    submit(grade.correct)
  }
  const tryAgain = () => {
    retry()
    const firstWrong = grade.perBlank.findIndex((ok) => !ok)
    requestAnimationFrame(() => inputs.current[firstWrong === -1 ? 0 : firstWrong]?.focus())
  }

  const setValue = (i: number, v: string) => {
    // Editing after a wrong answer starts the next attempt.
    if (state.status === 'retry') retry()
    setValues((vals) => vals.map((x, j) => (j === i ? v : x)))
  }

  const blank = (i: number) => {
    if (i >= n) return '___'
    const longest = Math.max(...block.blanks[i]!.map((a) => a.length))
    const ok = grade.perBlank[i]
    const showMark = graded
    return (
      <span key={`b${i}`} className="inline-flex max-w-full flex-wrap items-baseline gap-x-1.5 align-baseline">
        <input
          ref={(el) => {
            inputs.current[i] = el
          }}
          id={`${id}-${i}`}
          type="text"
          inputMode="text"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-label={n > 1 ? `Blank ${i + 1} of ${n}` : 'Your answer'}
          aria-invalid={showMark && !ok ? true : undefined}
          value={values[i]}
          disabled={resolved}
          onChange={(e) => setValue(i, e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            if (i < n - 1 && !values[i + 1]?.trim()) inputs.current[i + 1]?.focus()
            else check()
          }}
          size={Math.min(Math.max(longest, 4) + 2, 24)}
          className={cn(
            'mx-0.5 inline-block h-9 max-w-full min-w-0 rounded-lg border-2 border-input bg-background px-2.5 text-center font-medium text-foreground shadow-none transition-[border-color,background-color,box-shadow] outline-none',
            'placeholder:text-muted-foreground/50 focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/40',
            showMark && ok && 'border-success bg-success-soft text-success-foreground disabled:opacity-100',
            showMark && !ok && 'border-danger/60 bg-danger-soft',
            resolved && 'cursor-default',
          )}
        />
        {state.status === 'revealed' && !ok && (
          <span className="text-sm font-semibold text-success-foreground">
            <span className="sr-only">Correct answer: </span>
            <span aria-hidden>→ </span>
            {block.blanks[i]![0]}
          </span>
        )}
      </span>
    )
  }

  let feedback: BlockFeedbackData | null = null
  if (state.status === 'correct') {
    feedback = { status: 'correct', title: 'Correct!', body: <Explain text={block.explain} /> }
  } else if (state.status === 'revealed') {
    feedback = { status: 'incorrect', title: 'Not this time', body: <Explain text={block.explain} /> }
  } else if (state.status === 'retry') {
    const wrong = grade.perBlank.filter((ok) => !ok).length
    feedback = {
      status: 'incorrect',
      title: 'Not quite',
      body: n > 1 ? `${wrong} of ${n} blanks ${wrong === 1 ? "isn't" : "aren't"} right yet. Edit and check again.` : 'Edit your answer and check again.',
    }
  }

  // Accepted alternatives, shown once resolved when there is more than one.
  const alternatives = resolved
    ? block.blanks.map((acc) => acc.filter((a, j) => acc.findIndex((b) => b.toLowerCase() === a.toLowerCase()) === j))
    : []

  return (
    <BlockShell
      type="fill"
      position={position}
      className={className}
      feedback={feedback}
      footer={
        <QuestionActions
          state={state}
          canCheck={allFilled}
          onCheck={check}
          onRetry={tryAgain}
          onReveal={reveal}
          hint={block.hint}
          onHint={hint}
        />
      }
    >
      <Markdown source={block.prompt} blank={blank} className="text-base leading-[2.4] sm:text-lg sm:leading-[2.4]" />
      {alternatives.some((a) => a.length > 1) && (
        <p className="mt-3 text-sm text-muted-foreground">
          Also accepted:{' '}
          {alternatives
            .map((a) => a.slice(1))
            .flat()
            .map((a, i, all) => (
              <span key={i}>
                <InlineMarkdown source={`“${a}”`} />
                {i < all.length - 1 ? ', ' : ''}
              </span>
            ))}
        </p>
      )}
      <HintPanel hint={block.hint} show={state.usedHint} />
    </BlockShell>
  )
}
