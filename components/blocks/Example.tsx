'use client'

import { ChevronRight, Flag } from 'lucide-react'
import { useState } from 'react'

import { BlockShell } from '@/components/block-shell'
import { InlineMarkdown, Markdown } from '@/components/markdown'
import { Button } from '@/components/ui/button'
import type { ExampleBlock } from '@/lib/content/schema'

import type { BlockProps } from './shared'

/** Worked example: the problem, then steps revealed one at a time, then the answer. */
export function Example({ block, position, className }: BlockProps<ExampleBlock>) {
  const [shown, setShown] = useState(0)
  const total = block.steps.length
  const answerShown = shown > total
  const next = () => setShown((n) => Math.min(n + 1, total + 1))

  return (
    <BlockShell
      type="example"
      position={position}
      className={className}
      footer={
        !answerShown && (
          <>
            <Button size="lg" variant={shown === 0 ? 'default' : 'secondary'} onClick={next} className="flex-1 sm:flex-none">
              {shown < total ? (
                <>
                  {shown === 0 ? 'Show first step' : 'Next step'}
                  <ChevronRight aria-hidden />
                </>
              ) : (
                <>
                  <Flag aria-hidden />
                  Reveal answer
                </>
              )}
            </Button>
            <span className="text-sm text-muted-foreground tabular-nums" aria-hidden>
              {Math.min(shown, total)} of {total} steps
            </span>
          </>
        )
      }
    >
      <div className="rounded-xl border bg-secondary/40 p-4 sm:p-5">
        <p className="mb-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Problem</p>
        <Markdown source={block.problem} />
      </div>

      <ol aria-live="polite" className="mt-5 space-y-0">
        {block.steps.slice(0, shown).map((step, i) => (
          <li key={i} className="relative flex animate-fade-up gap-3.5 pb-4 last:pb-0">
            {/* Connector line between step numbers. */}
            {i < shown - 1 && <span aria-hidden className="absolute top-8 bottom-1 left-3.5 w-px bg-border" />}
            <span
              aria-hidden
              className="relative grid size-7 shrink-0 place-items-center rounded-full border-2 border-primary/30 bg-card text-xs font-semibold text-primary tabular-nums"
            >
              {i + 1}
            </span>
            <div className="min-w-0 flex-1 pt-0.5 leading-relaxed">
              <span className="sr-only">Step {i + 1}: </span>
              <Markdown source={step} className="space-y-2" />
            </div>
          </li>
        ))}
      </ol>

      {answerShown && (
        <div
          aria-live="polite"
          className="mt-5 flex animate-fade-up items-start gap-3 rounded-xl border border-success/30 bg-success-soft p-4"
        >
          <Flag aria-hidden className="mt-0.5 size-5 shrink-0 text-success-foreground" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-success-foreground">Answer</p>
            <p className="mt-0.5 leading-relaxed">
              <InlineMarkdown source={block.answer} />
            </p>
          </div>
        </div>
      )}
    </BlockShell>
  )
}
