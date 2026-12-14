'use client'

import { useState } from 'react'

import { LessonBlock, type BlockResult, type CardRating } from '@/components/blocks'
import type { Block } from '@/lib/content/schema'

/** A block plus a readout of what it reports (onResult / flashcard ratings), for the gallery and e2e tests. */
export function BlockPlayground({ block, position, maxAttempts }: { block: Block; position?: string; maxAttempts?: number }) {
  const [result, setResult] = useState<BlockResult | null>(null)
  const [ratings, setRatings] = useState<string[]>([])
  return (
    <div data-testid="playground" data-block-type={block.type}>
      <LessonBlock
        block={block}
        position={position}
        maxAttempts={maxAttempts}
        onResult={setResult}
        onRate={(i: number, r: CardRating) => setRatings((x) => [...x, `${i + 1}:${r}`])}
      />
      {(result || ratings.length > 0) && (
        <p data-testid="block-result" className="mt-2 px-1 font-mono text-xs text-muted-foreground">
          {result && `onResult ${JSON.stringify(result)}`}
          {ratings.length > 0 && ` ratings [${ratings.join(', ')}]`}
        </p>
      )}
    </div>
  )
}
