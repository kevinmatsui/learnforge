import Link from 'next/link'

import { cn } from '@/lib/utils'

/** Brand mark + wordmark, linking home. `compact` hides the wordmark on the narrowest screens. */
export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="LearnForge home"
      className={cn(
        'flex shrink-0 items-center gap-2 rounded-lg font-semibold tracking-tight outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
        className,
      )}
    >
      <LogoMark />
      <span>LearnForge</span>
    </Link>
  )
}

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-7 place-items-center rounded-lg bg-primary text-sm font-bold text-primary-foreground shadow-card',
        className,
      )}
    >
      L
    </span>
  )
}
