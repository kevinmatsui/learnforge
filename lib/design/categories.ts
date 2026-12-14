/**
 * Per-category visual identity (docs/DESIGN.md "Each catalog category gets its own hue for covers, chips and icons").
 * Hues are OKLCH hue angles spaced ~25 degrees apart around the wheel so neighbouring categories never look alike.
 * Lightness/chroma come from the active theme (see `.cat-scope` in app/globals.css), so one hue works in light and dark.
 */
import {
  BookOpen,
  BrainCircuit,
  Briefcase,
  CodeXml,
  Dices,
  FlaskConical,
  HeartPulse,
  Landmark,
  Languages,
  type LucideIcon,
  Music,
  Palette,
  PiggyBank,
  ShieldCheck,
  Sigma,
  Sprout,
} from 'lucide-react'
import type { CSSProperties } from 'react'

export interface CategoryStyle {
  /** OKLCH hue angle, 0-360. */
  hue: number
  icon: LucideIcon
}

export const CATEGORY_STYLES = {
  'math-data': { hue: 250, icon: Sigma },
  programming: { hue: 222, icon: CodeXml },
  'ai-ml': { hue: 300, icon: BrainCircuit },
  cybersecurity: { hue: 196, icon: ShieldCheck },
  science: { hue: 170, icon: FlaskConical },
  health: { hue: 15, icon: HeartPulse },
  business: { hue: 62, icon: Briefcase },
  finance: { hue: 145, icon: PiggyBank },
  languages: { hue: 350, icon: Languages },
  music: { hue: 325, icon: Music },
  arts: { hue: 38, icon: Palette },
  humanities: { hue: 88, icon: Landmark },
  'life-skills': { hue: 118, icon: Sprout },
  'games-hobbies': { hue: 272, icon: Dices },
} as const satisfies Record<string, CategoryStyle>

export type CategoryId = keyof typeof CATEGORY_STYLES

/** Neutral fallback for unknown categories (e.g. a topic added before its category is styled): brand hue, book icon. */
export const FALLBACK_CATEGORY_STYLE: CategoryStyle = { hue: 277, icon: BookOpen }

export function getCategoryStyle(id: string | undefined): CategoryStyle {
  if (id && Object.hasOwn(CATEGORY_STYLES, id)) return CATEGORY_STYLES[id as CategoryId]
  return FALLBACK_CATEGORY_STYLE
}

/**
 * Inline style that scopes the `cat` colour utilities (bg-cat, bg-cat-soft, text-cat-fg, border-cat) to a category.
 * Use together with the `cat-scope` class.
 */
export function categoryVars(id: string | undefined): CSSProperties {
  return { '--cat-h': String(getCategoryStyle(id).hue) } as CSSProperties
}
