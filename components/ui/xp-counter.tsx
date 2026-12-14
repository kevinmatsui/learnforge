'use client'

import { Zap } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { cn } from '@/lib/utils'

const fmt = new Intl.NumberFormat('en-US')

export function formatXp(xp: number): string {
  return fmt.format(Math.max(0, Math.round(xp)))
}

interface XPCounterProps {
  /** Total XP. When it increases, the number counts up (instantly under reduced motion). */
  xp: number
  /** XP just earned; shows a small "+N" pop. */
  gained?: number
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SIZES = {
  sm: { box: 'h-7 gap-1 px-2 text-sm', icon: 'size-3.5' },
  md: { box: 'h-9 gap-1.5 px-3 text-base', icon: 'size-4' },
  lg: { box: 'h-14 gap-2 px-4 text-2xl', icon: 'size-6' },
} as const

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}

/** XP total with a short count-up when it grows. */
function XPCounter({ xp, gained, size = 'md', className }: XPCounterProps) {
  const [shown, setShown] = useState(xp)
  const from = useRef(xp)

  useEffect(() => {
    const start = from.current
    from.current = xp
    if (xp <= start || prefersReducedMotion()) {
      setShown(xp)
      return
    }
    let raf = 0
    const t0 = performance.now()
    const dur = 600
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / dur)
      const eased = 1 - Math.pow(1 - p, 3)
      setShown(Math.round(start + (xp - start) * eased))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [xp])

  const s = SIZES[size]
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <span
        className={cn(
          'inline-flex w-fit items-center rounded-full bg-xp/15 font-semibold text-foreground tabular-nums dark:bg-xp/15',
          s.box,
        )}
      >
        <Zap aria-hidden className={cn(s.icon, 'fill-xp text-xp')} />
        <span aria-hidden>{formatXp(shown)}</span>
        <span className="sr-only">{formatXp(xp)} XP</span>
        <span aria-hidden className="text-[0.75em] font-medium text-muted-foreground">
          XP
        </span>
      </span>
      {gained !== undefined && gained > 0 && (
        <span
          key={xp}
          className="animate-pop-in rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success-foreground"
        >
          +{formatXp(gained)}
          <span className="sr-only"> XP earned</span>
        </span>
      )}
    </span>
  )
}

export { XPCounter }
