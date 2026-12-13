import { cn } from '@/lib/utils'
import { clamp01 } from '@/lib/design/tokens'

type Tone = 'primary' | 'success' | 'warning' | 'category'

const FILL: Record<Tone, string> = {
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  category: 'bg-cat',
}

interface ProgressBarProps {
  /** 0-1. Clamped. */
  value: number
  /** Accessible name, e.g. "Course progress". */
  label: string
  size?: 'sm' | 'md' | 'lg'
  tone?: Tone
  /** Show the percentage after the bar. */
  showValue?: boolean
  className?: string
}

const HEIGHT = { sm: 'h-1.5', md: 'h-2', lg: 'h-3' } as const

/** Linear progress. role="progressbar" with a 0-100 value. */
function ProgressBar({ value, label, size = 'md', tone = 'primary', showValue = false, className }: ProgressBarProps) {
  const pct = Math.round(clamp01(value) * 100)
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className={cn(
          'relative w-full overflow-hidden rounded-full bg-foreground/[0.07] dark:bg-secondary',
          HEIGHT[size],
        )}
      >
        <div
          className={cn('h-full rounded-full transition-[width] duration-250 ease-out', FILL[tone])}
          style={{ width: `${pct}%` }}
        />
      </div>
      {showValue && (
        <span className="w-10 shrink-0 text-right text-xs font-medium tabular-nums text-muted-foreground">{pct}%</span>
      )}
    </div>
  )
}

interface SegmentedProgressProps {
  total: number
  /** Segments fully done (0..total). */
  completed: number
  /** Index of the segment in progress, highlighted. Defaults to `completed`. */
  current?: number
  label: string
  className?: string
}

/** Segmented strip (lesson blocks, quiz questions): one segment per step. */
function SegmentedProgress({ total, completed, current = completed, label, className }: SegmentedProgressProps) {
  const n = Math.max(0, Math.floor(total))
  const done = Math.min(n, Math.max(0, Math.floor(completed)))
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={n}
      aria-valuenow={done}
      aria-valuetext={`${done} of ${n}`}
      className={cn('flex w-full gap-1', className)}
    >
      {Array.from({ length: n }, (_, i) => (
        <span
          key={i}
          data-state={i < done ? 'done' : i === current ? 'current' : 'todo'}
          className={cn(
            'h-1.5 flex-1 rounded-full transition-colors duration-200 ease-out',
            i < done ? 'bg-primary' : i === current ? 'bg-primary/35' : 'bg-foreground/[0.07] dark:bg-secondary',
          )}
        />
      ))}
    </div>
  )
}

export { ProgressBar, SegmentedProgress }
