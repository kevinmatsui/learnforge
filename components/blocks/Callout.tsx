import { KeyRound, Lightbulb, TriangleAlert, type LucideIcon } from 'lucide-react'

import { BlockShell } from '@/components/block-shell'
import { Markdown } from '@/components/markdown'
import type { CalloutBlock } from '@/lib/content/schema'
import { cn } from '@/lib/utils'

import type { BlockProps } from './shared'

const VARIANTS: Record<CalloutBlock['variant'], { label: string; icon: LucideIcon; box: string; iconBox: string }> = {
  tip: {
    label: 'Tip',
    icon: Lightbulb,
    box: 'border-primary/20 bg-accent/60 dark:bg-accent/30',
    iconBox: 'bg-primary/10 text-primary',
  },
  warning: {
    label: 'Watch out',
    icon: TriangleAlert,
    box: 'border-warning/40 bg-warning-soft',
    iconBox: 'bg-warning/20 text-warning-foreground',
  },
  key: {
    label: 'Key idea',
    icon: KeyRound,
    box: 'border-primary/30 bg-accent dark:bg-accent/50',
    iconBox: 'bg-primary text-primary-foreground',
  },
}

/** Tip / warning / key-idea box. */
export function Callout({ block, position, className }: BlockProps<CalloutBlock>) {
  const v = VARIANTS[block.variant] ?? VARIANTS.tip
  const Icon = v.icon
  return (
    <BlockShell type="callout" label={v.label} position={position} className={className}>
      <div data-variant={block.variant} className={cn('flex gap-3.5 rounded-xl border p-4 sm:p-5', v.box)}>
        <span aria-hidden className={cn('grid size-8 shrink-0 place-items-center rounded-lg', v.iconBox)}>
          <Icon className="size-4" />
        </span>
        <Markdown source={block.md} className="min-w-0 flex-1 pt-1 text-base leading-[1.65] sm:text-lg sm:leading-[1.65]" />
      </div>
    </BlockShell>
  )
}
