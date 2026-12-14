'use client'

import { useId, useState } from 'react'

import { BlockShell, type BlockFeedbackData } from '@/components/block-shell'
import { InlineMarkdown } from '@/components/markdown'
import { gradeMcq } from '@/lib/blocks'
import type { McqBlock } from '@/lib/content/schema'

import { Explain, HintPanel, OptionRow, promptParts, QuestionActions, useAttempts, type GradedBlockProps, type RowMark } from './shared'

/** Single-answer multiple choice with per-option feedback, a hint and a retry. */
export function Mcq({ block, onResult, position, className, maxAttempts }: GradedBlockProps<McqBlock>) {
  const name = useId()
  const { state, resolved, submit, retry, hint, reveal } = useAttempts(onResult, maxAttempts)
  const [choice, setChoice] = useState<number | null>(null)
  /** Options already tried and wrong (kept marked and disabled while retrying). */
  const [eliminated, setEliminated] = useState<number[]>([])
  const { title, body } = promptParts(block.prompt)

  const check = () => {
    if (choice === null) return
    const ok = gradeMcq(block.answer, choice)
    if (!ok) setEliminated((e) => [...e, choice])
    submit(ok)
  }
  const tryAgain = () => {
    setChoice(null)
    retry()
  }

  const optionNote = (i: number) => block.feedback?.[i]

  const markFor = (i: number): RowMark => {
    if (resolved) {
      if (i === block.answer) return 'correct'
      if (i === choice || eliminated.includes(i)) return 'wrong'
      return null
    }
    if (eliminated.includes(i)) return state.status === 'retry' && i === choice ? 'wrong' : 'eliminated'
    return null
  }

  const noteFor = (i: number) => {
    const note = optionNote(i)
    if (!note) return undefined
    // While retrying, the current pick's feedback is in the feedback panel; earlier wrong picks keep theirs inline.
    // Once resolved: the right answer and everything the learner picked.
    const picked = eliminated.includes(i) || i === choice
    if (resolved ? picked || i === block.answer : picked && !(state.status === 'retry' && i === choice))
      return <InlineMarkdown source={note} />
    return undefined
  }

  let feedback: BlockFeedbackData | null = null
  if (state.status === 'correct') {
    feedback = { status: 'correct', title: 'Correct!', body: <Explain text={block.explain} /> }
  } else if (state.status === 'revealed') {
    feedback = {
      status: 'incorrect',
      title: 'Not this time',
      body: (
        <Explain
          text={block.explain}
          lead={
            <p>
              The answer is <strong className="font-semibold">{String.fromCharCode(65 + block.answer)}</strong>:{' '}
              <InlineMarkdown source={block.options[block.answer]!} />
            </p>
          }
        />
      ),
    }
  } else if (state.status === 'retry') {
    feedback = {
      status: 'incorrect',
      title: 'Not quite',
      body: choice !== null && optionNote(choice) ? <InlineMarkdown source={optionNote(choice)!} /> : 'Have another look and try again.',
    }
  }

  return (
    <BlockShell
      type="mcq"
      title={title}
      position={position}
      className={className}
      feedback={feedback}
      footer={
        <QuestionActions
          state={state}
          canCheck={choice !== null}
          onCheck={check}
          onRetry={tryAgain}
          onReveal={reveal}
          hint={block.hint}
          onHint={hint}
        />
      }
    >
      {body}
      <fieldset>
        <legend className="sr-only">{title ? block.prompt : 'Choose one answer'}</legend>
        <div className="grid gap-2.5">
          {block.options.map((opt, i) => (
            <OptionRow
              key={i}
              kind="radio"
              name={name}
              index={i}
              label={opt}
              checked={choice === i}
              disabled={resolved || state.status === 'retry' || eliminated.includes(i)}
              mark={markFor(i)}
              note={noteFor(i)}
              onChange={() => setChoice(i)}
            />
          ))}
        </div>
      </fieldset>
      <HintPanel hint={block.hint} show={state.usedHint} />
    </BlockShell>
  )
}
