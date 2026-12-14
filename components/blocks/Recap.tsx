import { Check } from 'lucide-react'

import { BlockShell } from '@/components/block-shell'
import { InlineMarkdown } from '@/components/markdown'
import type { RecapBlock } from '@/lib/content/schema'

import type { BlockProps } from './shared'

/** 3–5 bullet summary at the end of a lesson. */
export function Recap({ block, position, className }: BlockProps<RecapBlock>) {
  return (
    <BlockShell type="recap" title="What you learned" position={position} className={className}>
      <ul className="space-y-3">
        {block.points.map((point, i) => (
          <li
            key={i}
            className="flex animate-fade-up items-start gap-3 rounded-xl border bg-secondary/40 px-4 py-3 leading-relaxed"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <span aria-hidden className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-success text-white dark:text-background">
              <Check className="size-3" strokeWidth={3} />
            </span>
            <span className="min-w-0">
              <InlineMarkdown source={point} />
            </span>
          </li>
        ))}
      </ul>
    </BlockShell>
  )
}
