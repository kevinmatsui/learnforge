'use client'

import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type * as React from 'react'

import { BlockShell, type BlockFeedbackData } from '@/components/block-shell'
import { InlineMarkdown } from '@/components/markdown'
import { gradeOrder, moveItem, shuffledIndices } from '@/lib/blocks'
import type { OrderBlock } from '@/lib/content/schema'
import { cn } from '@/lib/utils'

import { Explain, MARK_LABEL, MarkIcon, promptParts, QuestionActions, useAttempts, type GradedBlockProps, type RowMark } from './shared'

/**
 * Put items in order. Three ways to move an item, all equivalent:
 *  - drag a row (mouse, desktop),
 *  - tap a row to pick it up, then tap where it should go (touch),
 *  - keyboard: Enter/Space picks up, ↑/↓ moves, Enter/Space/Esc drops; or the ↑/↓ buttons on each row.
 */
export function Order({ block, onResult, position, className, maxAttempts }: GradedBlockProps<OrderBlock>) {
  const uid = useId()
  const { state, submit, retry, reveal } = useAttempts(onResult, maxAttempts)
  const n = block.items.length
  const [arrangement, setArrangement] = useState(() => shuffledIndices(n, `order:${block.items.join('|')}`))
  const [picked, setPicked] = useState<number | null>(null) // item index (stable id), not position
  const [dragging, setDragging] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const focusItem = useRef<number | null>(null)
  const rowButtons = useRef(new Map<number, HTMLButtonElement>())
  const { title, body } = promptParts(block.prompt)
  const grade = gradeOrder(block.items, arrangement)
  const locked = state.status !== 'answering'

  // Keep focus on the item that moved (DOM reordering can drop focus).
  useEffect(() => {
    if (focusItem.current === null) return
    rowButtons.current.get(focusItem.current)?.focus()
    focusItem.current = null
  }, [arrangement])

  const move = (from: number, to: number, keepFocus = false) => {
    if (locked || to < 0 || to >= n || from === to) return
    const item = arrangement[from]!
    setArrangement((a) => moveItem(a, from, to))
    setAnnouncement(`Moved "${block.items[item]}" to position ${to + 1} of ${n}.`)
    if (keepFocus) focusItem.current = item
  }

  const onRowActivate = (pos: number) => {
    if (locked) return
    const item = arrangement[pos]!
    if (picked === null) {
      setPicked(item)
      setAnnouncement(`Picked up "${block.items[item]}". Use the arrow keys or tap a position to move it.`)
    } else if (picked === item) {
      setPicked(null)
      setAnnouncement(`Dropped "${block.items[item]}" at position ${pos + 1}.`)
    } else {
      move(arrangement.indexOf(picked), pos)
      setPicked(null)
    }
  }

  const onRowKey = (e: React.KeyboardEvent, pos: number) => {
    const item = arrangement[pos]!
    if (picked !== item) return
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      move(pos, pos + (e.key === 'ArrowUp' ? -1 : 1), true)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setPicked(null)
      setAnnouncement(`Dropped "${block.items[item]}" at position ${pos + 1}.`)
    }
  }

  const check = () => {
    setPicked(null)
    submit(grade.correct)
  }

  const markFor = (pos: number): RowMark => (locked ? (grade.perPosition[pos] ? 'correct' : 'wrong') : null)

  let feedback: BlockFeedbackData | null = null
  if (state.status === 'correct') feedback = { status: 'correct', title: 'Correct order!', body: <Explain text={block.explain} /> }
  else if (state.status === 'revealed')
    feedback = { status: 'incorrect', title: 'Not this time', body: <Explain text={block.explain} /> }
  else if (state.status === 'retry') {
    const right = grade.perPosition.filter(Boolean).length
    feedback = {
      status: 'incorrect',
      title: 'Not quite',
      body: `${right} of ${n} ${right === 1 ? 'is' : 'are'} in the right place. Rearrange the red ones and check again.`,
    }
  }

  const instructionsId = `${uid}-how`

  return (
    <BlockShell
      type="order"
      title={title}
      position={position}
      className={className}
      feedback={feedback}
      footer={
        <QuestionActions state={state} canCheck onCheck={check} onRetry={retry} onReveal={reveal} onHint={() => {}} />
      }
    >
      {body}
      <p id={instructionsId} className="mb-3 text-sm text-muted-foreground">
        <span className="hidden pointer-fine:inline">Drag the rows into order, or use the arrows.</span>
        <span className="pointer-fine:hidden">Tap a row, then tap where it should go.</span>
        <span className="sr-only"> Press Enter to pick up a row, the arrow keys to move it, and Enter to drop it.</span>
      </p>
      <ol className="grid gap-2" aria-describedby={instructionsId}>
        {arrangement.map((item, pos) => {
          const mark = markFor(pos)
          const isPicked = picked === item
          return (
            <li
              key={item}
              draggable={!locked}
              onDragStart={(e) => {
                setDragging(item)
                setPicked(null)
                e.dataTransfer.effectAllowed = 'move'
                e.dataTransfer.setData('text/plain', String(item))
              }}
              onDragOver={(e) => {
                if (dragging === null) return
                e.preventDefault()
                e.dataTransfer.dropEffect = 'move'
                if (over !== pos) setOver(pos)
              }}
              onDrop={(e) => {
                e.preventDefault()
                if (dragging !== null) move(arrangement.indexOf(dragging), pos)
                setDragging(null)
                setOver(null)
              }}
              onDragEnd={() => {
                setDragging(null)
                setOver(null)
              }}
              data-mark={mark ?? undefined}
              className={cn(
                'group flex items-center gap-1 rounded-xl border bg-card shadow-card transition-[background-color,border-color,box-shadow,opacity,transform] duration-200 ease-out',
                !locked && 'hover:border-primary/40',
                isPicked && 'z-10 -translate-y-0.5 border-primary bg-accent shadow-raised ring-2 ring-primary/30',
                picked !== null && !isPicked && 'border-dashed',
                dragging === item && 'opacity-40',
                over === pos && dragging !== null && dragging !== item && 'border-primary ring-2 ring-primary/30',
                mark === 'correct' && 'border-success/50 bg-success-soft shadow-none',
                mark === 'wrong' && 'border-danger/40 bg-danger-soft shadow-none',
              )}
            >
              <button
                type="button"
                ref={(el) => {
                  if (el) rowButtons.current.set(item, el)
                  else rowButtons.current.delete(item)
                }}
                disabled={locked}
                aria-pressed={isPicked}
                aria-describedby={instructionsId}
                onClick={() => onRowActivate(pos)}
                onKeyDown={(e) => onRowKey(e, pos)}
                className={cn(
                  'flex min-h-12 min-w-0 flex-1 items-center gap-2.5 rounded-xl py-2.5 pr-1 pl-2 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:pl-3',
                  !locked && 'cursor-grab active:cursor-grabbing',
                  locked && 'cursor-default',
                )}
              >
                <GripVertical aria-hidden className={cn('size-4 shrink-0 text-muted-foreground/60', locked && 'invisible')} />
                <span
                  aria-hidden
                  className={cn(
                    'grid size-6 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold text-muted-foreground tabular-nums',
                    isPicked && 'bg-primary text-primary-foreground',
                  )}
                >
                  {pos + 1}
                </span>
                <span className="min-w-0 flex-1 leading-snug break-words">
                  <span className="sr-only">Position {pos + 1}: </span>
                  <InlineMarkdown source={block.items[item]!} />
                  {mark && <span className="sr-only">{` (${MARK_LABEL[mark]})`}</span>}
                </span>
              </button>
              {mark ? (
                <MarkIcon mark={mark} className="mr-3" />
              ) : (
                <span className="flex shrink-0 flex-col pr-1.5 sm:flex-row sm:gap-0.5">
                  <ArrowButton dir="up" disabled={locked || pos === 0} label={block.items[item]!} onClick={() => move(pos, pos - 1, true)} />
                  <ArrowButton dir="down" disabled={locked || pos === n - 1} label={block.items[item]!} onClick={() => move(pos, pos + 1, true)} />
                </span>
              )}
            </li>
          )
        })}
      </ol>
      <div className="sr-only" aria-live="assertive">
        {announcement}
      </div>
      {state.status === 'revealed' && (
        <div className="mt-5 animate-fade-up rounded-xl border border-success/30 bg-success-soft/60 p-4">
          <p className="text-sm font-semibold text-success-foreground">Correct order</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed marker:font-semibold marker:text-success-foreground">
            {block.items.map((it, i) => (
              <li key={i}>
                <InlineMarkdown source={it} />
              </li>
            ))}
          </ol>
        </div>
      )}
    </BlockShell>
  )
}

function ArrowButton({ dir, disabled, label, onClick }: { dir: 'up' | 'down'; disabled: boolean; label: string; onClick: () => void }) {
  const Icon = dir === 'up' ? ChevronUp : ChevronDown
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={`Move "${label}" ${dir}`}
      className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-30 sm:size-8"
    >
      <Icon aria-hidden className="size-4" />
    </button>
  )
}
