import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { getLesson, getTopic, listDoneSlugs } from '@/lib/content/load'

import { BlockPlayground } from '../../playground'

export const dynamicParams = false

export function generateStaticParams() {
  return listDoneSlugs().flatMap((slug) =>
    (getTopic(slug)?.modules ?? [])
      .flatMap((m) => m.lessons)
      .filter((l) => l.authored)
      .map((l) => ({ slug, lessonId: l.id })),
  )
}

type Props = { params: Promise<{ slug: string; lessonId: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lessonId } = await params
  const lesson = getLesson(slug, lessonId)
  return { title: lesson ? `Blocks: ${lesson.title}` : 'Blocks', robots: { index: false } }
}

/** Internal preview: every block of one lesson, then its check (one attempt per question, as in the real check). */
export default async function LessonBlocksPreview({ params }: Props) {
  const { slug, lessonId } = await params
  const topic = getTopic(slug)
  const lesson = getLesson(slug, lessonId)
  if (!topic || !lesson) notFound()
  const n = lesson.blocks.length

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href="/design/blocks"
        className="inline-flex items-center gap-1.5 rounded-md text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Lesson blocks
      </Link>
      <header className="mt-6">
        <p className="text-sm text-muted-foreground">
          {topic.emoji} {topic.title} · <span className="font-mono">{lesson.id}</span>
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-balance">{lesson.title}</h1>
      </header>
      <div className="mt-8 space-y-6" data-testid="lesson-blocks">
        {lesson.blocks.map((block, i) => (
          <BlockPlayground key={i} block={block} position={`${i + 1} of ${n}`} />
        ))}
      </div>
      <h2 className="mt-14 font-serif text-2xl font-semibold tracking-tight">Check</h2>
      <div className="mt-6 space-y-6" data-testid="lesson-check">
        {lesson.check.map((block, i) => (
          <BlockPlayground key={i} block={block} position={`${i + 1} of ${lesson.check.length}`} maxAttempts={1} />
        ))}
      </div>
    </div>
  )
}
