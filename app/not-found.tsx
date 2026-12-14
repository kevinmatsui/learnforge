import { Compass, House } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { TopicCard } from '@/components/topic-card'
import { Button } from '@/components/ui/button'
import { getCategoryName, listDoneTopics } from '@/lib/content/load'

export const metadata: Metadata = { title: 'Page not found' }

/** Designed 404: says what happened, offers the two obvious ways forward, and a few real courses to jump into. */
export default function NotFound() {
  const suggestions = listDoneTopics()
    .slice(0, 3)
    .map((t) => ({
      slug: t.slug,
      title: t.title,
      category: t.category,
      categoryName: getCategoryName(t.category),
      emoji: t.emoji,
      tagline: t.tagline,
      estHours: t.estHours,
      moduleCount: t.modules.length,
    }))

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
      <div className="flex flex-col items-center text-center">
        <p
          aria-hidden
          className="bg-gradient-to-b from-primary to-primary/40 bg-clip-text font-serif text-[6rem] leading-none font-semibold tracking-tight text-transparent sm:text-[8rem]"
        >
          404
        </p>
        <h1 className="mt-4 font-serif text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
          This page isn&apos;t in the course map
        </h1>
        <p className="mt-3 max-w-md text-pretty text-muted-foreground">
          The link may be old, or the page may have moved. Your progress is untouched. Here are a few ways back in.
        </p>
        <div className="mt-8 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <Button size="lg" asChild>
            <Link href="/">
              <House aria-hidden />
              Go home
            </Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href="/explore">
              <Compass aria-hidden />
              Explore topics
            </Link>
          </Button>
        </div>
      </div>

      {suggestions.length > 0 && (
        <section aria-labelledby="nf-suggestions" className="mt-14">
          <h2 id="nf-suggestions" className="text-sm font-medium text-muted-foreground">
            Or start one of these courses
          </h2>
          <ul className="mt-3 grid gap-3">
            {suggestions.map((t) => (
              <li key={t.slug}>
                <TopicCard topic={t} size="sm" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
