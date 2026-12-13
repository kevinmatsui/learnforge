import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Check, Clock } from 'lucide-react'

import { getCategoryName, getTopicSummary, listDoneSlugs } from '@/lib/content/load'

// Every done topic is pre-rendered at build time; unknown slugs 404.
export const dynamicParams = false

export function generateStaticParams() {
  return listDoneSlugs().map((slug) => ({ slug }))
}

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const topic = getTopicSummary((await params).slug)
  return topic ? { title: topic.title, description: topic.tagline } : {}
}

export default async function TopicPage({ params }: Props) {
  const topic = getTopicSummary((await params).slug)
  if (!topic) notFound()

  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 rounded-md text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <ArrowLeft className="size-4" aria-hidden />
        All courses
      </Link>

      <header className="mt-6">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <span aria-hidden className="text-3xl">
            {topic.emoji ?? '📘'}
          </span>
          <span>{getCategoryName(topic.category)}</span>
          <span aria-hidden>·</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" aria-hidden />
            {topic.estHours} hours
          </span>
        </div>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{topic.title}</h1>
        <p className="mt-3 text-lg text-pretty text-muted-foreground">{topic.tagline}</p>
        <p className="mt-6 max-w-prose leading-relaxed">{topic.description}</p>
      </header>

      {topic.outcomes.length > 0 && (
        <section aria-labelledby="outcomes-heading" className="mt-10">
          <h2 id="outcomes-heading" className="text-lg font-semibold tracking-tight">
            What you&apos;ll be able to do
          </h2>
          <ul className="mt-4 space-y-2.5">
            {topic.outcomes.map((o) => (
              <li key={o} className="flex gap-3 leading-relaxed">
                <Check className="mt-1 size-4 shrink-0 text-success" aria-hidden />
                <span>{o}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="modules-heading" className="mt-10">
        <h2 id="modules-heading" className="text-lg font-semibold tracking-tight">
          Modules
        </h2>
        <ol className="mt-4 space-y-3">
          {topic.modules.map((m, i) => (
            <li key={m.id} className="flex gap-4 rounded-2xl border bg-card p-4 shadow-sm dark:shadow-none">
              <span
                aria-hidden
                className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-sm font-semibold text-accent-foreground"
              >
                {i + 1}
              </span>
              <div className="min-w-0">
                <h3 className="font-medium">{m.title}</h3>
                <p className="mt-0.5 text-sm text-muted-foreground">{m.summary}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {m.lessonCount} {m.lessonCount === 1 ? 'lesson' : 'lessons'}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </article>
  )
}
