'use client'

import { BlockShell } from '@/components/block-shell'
import type { Block } from '@/lib/content/schema'

import { Callout } from './Callout'
import { Code } from './Code'
import { Diagram } from './Diagram'
import { Example } from './Example'
import { Fill } from './Fill'
import { Flashcards, type CardRating } from './Flashcards'
import { Match } from './Match'
import { Mcq } from './Mcq'
import { Multi } from './Multi'
import { Order } from './Order'
import { Recap } from './Recap'
import { Slider } from './Slider'
import { Text } from './Text'
import type { OnResult } from './shared'

export { Callout, Code, Diagram, Example, Fill, Flashcards, Match, Mcq, Multi, Order, Recap, Slider, Text }
export type { BlockProps, BlockResult, GradedBlockProps, OnResult } from './shared'
export type { CardRating } from './Flashcards'

export interface LessonBlockProps {
  block: Block
  onResult?: OnResult
  /** Flashcard ratings (feeds the review queue). */
  onRate?: (cardIndex: number, rating: CardRating) => void
  /** Wrong answers allowed before reveal (questions, order, match, code). */
  maxAttempts?: number
  position?: string
  className?: string
}

/** Renders any lesson block by type. Unknown types (content newer than the app) get a calm placeholder. */
export function LessonBlock({ block, onResult, onRate, maxAttempts, position, className }: LessonBlockProps) {
  const common = { position, className }
  const graded = { ...common, onResult, maxAttempts }
  switch (block.type) {
    case 'text':
      return <Text block={block} {...common} />
    case 'callout':
      return <Callout block={block} {...common} />
    case 'example':
      return <Example block={block} {...common} />
    case 'mcq':
      return <Mcq block={block} {...graded} />
    case 'multi':
      return <Multi block={block} {...graded} />
    case 'fill':
      return <Fill block={block} {...graded} />
    case 'order':
      return <Order block={block} {...graded} />
    case 'match':
      return <Match block={block} {...graded} />
    case 'flashcards':
      return <Flashcards block={block} onResult={onResult} onRate={onRate} {...common} />
    case 'slider':
      return <Slider block={block} onResult={onResult} {...common} />
    case 'diagram':
      return <Diagram block={block} {...common} />
    case 'code':
      return <Code block={block} {...graded} />
    case 'recap':
      return <Recap block={block} {...common} />
    default: {
      const type = (block as { type?: unknown }).type
      return (
        <BlockShell type={String(type ?? 'unknown')} position={position} className={className}>
          <p className="text-muted-foreground">
            This part of the lesson needs a newer version of the app. Skip ahead; nothing else depends on it.
          </p>
        </BlockShell>
      )
    }
  }
}
