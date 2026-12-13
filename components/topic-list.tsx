import Link from 'next/link'
import { ArrowRight, Clock, Layers } from 'lucide-react'

export interface TopicListItem {
  slug: string
  title: string
  emoji?: string
  tagline: string
  categoryName: string
  estHours: number
  moduleCount: number
}

/** Grid of available courses. Presentational only; data comes from lib/content at build time. */
export function TopicList({ topics }: { topics: TopicListItem[] }) {
  if (topics.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed p-8 text-center">
        <p className="font-medium">No courses yet</p>
        <p className="mt-1 text-sm text-muted-foreground">Courses appear here as soon as they are published.</p>
      </div>
    )
  }
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {topics.map((t) => (
        <li key={t.slug}>
          <Link
            href={`/learn/${t.slug}`}
            className="group flex h-full flex-col rounded-2xl border bg-card p-5 text-card-foreground shadow-sm transition-[box-shadow,transform] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none dark:shadow-none"
          >
            <div className="flex items-start justify-between gap-3">
              <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-accent text-2xl">
                {t.emoji ?? '📘'}
              </span>
              <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">
                {t.categoryName}
              </span>
            </div>
            <h3 className="mt-4 text-lg font-semibold tracking-tight">{t.title}</h3>
            <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{t.tagline}</p>
            <div className="mt-auto flex items-center gap-4 pt-5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Layers className="size-3.5" aria-hidden />
                {t.moduleCount} modules
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-3.5" aria-hidden />
                {t.estHours} h
              </span>
              <ArrowRight
                className="ml-auto size-4 text-primary transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                aria-hidden
              />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}
