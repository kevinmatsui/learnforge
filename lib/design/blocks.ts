/**
 * Presentation metadata for the 13 lesson block types (SPEC section 6): the eyebrow label and icon BlockShell shows,
 * and whether the block is practice (asks the learner to do something) or content.
 */
import {
  ArrowDownUp,
  BookOpen,
  CircleHelp,
  Layers,
  Lightbulb,
  Link2,
  ListChecks,
  ListOrdered,
  type LucideIcon,
  SlidersHorizontal,
  Sparkles,
  SquareTerminal,
  TextCursorInput,
  Workflow,
} from 'lucide-react'

export const BLOCK_TYPES = [
  'text',
  'callout',
  'example',
  'mcq',
  'multi',
  'fill',
  'order',
  'match',
  'flashcards',
  'slider',
  'diagram',
  'code',
  'recap',
] as const

export type BlockType = (typeof BLOCK_TYPES)[number]

export interface BlockMeta {
  label: string
  icon: LucideIcon
  practice: boolean
}

export const BLOCK_META: Record<BlockType, BlockMeta> = {
  text: { label: 'Read', icon: BookOpen, practice: false },
  callout: { label: 'Key idea', icon: Lightbulb, practice: false },
  example: { label: 'Worked example', icon: ListOrdered, practice: false },
  mcq: { label: 'Quick check', icon: CircleHelp, practice: true },
  multi: { label: 'Select all that apply', icon: ListChecks, practice: true },
  fill: { label: 'Fill in the blank', icon: TextCursorInput, practice: true },
  order: { label: 'Put in order', icon: ArrowDownUp, practice: true },
  match: { label: 'Match the pairs', icon: Link2, practice: true },
  flashcards: { label: 'Flashcards', icon: Layers, practice: true },
  slider: { label: 'Explore', icon: SlidersHorizontal, practice: true },
  diagram: { label: 'Diagram', icon: Workflow, practice: false },
  code: { label: 'Try the code', icon: SquareTerminal, practice: true },
  recap: { label: 'Recap', icon: Sparkles, practice: false },
}

/** Unknown block types (newer content than the app) still get a neutral frame rather than crashing. */
export function getBlockMeta(type: string): BlockMeta {
  return (
    (BLOCK_META as Record<string, BlockMeta | undefined>)[type] ?? { label: 'Lesson', icon: BookOpen, practice: false }
  )
}
