import { cn } from '@/lib/utils'
import { clamp01, MASTERY_LABEL, MASTERY_THRESHOLDS, masteryLevel, type MasteryLevel } from '@/lib/design/tokens'

const FILL: Record<MasteryLevel, string> = {
  'not-started': 'bg-muted-foreground/30',
  learning: 'bg-warning',
  proficient: 'bg-primary',
  mastered: 'bg-success',
}

const TEXT: Record<MasteryLevel, string> = {
  'not-started': 'text-muted-foreground',
  learning: 'text-warning-foreground',
  proficient: 'text-accent-foreground',
  mastered: 'text-success-foreground',
}

interface MasteryBarProps {
  /** Mastery estimate 0-1 (placement / quizzes). */
  value: number
  /** What the mastery is of, e.g. a module title. Used in the accessible name. */
  label: string
  /** Show "Proficient · 64%" under the bar. */
  showLabel?: boolean
  size?: 'sm' | 'md'
  className?: string
}

/**
 * Mastery meter with tick marks at the placement thresholds (0.5 review, 0.8 tested out / mastered).
 * Colour and wording follow the level, so meaning never relies on colour alone.
 */
function MasteryBar({ value, label, showLabel = true, size = 'md', className }: MasteryBarProps) {
  const v = clamp01(value)
  const pct = Math.round(v * 100)
  const level = masteryLevel(v)
  return (
    <div className={cn('w-full', className)} data-level={level}>
      <div
        role="meter"
        aria-label={`${label} mastery`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-valuetext={`${MASTERY_LABEL[level]}, ${pct}%`}
        className={cn(
          'relative w-full overflow-hidden rounded-full bg-foreground/[0.07] dark:bg-secondary',
          size === 'sm' ? 'h-1.5' : 'h-2.5',
        )}
      >
        <div
          className={cn('h-full rounded-full transition-[width] duration-250 ease-out', FILL[level])}
          style={{ width: `${pct}%` }}
        />
        {[MASTERY_THRESHOLDS.proficient, MASTERY_THRESHOLDS.mastered].map((t) => (
          <span
            key={t}
            aria-hidden
            className="absolute inset-y-0 w-0.5 bg-background/80"
            style={{ left: `${t * 100}%` }}
          />
        ))}
      </div>
      {showLabel && (
        <p className="mt-1.5 flex items-center justify-between text-xs">
          <span className={cn('font-medium', TEXT[level])}>{MASTERY_LABEL[level]}</span>
          <span className="tabular-nums text-muted-foreground">{pct}%</span>
        </p>
      )}
    </div>
  )
}

export { MasteryBar }
