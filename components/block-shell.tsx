import { CircleCheck, CircleX, Info, Lightbulb } from 'lucide-react'
import type * as React from 'react'
import { useId } from 'react'

import { getBlockMeta } from '@/lib/design/blocks'
import { cn } from '@/lib/utils'

export type FeedbackStatus = 'correct' | 'incorrect' | 'hint' | 'info'

export interface BlockFeedbackData {
  status: FeedbackStatus
  /** Short verdict, e.g. "Correct!" or "Not quite". */
  title: string
  /** The explanation (shown with every answer). */
  body?: React.ReactNode
}

const FEEDBACK = {
  correct: { icon: CircleCheck, box: 'border-success/25 bg-success-soft', text: 'text-success-foreground' },
  incorrect: { icon: CircleX, box: 'border-danger/20 bg-danger-soft', text: 'text-danger-foreground' },
  hint: { icon: Lightbulb, box: 'border-warning/30 bg-warning-soft', text: 'text-warning-foreground' },
  info: { icon: Info, box: 'border-primary/20 bg-accent', text: 'text-accent-foreground' },
} as const

/** Answer feedback panel: colour + icon + short text + explanation, announced politely to screen readers. */
export function BlockFeedback({ status, title, body, className }: BlockFeedbackData & { className?: string }) {
  const f = FEEDBACK[status]
  const Icon = f.icon
  return (
    <div data-status={status} className={cn('flex animate-fade-up gap-3 rounded-xl border p-4', f.box, className)}>
      <Icon aria-hidden className={cn('mt-0.5 size-5 shrink-0', f.text)} />
      <div className="min-w-0 text-sm leading-relaxed">
        <p className={cn('font-semibold', f.text)}>{title}</p>
        {body && <div className="mt-1 text-foreground/90">{body}</div>}
      </div>
    </div>
  )
}

interface BlockShellProps {
  /** Block type from the lesson JSON; drives the eyebrow label and icon. */
  type: string
  /** Optional heading (e.g. the question prompt's short title, or example title). */
  title?: React.ReactNode
  /** Override the eyebrow label (e.g. callout tone "Watch out"). */
  label?: string
  children: React.ReactNode
  /** Answer feedback, rendered in a live region under the content. */
  feedback?: BlockFeedbackData | null
  /** Actions row (Check, Show hint, ...). */
  footer?: React.ReactNode
  /** "3 of 9" style position, shown at the right of the eyebrow. */
  position?: string
  className?: string
}

/**
 * Frame for every lesson block: eyebrow (icon + type label, accented for practice), optional title, content,
 * feedback live region and an actions row. Lesson copy sits at a 65-75ch measure.
 */
export function BlockShell({ type, title, label, children, feedback, footer, position, className }: BlockShellProps) {
  const meta = getBlockMeta(type)
  const Icon = meta.icon
  const headingId = useId()
  return (
    <section
      data-slot="block-shell"
      data-block-type={type}
      aria-labelledby={headingId}
      className={cn('rounded-2xl border bg-card p-5 text-card-foreground shadow-card sm:p-7', className)}
    >
      <header className="flex items-center gap-2 text-xs font-semibold tracking-wide uppercase">
        <span
          aria-hidden
          className={cn(
            'grid size-6 place-items-center rounded-md',
            meta.practice ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground',
          )}
        >
          <Icon className="size-3.5" />
        </span>
        <span id={headingId} className={meta.practice ? 'text-primary' : 'text-muted-foreground'}>
          {label ?? meta.label}
        </span>
        {position && (
          <span className="ml-auto font-medium tracking-normal normal-case text-muted-foreground">{position}</span>
        )}
      </header>
      {title && (
        <h3 className="mt-4 font-serif text-xl leading-snug font-semibold text-balance sm:text-2xl">{title}</h3>
      )}
      <div className="mt-4 max-w-[68ch] text-base leading-relaxed">{children}</div>
      {/* Always rendered and never display:none, so screen readers register the live region before feedback
          arrives. It takes no space while empty: the top margin lives on BlockFeedback. */}
      <div role="status" aria-live="polite" data-slot="block-feedback-region">
        {feedback && <BlockFeedback className="mt-5" {...feedback} />}
      </div>
      {footer && <div className="mt-6 flex flex-wrap items-center gap-3">{footer}</div>}
    </section>
  )
}
