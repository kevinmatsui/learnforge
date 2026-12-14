import { formatBadgeCount } from '@/lib/nav'
import { cn } from '@/lib/utils'

/**
 * Amber count pill (docs/DESIGN.md: amber = review). Visual only; callers set the link's aria-label with `dueLabel`
 * so it reads "Review, 3 due".
 */
export function NavBadge({ count, className }: { count: number; className?: string }) {
  const text = formatBadgeCount(count)
  if (!text) return null
  return (
    <span
      aria-hidden
      data-slot="nav-badge"
      className={cn(
        'inline-flex h-5 min-w-5 animate-pop-in items-center justify-center rounded-full bg-warning px-1.5 text-xs leading-none font-semibold text-zinc-950 tabular-nums',
        className,
      )}
    >
      {text}
    </span>
  )
}

export function dueLabel(count: number): string | null {
  const text = formatBadgeCount(count)
  return text ? `, ${text} due` : null
}
