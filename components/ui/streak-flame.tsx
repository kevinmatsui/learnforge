import { Flame, Snowflake } from 'lucide-react'

import { cn } from '@/lib/utils'

interface StreakFlameProps {
  /** Current streak length in days. */
  days: number
  /** Whether today's goal is already met (flame lit). */
  activeToday: boolean
  /** Weekly streak freezes available (shown as a small snowflake). */
  freezes?: number
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SIZES = {
  sm: { box: 'h-7 gap-1 px-2 text-sm', icon: 'size-4' },
  md: { box: 'h-9 gap-1.5 px-3 text-base', icon: 'size-5' },
  lg: { box: 'h-14 gap-2 px-4 text-2xl', icon: 'size-8' },
} as const

export function streakLabel(days: number, activeToday: boolean, freezes = 0): string {
  const base = days === 1 ? '1-day streak' : `${days}-day streak`
  const today = days === 0 ? 'Start a streak today' : activeToday ? 'extended today' : 'not yet extended today'
  const freeze = freezes > 0 ? `, ${freezes} ${freezes === 1 ? 'freeze' : 'freezes'} available` : ''
  return days === 0 ? `${today}${freeze}` : `${base}, ${today}${freeze}`
}

/** Streak counter. Lit (warm, gently flickering) once today's goal is met; outlined and muted until then. */
function StreakFlame({ days, activeToday, freezes = 0, size = 'md', className }: StreakFlameProps) {
  const s = SIZES[size]
  const lit = activeToday && days > 0
  return (
    <span
      role="img"
      aria-label={streakLabel(days, activeToday, freezes)}
      data-active={lit}
      className={cn(
        'inline-flex w-fit items-center rounded-full font-semibold tabular-nums',
        lit ? 'bg-streak/12 text-streak dark:bg-streak/15' : 'bg-muted text-muted-foreground dark:bg-secondary',
        s.box,
        className,
      )}
    >
      <Flame
        aria-hidden
        className={cn(s.icon, lit ? 'origin-bottom animate-flame fill-streak/80' : 'fill-transparent')}
        strokeWidth={2.25}
      />
      <span>{days}</span>
      {freezes > 0 && (
        <Snowflake aria-hidden className={cn('size-3.5 text-sky-500 dark:text-sky-300', size === 'lg' && 'size-5')} />
      )}
    </span>
  )
}

export { StreakFlame }
