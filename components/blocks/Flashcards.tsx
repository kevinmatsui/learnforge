'use client'

import { Check, PartyPopper, RefreshCw, RotateCcw, Undo2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { BlockShell } from '@/components/block-shell'
import { InlineMarkdown } from '@/components/markdown'
import { Button } from '@/components/ui/button'
import type { FlashcardsBlock } from '@/lib/content/schema'
import { cn } from '@/lib/utils'

import type { BlockProps } from './shared'

export type CardRating = 'got' | 'again'

export interface FlashcardsProps extends BlockProps<FlashcardsBlock> {
  /** Every rating, for the review queue ("Again" cards are scheduled for review). */
  onRate?: (cardIndex: number, rating: CardRating) => void
}

/**
 * Flip cards. Tap / Enter / Space flips (spring animation, instant under reduced motion). After flipping: "Again" puts
 * the card at the back of the deck, "Got it" removes it. The block resolves when the deck is empty; it counts as
 * correct when every card was "Got it" the first time.
 */
export function Flashcards({ block, onResult, onRate, position, className }: FlashcardsProps) {
  const total = block.cards.length
  const [queue, setQueue] = useState(() => block.cards.map((_, i) => i))
  const [flipped, setFlipped] = useState(false)
  const [again, setAgain] = useState<Set<number>>(() => new Set())
  const [round, setRound] = useState(0)
  const cardRef = useRef<HTMLButtonElement>(null)
  const reported = useRef(false)
  const callback = useRef(onResult)
  useEffect(() => {
    callback.current = onResult
  }, [onResult])

  const current = queue[0]
  const done = current === undefined
  const known = total - again.size

  useEffect(() => {
    if (done && !reported.current) {
      reported.current = true
      callback.current?.({ correct: again.size === 0, attempts: 1, usedHint: false })
    }
  }, [done, again.size])

  const rate = (rating: CardRating) => {
    if (current === undefined) return
    onRate?.(current, rating)
    if (rating === 'again') setAgain((s) => new Set(s).add(current))
    setQueue((q) => (rating === 'again' ? [...q.slice(1), q[0]!] : q.slice(1)))
    setFlipped(false)
    // Keep keyboard users on the card.
    requestAnimationFrame(() => cardRef.current?.focus())
  }

  const restart = () => {
    setQueue(block.cards.map((_, i) => i))
    setAgain(new Set())
    setFlipped(false)
    setRound((r) => r + 1)
  }

  const seen = total - queue.length // cards cleared
  const repeating = queue.filter((i) => again.has(i)).length

  return (
    <BlockShell
      type="flashcards"
      position={position}
      className={className}
      footer={
        done ? (
          <Button variant="secondary" size="lg" onClick={restart}>
            <RefreshCw aria-hidden />
            Go through again
          </Button>
        ) : flipped ? (
          <div className="grid w-full grid-cols-2 gap-3 sm:flex sm:w-auto">
            <Button variant="outline" size="lg" onClick={() => rate('again')} className="border-warning/50 text-warning-foreground hover:bg-warning-soft">
              <Undo2 aria-hidden />
              Again
            </Button>
            <Button variant="success" size="lg" onClick={() => rate('got')}>
              <Check aria-hidden />
              Got it
            </Button>
          </div>
        ) : (
          <Button size="lg" variant="secondary" onClick={() => setFlipped(true)} className="flex-1 sm:flex-none">
            <RotateCcw aria-hidden />
            Flip card
          </Button>
        )
      }
    >
      <div className="mb-3 flex items-center justify-between gap-3 text-sm text-muted-foreground">
        <span className="tabular-nums" aria-live="polite">
          {done ? `${total} of ${total} cleared` : `Card ${seen + 1} of ${total}`}
          {repeating > 0 && <span className="text-warning-foreground"> · {repeating} to repeat</span>}
        </span>
        <span aria-hidden className="flex gap-1">
          {block.cards.map((_, i) => (
            <span
              key={i}
              className={cn(
                'h-1.5 w-4 rounded-full bg-secondary transition-colors sm:w-5',
                i < seen && 'bg-success',
                i === seen && !done && 'bg-primary',
              )}
            />
          ))}
        </span>
      </div>

      {done ? (
        <div className="grid min-h-48 animate-pop-in place-items-center rounded-2xl border bg-secondary/40 p-6 text-center">
          <div>
            <PartyPopper aria-hidden className="mx-auto size-8 text-primary" />
            <p className="mt-3 font-serif text-xl font-semibold">Deck complete</p>
            <p className="mt-1 text-muted-foreground">
              {again.size === 0
                ? `You knew all ${total} cards first time.`
                : `You knew ${known} of ${total} first time. ${again.size === 1 ? 'The one you repeated goes' : `The ${again.size} you repeated go`} into your review queue.`}
            </p>
          </div>
        </div>
      ) : (
        <div className="[perspective:1400px]">
          <button
            key={`${round}-${current}`}
            ref={cardRef}
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className={cn(
              'relative grid w-full cursor-pointer rounded-2xl text-left outline-none transform-3d',
              'transition-transform duration-[600ms] ease-spring focus-visible:ring-[3px] focus-visible:ring-ring/50',
              flipped && 'rotate-y-180',
            )}
          >
            <span
              aria-hidden={flipped}
              className="flex min-h-48 flex-col items-center justify-center rounded-2xl border bg-card p-6 text-center shadow-raised backface-hidden [grid-area:1/1] sm:min-h-56 sm:p-8"
            >
              <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Question<span className="sr-only">: </span>
              </span>
              <span className="mt-3 font-serif text-xl leading-snug font-semibold text-balance sm:text-2xl">
                <InlineMarkdown source={block.cards[current]!.front} />
              </span>
              <span className="mt-4 text-xs text-muted-foreground">
                {' '}
                <span className="pointer-fine:hidden">Tap to flip</span>
                <span className="hidden pointer-fine:inline">Click or press Space to flip</span>
              </span>
            </span>
            <span
              aria-hidden={!flipped}
              className="flex min-h-48 rotate-y-180 flex-col items-center justify-center rounded-2xl border border-primary/30 bg-accent p-6 text-center shadow-raised backface-hidden [grid-area:1/1] sm:min-h-56 sm:p-8 dark:bg-accent/50"
            >
              <span className="text-xs font-semibold tracking-wide text-accent-foreground/80 uppercase">
                Answer<span className="sr-only">: </span>
              </span>
              <span className="mt-3 text-lg leading-relaxed text-balance">
                <InlineMarkdown source={block.cards[current]!.back} />
              </span>
              <span className="sr-only"> Activate to show the question side.</span>
            </span>
          </button>
        </div>
      )}
    </BlockShell>
  )
}
