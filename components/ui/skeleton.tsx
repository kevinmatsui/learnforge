import type * as React from 'react'

import { cn } from '@/lib/utils'

/**
 * Loading placeholder with a soft shimmer (static under prefers-reduced-motion). Decorative: wrap the loading region
 * in an element with aria-busy="true" and an accessible label instead.
 */
function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      aria-hidden
      data-slot="skeleton"
      className={cn(
        'animate-shimmer rounded-lg bg-muted bg-[linear-gradient(90deg,transparent_0%,color-mix(in_oklch,var(--foreground)_6%,transparent)_50%,transparent_100%)] bg-[length:200%_100%]',
        className,
      )}
      {...props}
    />
  )
}

/** Paragraph placeholder: `lines` bars, the last one shorter. */
function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div aria-hidden className={cn('space-y-2.5', className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn('h-3.5', i === lines - 1 && lines > 1 ? 'w-3/5' : 'w-full')} />
      ))}
    </div>
  )
}

export { Skeleton, SkeletonText }
