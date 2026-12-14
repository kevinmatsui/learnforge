'use client'

import { ArrowRight, X } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import type * as React from 'react'

import { BlockShell, type BlockFeedbackData } from '@/components/block-shell'
import { InlineMarkdown } from '@/components/markdown'
import { gradeMatch, shuffledIndices } from '@/lib/blocks'
import type { MatchBlock } from '@/lib/content/schema'
import { cn } from '@/lib/utils'

import { Explain, MARK_LABEL, MarkIcon, promptParts, QuestionActions, useAttempts, type GradedBlockProps } from './shared'

const DRAG_TYPE = 'application/x-lf-match'

/**
 * Match left items to right items. Answers live in a shuffled pool; place one in a slot by
 *  - dragging it onto the slot (mouse, desktop), or
 *  - tapping/clicking (or Enter/Space on) the answer, then the slot (either order works).
 * Tapping a filled slot sends its answer back to the pool.
 */
export function Match({ block, onResult, position, className, maxAttempts }: GradedBlockProps<MatchBlock>) {
  const uid = useId()
  const { state, submit, retry, reveal } = useAttempts(onResult, maxAttempts)
  const n = block.pairs.length
  const order = useMemo(() => shuffledIndices(n, `match:${block.pairs.map((p) => p.join('=')).join('|')}`), [block.pairs, n])
  /** assignment[left] = index of the pair whose right side sits in that slot. */
  const [assignment, setAssignment] = useState<(number | null)[]>(() => block.pairs.map(() => null))
  const [selChip, setSelChip] = useState<number | null>(null)
  const [selSlot, setSelSlot] = useState<number | null>(null)
  const [dragChip, setDragChip] = useState<number | null>(null)
  const [overSlot, setOverSlot] = useState<number | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const { title, body } = promptParts(block.prompt)
  const grade = gradeMatch(block.pairs, assignment)
  const locked = state.status !== 'answering'
  const pool = order.filter((chip) => !assignment.includes(chip))
  const allPlaced = assignment.every((a) => a !== null)

  const place = (chip: number, slot: number) => {
    setAssignment((a) => a.map((v, i) => (i === slot ? chip : v === chip ? null : v)))
    setSelChip(null)
    setSelSlot(null)
    setAnnouncement(`Matched "${block.pairs[slot]![0]}" with "${block.pairs[chip]![1]}".`)
  }
  const unplace = (slot: number) => {
    const chip = assignment[slot]
    if (chip === null || chip === undefined) return
    setAssignment((a) => a.map((v, i) => (i === slot ? null : v)))
    setAnnouncement(`Removed "${block.pairs[chip]![1]}" from "${block.pairs[slot]![0]}".`)
  }

  const onChip = (chip: number) => {
    if (locked) return
    if (selSlot !== null) return place(chip, selSlot)
    setSelChip((c) => (c === chip ? null : chip))
  }
  const onSlot = (slot: number) => {
    if (locked) return
    if (selChip !== null) return place(selChip, slot)
    if (assignment[slot] !== null) return unplace(slot)
    setSelSlot((s) => (s === slot ? null : slot))
  }

  const tryAgain = () => {
    // Keep the right matches; send the wrong ones back to the pool.
    setAssignment((a) => a.map((v, i) => (grade.perPair[i] ? v : null)))
    retry()
  }

  const dragProps = (chip: number) => ({
    draggable: !locked,
    onDragStart: (e: React.DragEvent) => {
      setDragChip(chip)
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData(DRAG_TYPE, String(chip))
      e.dataTransfer.setData('text/plain', block.pairs[chip]![1])
    },
    onDragEnd: () => {
      setDragChip(null)
      setOverSlot(null)
    },
  })

  let feedback: BlockFeedbackData | null = null
  if (state.status === 'correct') feedback = { status: 'correct', title: 'All matched!', body: <Explain text={block.explain} /> }
  else if (state.status === 'revealed')
    feedback = { status: 'incorrect', title: 'Not this time', body: <Explain text={block.explain} /> }
  else if (state.status === 'retry') {
    const right = grade.perPair.filter(Boolean).length
    feedback = {
      status: 'incorrect',
      title: 'Not quite',
      body: `${right} of ${n} pairs are right. Try again keeps those and returns the others to the answers.`,
    }
  }

  const howId = `${uid}-how`

  return (
    <BlockShell
      type="match"
      title={title}
      position={position}
      className={className}
      feedback={feedback}
      footer={
        <QuestionActions
          state={state}
          canCheck={allPlaced}
          onCheck={() => submit(grade.correct)}
          onRetry={tryAgain}
          onReveal={reveal}
          onHint={() => {}}
        />
      }
    >
      {body}
      <p id={howId} className="mb-3 text-sm text-muted-foreground">
        <span className="hidden pointer-fine:inline">Drag each answer onto its match, or click an answer and then a slot.</span>
        <span className="pointer-fine:hidden">Tap an answer, then the item it belongs to.</span>
      </p>

      <ul className="grid gap-2.5">
        {block.pairs.map(([left], slot) => {
          const chip = assignment[slot]
          const filled = chip !== null && chip !== undefined
          const mark = locked && filled ? (grade.perPair[slot] ? 'correct' : 'wrong') : null
          const awaiting = (selChip !== null || dragChip !== null) && !locked
          return (
            <li
              key={slot}
              data-mark={mark ?? undefined}
              className={cn(
                'grid items-stretch gap-2 rounded-xl border bg-secondary/40 p-2 transition-colors sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center',
                mark === 'correct' && 'border-success/50 bg-success-soft',
                mark === 'wrong' && 'border-danger/40 bg-danger-soft',
              )}
            >
              <span className="px-2 pt-1 leading-snug font-medium break-words sm:py-1">
                <InlineMarkdown source={left} />
              </span>
              <ArrowRight aria-hidden className="hidden size-4 text-muted-foreground sm:block" />
              <button
                type="button"
                disabled={locked}
                onClick={() => onSlot(slot)}
                onDragOver={(e) => {
                  if (dragChip === null) return
                  e.preventDefault()
                  e.dataTransfer.dropEffect = 'move'
                  if (overSlot !== slot) setOverSlot(slot)
                }}
                onDragLeave={() => setOverSlot((s) => (s === slot ? null : s))}
                onDrop={(e) => {
                  e.preventDefault()
                  const raw = e.dataTransfer.getData(DRAG_TYPE)
                  const c = raw === '' ? dragChip : Number(raw)
                  if (c !== null && !Number.isNaN(c)) place(c, slot)
                  setDragChip(null)
                  setOverSlot(null)
                }}
                {...(filled && !locked ? dragProps(chip) : {})}
                aria-describedby={howId}
                aria-label={
                  filled
                    ? `${left}: matched with ${block.pairs[chip]![1]}${mark ? ` (${MARK_LABEL[mark]})` : '. Activate to remove.'}`
                    : `${left}: empty slot${selChip !== null ? `. Activate to place "${block.pairs[selChip]![1]}" here.` : ''}`
                }
                aria-pressed={selSlot === slot}
                className={cn(
                  'flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm leading-snug transition-[border-color,background-color,box-shadow] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                  filled ? 'border-primary/30 bg-card font-medium shadow-card' : 'border-dashed border-input bg-background/60 text-muted-foreground',
                  !locked && !filled && awaiting && 'border-primary/60 bg-accent/40',
                  !locked && 'cursor-pointer hover:border-primary/60',
                  selSlot === slot && 'border-solid border-primary bg-accent ring-2 ring-primary/30',
                  overSlot === slot && 'border-solid border-primary bg-accent ring-2 ring-primary/40',
                  mark && 'border-transparent shadow-none',
                  locked && 'cursor-default',
                )}
              >
                <span className="min-w-0 flex-1 break-words">
                  {filled ? <InlineMarkdown source={block.pairs[chip]![1]} /> : selSlot === slot ? 'Now pick an answer' : 'Drop or tap an answer'}
                </span>
                {mark ? (
                  <MarkIcon mark={mark} />
                ) : (
                  filled && !locked && <X aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
                )}
              </button>
              {state.status === 'revealed' && !grade.perPair[slot] && (
                <span className="px-2 pb-1 text-sm font-medium text-success-foreground sm:col-span-3 sm:text-right">
                  <span className="sr-only">Correct match: </span>
                  <span aria-hidden>→ </span>
                  <InlineMarkdown source={block.pairs[slot]![1]} />
                </span>
              )}
            </li>
          )
        })}
      </ul>

      {!locked && (
        <div
          className={cn(
            'mt-4 rounded-xl border border-dashed p-3 transition-colors',
            pool.length === 0 && 'py-2.5',
            dragChip !== null && assignment.includes(dragChip) && 'border-primary bg-accent/40',
          )}
          onDragOver={(e) => {
            if (dragChip === null || !assignment.includes(dragChip)) return
            e.preventDefault()
          }}
          onDrop={(e) => {
            e.preventDefault()
            if (dragChip !== null) {
              const slot = assignment.indexOf(dragChip)
              if (slot !== -1) unplace(slot)
            }
            setDragChip(null)
          }}
        >
          <p className="mb-2 px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {pool.length ? 'Answers' : 'All answers placed'}
          </p>
          {pool.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label="Answers to place">
              {pool.map((chip) => (
                <li key={chip}>
                  <button
                    type="button"
                    onClick={() => onChip(chip)}
                    aria-pressed={selChip === chip}
                    {...dragProps(chip)}
                    className={cn(
                      'max-w-full cursor-grab rounded-lg border bg-card px-3 py-2 text-left text-sm leading-snug font-medium shadow-card transition-[border-color,background-color,box-shadow,transform,opacity] outline-none hover:border-primary/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing',
                      selChip === chip && '-translate-y-0.5 border-primary bg-accent text-accent-foreground shadow-raised ring-2 ring-primary/30',
                      dragChip === chip && 'opacity-40',
                    )}
                  >
                    <InlineMarkdown source={block.pairs[chip]![1]} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="sr-only" aria-live="assertive">
        {announcement}
      </div>
    </BlockShell>
  )
}
