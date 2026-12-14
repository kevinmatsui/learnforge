import { ArrowLeft, ArrowRight } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { Badge } from '@/components/ui/badge'
import { getLesson, getTopic, listDoneSlugs } from '@/lib/content/load'
import type { Block } from '@/lib/content/schema'
import { BLOCK_META, BLOCK_TYPES, type BlockType } from '@/lib/design/blocks'

import { BlockPlayground } from './playground'

export const metadata: Metadata = {
  title: 'Lesson blocks',
  description: 'Every lesson block type, rendered from real course content.',
  robots: { index: false },
}

const GOLDEN = 'intro-statistics'

interface Sample {
  block: Block
  source: string
}

/** Scores candidates so the gallery shows the richest example of each type (hints, feedback, more steps). */
function richness(b: Block): number {
  switch (b.type) {
    case 'mcq':
      return (b.hint ? 2 : 0) + (b.feedback ? 1 : 0)
    case 'multi':
    case 'fill':
      return b.hint ? 1 : 0
    default:
      return 0
  }
}

/** One sample per block type, preferring the golden topic, then the richest candidate. */
function collectSamples() {
  const slugs = listDoneSlugs().sort((a, b) => (a === GOLDEN ? -1 : b === GOLDEN ? 1 : 0))
  const best = new Map<BlockType, Sample & { score: number }>()
  const lessons: { slug: string; title: string; lessons: { id: string; title: string }[] }[] = []
  for (const slug of slugs) {
    const topic = getTopic(slug)
    if (!topic) continue
    const authored = topic.modules.flatMap((m) => m.lessons).filter((l) => l.authored)
    lessons.push({ slug, title: topic.title, lessons: authored.map((l) => ({ id: l.id, title: l.title })) })
    for (const ref of authored) {
      const lesson = getLesson(slug, ref.id)
      for (const block of lesson?.blocks ?? []) {
        const type = block.type as BlockType
        // Golden topic wins ties; others only replace it when strictly richer.
        const score = richness(block) * 10 + (slug === GOLDEN ? 1 : 0)
        const current = best.get(type)
        if (!current || score > current.score) best.set(type, { block, source: `${topic.title} · ${ref.id}`, score })
      }
    }
  }
  return { best, lessons }
}

/** Hand-made blocks that exercise fallback states. Not course content. */
const FALLBACKS: { title: string; note: string; block: Block }[] = [
  {
    title: 'Diagram that fails to render',
    note: 'Invalid Mermaid source shows the error fallback with the caption and source.',
    block: { type: 'diagram', mermaid: 'flowchart LR\n  A[Start --> ((broken', caption: 'A broken diagram still keeps its caption.' },
  },
  {
    title: 'Code that never finishes',
    note: 'An infinite loop is stopped after 2 seconds; the page stays responsive.',
    block: {
      type: 'code',
      language: 'js',
      prompt: 'This loop never ends. Run it, then fix the condition so it prints 1, 2 and 3.',
      starter: 'let i = 1\nwhile (i > 0) {\n  i++\n}\nconsole.log(i)',
      expectedOutput: '1\n2\n3',
    },
  },
]

export default function BlocksGalleryPage() {
  const { best, lessons } = collectSamples()
  const missing = BLOCK_TYPES.filter((t) => !best.has(t))

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href="/design"
        className="inline-flex items-center gap-1.5 rounded-md text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Design system
      </Link>
      <header className="mt-6">
        <Badge variant="brand">Internal</Badge>
        <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Lesson blocks</h1>
        <p className="mt-4 text-lg text-pretty text-muted-foreground">
          All {BLOCK_TYPES.length} block types, rendered from real course content. Every one is interactive: answer,
          drag, flip and run them. The line under a practice block shows what it reports to the lesson.
        </p>
      </header>

      <nav aria-label="Block types" className="mt-8">
        <ul className="flex flex-wrap gap-2">
          {BLOCK_TYPES.map((t) => (
            <li key={t}>
              <a
                href={`#block-${t}`}
                className="inline-flex h-8 items-center rounded-full border px-3 font-mono text-[13px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                {t}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-10 space-y-12">
        {BLOCK_TYPES.map((type, i) => {
          const sample = best.get(type)
          return (
            <section key={type} id={`block-${type}`} aria-labelledby={`block-${type}-h`} className="scroll-mt-6">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-1">
                <h2 id={`block-${type}-h`} className="font-mono text-sm font-semibold">
                  {type} <span className="font-sans font-normal text-muted-foreground">· {BLOCK_META[type].label}</span>
                </h2>
                {sample && <p className="text-xs text-muted-foreground">{sample.source}</p>}
              </div>
              {sample ? (
                <BlockPlayground block={sample.block} position={`${i + 1} of ${BLOCK_TYPES.length}`} />
              ) : (
                <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
                  No course on main uses this block type yet.
                </p>
              )}
            </section>
          )
        })}
      </div>

      <section aria-labelledby="fallbacks-h" className="mt-16 border-t pt-12">
        <h2 id="fallbacks-h" className="font-serif text-2xl font-semibold tracking-tight">
          Fallback states
        </h2>
        <p className="mt-2 text-muted-foreground">What learners see when something goes wrong.</p>
        <div className="mt-8 space-y-12">
          {FALLBACKS.map((f) => (
            <section key={f.title} aria-label={f.title}>
              <div className="mb-3 px-1">
                <h3 className="text-sm font-semibold">{f.title}</h3>
                <p className="text-xs text-muted-foreground">{f.note}</p>
              </div>
              <BlockPlayground block={f.block} />
            </section>
          ))}
        </div>
      </section>

      <section aria-labelledby="lessons-h" className="mt-16 border-t pt-12">
        <h2 id="lessons-h" className="font-serif text-2xl font-semibold tracking-tight">
          Every authored lesson
        </h2>
        <p className="mt-2 text-muted-foreground">
          Preview all blocks of a lesson, plus its end-of-lesson check, on one page.
          {missing.length > 0 && ` Not yet used by any course: ${missing.join(', ')}.`}
        </p>
        <div className="mt-8 grid gap-8 sm:grid-cols-2">
          {lessons.map((t) => (
            <div key={t.slug}>
              <h3 className="font-semibold">{t.title}</h3>
              <ul className="mt-2 space-y-1">
                {t.lessons.map((l) => (
                  <li key={l.id}>
                    <Link
                      href={`/design/blocks/${t.slug}/${l.id}`}
                      className="group inline-flex items-baseline gap-2 rounded text-sm text-muted-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      <span className="font-mono text-xs">{l.id}</span>
                      <span>{l.title}</span>
                      <ArrowRight aria-hidden className="size-3 self-center opacity-0 transition-opacity group-hover:opacity-100" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
