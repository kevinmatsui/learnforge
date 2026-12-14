'use client'

import { Check, Eye, Lightbulb, RotateCcw, X } from 'lucide-react'
import { useCallback, useEffect, useReducer, useRef } from 'react'
import type * as React from 'react'

import { BlockFeedback } from '@/components/block-shell'
import { InlineMarkdown, Markdown } from '@/components/markdown'
import { Button } from '@/components/ui/button'
import { attemptReducer, initialAttempts, isResolved, type AttemptState, type OnResult } from '@/lib/blocks'
import { cn } from '@/lib/utils'

export type { BlockResult, OnResult } from '@/lib/blocks'

/** Props every block renderer accepts. */
export interface BlockProps<B> {
  block: B
  /** Fired once, when a practice block resolves. */
  onResult?: OnResult
  /** "3 of 9" in the block eyebrow. */
  position?: string
  className?: string
}

/** Props for gradable blocks (mcq, multi, fill, order, match). */
export interface GradedBlockProps<B> extends BlockProps<B> {
  /** Wrong answers allowed before the answer is revealed. Default 2; the end-of-lesson check passes 1. */
  maxAttempts?: number
}

export const DEFAULT_MAX_ATTEMPTS = 2

/** Attempt lifecycle (lib/blocks attemptReducer) + reporting the result exactly once. */
export function useAttempts(onResult: OnResult | undefined, maxAttempts = DEFAULT_MAX_ATTEMPTS) {
  const [state, dispatch] = useReducer(attemptReducer, initialAttempts)
  const callback = useRef(onResult)
  useEffect(() => {
    callback.current = onResult
  }, [onResult])
  const reported = useRef(false)
  useEffect(() => {
    if (state.result && !reported.current) {
      reported.current = true
      callback.current?.(state.result)
    }
  }, [state.result])

  const submit = useCallback((correct: boolean) => dispatch({ type: 'submit', correct, maxAttempts }), [maxAttempts])
  const retry = useCallback(() => dispatch({ type: 'retry' }), [])
  const hint = useCallback(() => dispatch({ type: 'hint' }), [])
  const reveal = useCallback(() => dispatch({ type: 'reveal' }), [])
  return { state, resolved: isResolved(state), submit, retry, hint, reveal }
}

/**
 * Splits a prompt into the BlockShell title (short, single-paragraph prompts) or body Markdown (prompts with code,
 * lists or several paragraphs).
 */
export function promptParts(prompt: string): { title?: React.ReactNode; body?: React.ReactNode } {
  if (!prompt.includes('\n')) return { title: <InlineMarkdown source={prompt} /> }
  return { body: <Markdown source={prompt} className="mb-5" /> }
}

export function HintPanel({ hint, show }: { hint?: string; show: boolean }) {
  if (!hint || !show) return null
  return <BlockFeedback className="mt-5" status="hint" title="Hint" body={<InlineMarkdown source={hint} />} />
}

/** Check / Try again / Show answer / Show hint, depending on the attempt state. Nothing once resolved. */
export function QuestionActions({
  state,
  canCheck,
  onCheck,
  onRetry,
  onReveal,
  hint,
  onHint,
  checkLabel = 'Check',
}: {
  state: AttemptState
  canCheck: boolean
  onCheck: () => void
  onRetry: () => void
  onReveal: () => void
  hint?: string
  onHint: () => void
  checkLabel?: string
}) {
  if (isResolved(state)) return null
  const hintButton = hint && !state.usedHint && (
    <Button variant="ghost" size="lg" onClick={onHint} className="flex-1 text-warning-foreground hover:bg-warning-soft sm:flex-none">
      <Lightbulb aria-hidden />
      Show hint
    </Button>
  )
  if (state.status === 'retry')
    return (
      <>
        <Button size="lg" onClick={onRetry} className="basis-full sm:basis-auto">
          <RotateCcw aria-hidden />
          Try again
        </Button>
        {hintButton}
        <Button variant="ghost" size="lg" onClick={onReveal} className="flex-1 text-muted-foreground sm:flex-none">
          <Eye aria-hidden />
          Show answer
        </Button>
      </>
    )
  return (
    <>
      <Button size="lg" onClick={onCheck} disabled={!canCheck} className="basis-full sm:basis-auto">
        {checkLabel}
      </Button>
      {hintButton}
    </>
  )
}

