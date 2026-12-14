'use client'

import { useId, useState } from 'react'

import { BlockShell, type BlockFeedbackData } from '@/components/block-shell'
import { gradeMulti } from '@/lib/blocks'
import type { MultiBlock } from '@/lib/content/schema'

import {
  Explain,
  HintPanel,
  OptionRow,
  promptParts,
  QuestionActions,
  useAttempts,
  type GradedBlockProps,
  type RowMark,
} from './shared'

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Select-all-that-apply. */
export function Multi({ block, onResult, position, className, maxAttempts }: GradedBlockProps<MultiBlock>) {
  const name = useId()
  const { state, resolved, submit, retry, hint, reveal } = useAttempts(onResult, maxAttempts)
  const [selected, setSelected] = useState<number[]>([])
  const { title, body } = promptParts(block.prompt)
  const grade = gradeMulti(block.answers, selected, block.options.length)

  const toggle = (i: number) => setSelected((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i].sort()))

  const markFor = (i: number): RowMark => {
    if (!resolved) return null
    const m = grade.marks[i]
    return m === 'neutral' || m === undefined ? null : m
  }

  let feedback: BlockFeedbackData | null = null
  if (state.status === 'correct') {
    feedback = { status: 'correct', title: 'Correct, you found them all!', body: <Explain text={block.explain} /> }
  } else if (state.status === 'revealed') {
    feedback = {
      status: 'incorrect',
      title: 'Not this time',
      body: (
        <Explain
          text={block.explain}
          lead={<p>The correct answers are ticked in green{grade.missed ? '; dashed ones are the ones you missed' : ''}.</p>}
        />
      ),
    }
  } else if (state.status === 'retry') {
    const parts = [`You found ${grade.right} of ${plural(block.answers.length, 'correct answer')}`]
    if (grade.wrong) parts.push(`and picked ${plural(grade.wrong, 'option')} that ${grade.wrong === 1 ? "doesn't" : "don't"} fit`)
    feedback = { status: 'incorrect', title: 'Not quite', body: `${parts.join(' ')}. Adjust your picks and check again.` }
  }

  return (
    <BlockShell
      type="multi"
      title={title}
      position={position}
      className={className}
      feedback={feedback}
      footer={
        <QuestionActions
          state={state}
          canCheck={selected.length > 0}
          onCheck={() => submit(grade.correct)}
          onRetry={retry}
          onReveal={reveal}
          hint={block.hint}
          onHint={hint}
        />
      }
    >
      {body}
      <fieldset>
        <legend className="mb-3 text-sm text-muted-foreground">
          {title ? <span className="sr-only">{block.prompt} </span> : null}
          Select all that apply.
        </legend>
        <div className="grid gap-2.5">
          {block.options.map((opt, i) => (
            <OptionRow
              key={i}
              kind="checkbox"
              name={name}
              index={i}
              label={opt}
              checked={selected.includes(i)}
              disabled={resolved || state.status === 'retry'}
              mark={markFor(i)}
              onChange={() => toggle(i)}
            />
          ))}
        </div>
      </fieldset>
      <HintPanel hint={block.hint} show={state.usedHint} />
    </BlockShell>
  )
}
