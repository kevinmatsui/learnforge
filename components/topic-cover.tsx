import { useId } from 'react'

import { generateCover, type CoverPattern } from '@/lib/covers'
import { getCategoryStyle } from '@/lib/design/categories'
import { cn } from '@/lib/utils'

interface TopicCoverProps {
  slug: string
  category: string
  /** Force a pattern (design gallery); normally derived from the slug. */
  pattern?: CoverPattern
  className?: string
}

/** Deterministic generative cover (lib/covers). Decorative: the card around it carries the title. */
export function TopicCover({ slug, category, pattern, className }: TopicCoverProps) {
  const cover = generateCover(slug, getCategoryStyle(category).hue, pattern)
  const gradientId = `cover-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  return (
    <svg
      aria-hidden
      focusable="false"
      data-pattern={cover.pattern}
      viewBox={`0 0 ${cover.width} ${cover.height}`}
      preserveAspectRatio="xMidYMid slice"
      className={cn('block size-full dark:brightness-[0.88] dark:saturate-[0.95]', className)}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={cover.background.from} />
          <stop offset="1" stopColor={cover.background.to} />
        </linearGradient>
      </defs>
      <rect width={cover.width} height={cover.height} fill={`url(#${gradientId})`} />
      {cover.shapes.map((s, i) => {
        const paint = {
          fill: s.fill ?? 'none',
          stroke: s.stroke,
          strokeWidth: s.strokeWidth,
          strokeLinecap: s.stroke ? ('round' as const) : undefined,
          opacity: s.opacity,
        }
        switch (s.kind) {
          case 'circle':
            return <circle key={i} cx={s.cx} cy={s.cy} r={s.r} {...paint} />
          case 'rect':
            return (
              <rect
                key={i}
                x={s.x}
                y={s.y}
                width={s.width}
                height={s.height}
                rx={s.rx}
                transform={`rotate(${s.rotate} ${cover.width / 2} ${cover.height / 2})`}
                {...paint}
              />
            )
          case 'path':
            return <path key={i} d={s.d} {...paint} />
        }
      })}
    </svg>
  )
}
