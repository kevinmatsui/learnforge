import { BlockShell } from '@/components/block-shell'
import { Markdown } from '@/components/markdown'
import type { TextBlock } from '@/lib/content/schema'

import type { BlockProps } from './shared'

/** Short Markdown explanation. */
export function Text({ block, position, className }: BlockProps<TextBlock>) {
  return (
    <BlockShell type="text" position={position} className={className}>
      <Markdown source={block.md} className="text-base leading-[1.7] sm:text-lg sm:leading-[1.7]" />
    </BlockShell>
  )
}