export type RowMark = 'correct' | 'wrong' | 'missed' | 'eliminated' | null

const MARK_ROW: Record<Exclude<RowMark, null>, string> = {
  correct: 'border-success/50 bg-success-soft',
  wrong: 'border-danger/40 bg-danger-soft',
  eliminated: 'border-danger/30 bg-danger-soft/60',
  missed: 'border-dashed border-success/70',
}

/** Status icon at the end of a graded row. */
export function MarkIcon({ mark, className }: { mark: RowMark; className?: string }) {
  if (mark === 'correct' || mark === 'missed')
    return (
      <span
        className={cn(
          'grid size-6 shrink-0 place-items-center rounded-full',
          mark === 'correct' ? 'bg-success text-white dark:text-background' : 'border border-dashed border-success text-success-foreground',
          className,
        )}
      >
        <Check aria-hidden className="size-3.5" strokeWidth={3} />
      </span>
    )
  if (mark === 'wrong' || mark === 'eliminated')
    return (
      <span className={cn('grid size-6 shrink-0 place-items-center rounded-full bg-danger/90 text-white dark:text-background', className)}>
        <X aria-hidden className="size-3.5" strokeWidth={3} />
      </span>
    )
  return null
}

/** Screen-reader text for a mark. */
export const MARK_LABEL: Record<Exclude<RowMark, null>, string> = {
  correct: 'correct',
  wrong: 'incorrect',
  eliminated: 'incorrect',
  missed: 'correct answer you missed',
}

/** A selectable option row (radio or checkbox) used by mcq and multi. */
export function OptionRow({
  kind,
  name,
  index,
  label,
  checked,
  disabled,
  mark,
  note,
  onChange,
}: {
  kind: 'radio' | 'checkbox'
  name: string
  index: number
  label: string
  checked: boolean
  disabled: boolean
  mark: RowMark
  /** Per-option feedback shown under the label. */
  note?: React.ReactNode
  onChange: () => void
}) {
  const letter = String.fromCharCode(65 + index)
  return (
    <label
      data-mark={mark ?? undefined}
      className={cn(
        'group relative flex items-start gap-3 rounded-xl border bg-card px-3.5 py-3 text-left transition-[background-color,border-color,box-shadow] duration-150 ease-out sm:px-4',
        'has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
        !disabled && 'cursor-pointer hover:border-primary/40 hover:bg-accent/40',
        checked && !mark && 'border-primary bg-accent/60 shadow-card dark:bg-accent/40',
        mark && MARK_ROW[mark],
        disabled && !mark && 'opacity-60',
      )}
    >
      <input
        type={kind}
        name={name}
        value={index}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className={cn(
          'mt-px grid size-6 shrink-0 place-items-center border text-[11px] font-semibold transition-colors',
          kind === 'radio' ? 'rounded-full' : 'rounded-md',
          checked ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-background text-muted-foreground',
          mark === 'correct' && 'border-success bg-success text-white dark:text-background',
          (mark === 'wrong' || mark === 'eliminated') && 'border-danger bg-danger text-white dark:text-background',
        )}
      >
        {kind === 'checkbox' && checked ? <Check className="size-3.5" strokeWidth={3} /> : letter}
      </span>
      <span className="min-w-0 flex-1 pt-px leading-snug">
        <span className="break-words">
          <InlineMarkdown source={label} />
        </span>
        {mark && <span className="sr-only">{` (${MARK_LABEL[mark]})`}</span>}
        {note && <span className="mt-1.5 block animate-fade-up text-sm leading-relaxed text-foreground/80">{note}</span>}
      </span>
      <MarkIcon mark={mark} className="mt-px" />
    </label>
  )
}

/** The explanation shown with every resolved answer. */
export function Explain({ text, lead }: { text: string; lead?: React.ReactNode }) {
  return (
    <div className="space-y-2">
      {lead}
      <Markdown source={text} className="space-y-2" />
    </div>
  )
}
