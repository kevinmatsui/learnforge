import type { LucideIcon } from 'lucide-react'
import type * as React from 'react'

import { cn } from '@/lib/utils'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description?: React.ReactNode
  /** Primary way forward (docs/DESIGN.md "No dead ends"). Usually a Button. */
  action?: React.ReactNode
  secondaryAction?: React.ReactNode
  /** `card`: dashed outline box; `plain`: no frame (inside an existing card). */
  variant?: 'card' | 'plain'
  /** Heading level for the title, so the state slots into the page outline. */
  headingLevel?: 2 | 3 | 4
  className?: string
}

/** Designed empty / error / coming-soon state. Always points somewhere useful. */
function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  secondaryAction,
  variant = 'card',
  headingLevel = 3,
  className,
}: EmptyStateProps) {
  const H = `h${headingLevel}` as const
  return (
    <div
      data-slot="empty-state"
      className={cn(
        'flex flex-col items-center px-6 py-10 text-center',
        variant === 'card' && 'rounded-2xl border border-dashed bg-card/50',
        className,
      )}
    >
      <span aria-hidden className="relative grid size-16 place-items-center">
        <span className="absolute inset-0 rounded-full bg-accent" />
        <span className="absolute -inset-2 rounded-full border border-accent" />
        <Icon className="relative size-7 text-accent-foreground" strokeWidth={1.75} />
      </span>
      <H className="mt-6 text-lg font-semibold tracking-tight text-balance">{title}</H>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-pretty text-muted-foreground">{description}</p>
      )}
      {(action || secondaryAction) && (
        <div className="mt-6 flex flex-col items-center gap-2 sm:flex-row">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  )
}

export { EmptyState }
export type { EmptyStateProps }
