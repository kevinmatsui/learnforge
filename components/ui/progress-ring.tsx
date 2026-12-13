import type * as React from 'react'

import { cn } from '@/lib/utils'
import { clamp01 } from '@/lib/design/tokens'

type Tone = 'primary' | 'success' | 'streak' | 'xp' | 'category'

const STROKE: Record<Tone, string> = {
  primary: 'stroke-primary',
  success: 'stroke-success',
  streak: 'stroke-streak',
  xp: 'stroke-xp',
  category: 'stroke-cat',
}

interface ProgressRingProps {
  /** 0-1. Clamped. */
  value: number
  /** Accessible name, e.g. "Daily goal". */
  label: string
  /** Diameter in px. */
  size?: number
  strokeWidth?: number
  tone?: Tone
  /** Turns the ring green when the value reaches 1 (goal met). Default true. */
  successWhenComplete?: boolean
  /** Centre content; defaults to the percentage. */
  children?: React.ReactNode
  className?: string
}

/** Circular progress (daily goal, topic completion). */
function ProgressRing({
  value,
  label,
  size = 56,
  strokeWidth = 6,
  tone = 'primary',
  successWhenComplete = true,
  children,
  className,
}: ProgressRingProps) {
  const v = clamp01(value)
  const pct = Math.round(v * 100)
  const r = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * r
  const activeTone = successWhenComplete && v >= 1 ? 'success' : tone
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className={cn('relative inline-grid shrink-0 place-items-center', className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-foreground/[0.07] dark:stroke-secondary"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - v)}
          className={cn(
            'transition-[stroke-dashoffset,stroke] duration-250 ease-out',
            STROKE[activeTone],
            v === 0 && 'opacity-0',
          )}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-xs font-semibold tabular-nums">
        {children ?? `${pct}%`}
      </span>
    </div>
  )
}

export { ProgressRing }
