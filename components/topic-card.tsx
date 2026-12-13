import { ArrowRight, Clock, Layers } from 'lucide-react'
import Link from 'next/link'
import type * as React from 'react'

import { CategoryChip } from '@/components/category-chip'
import { TopicCover } from '@/components/topic-cover'
import { Badge } from '@/components/ui/badge'
import { ProgressBar } from '@/components/ui/progress-bar'
import { categoryVars } from '@/lib/design/categories'
import { cn } from '@/lib/utils'

export interface TopicCardData {
  slug: string
  title: string
  category: string
  categoryName: string
  emoji?: string
  tagline?: string
  estHours?: number
  moduleCount?: number
  /** e.g. "Beginner" */
  level?: string
  /** Not-done catalog topics render as "Coming soon" and are not links. */
  comingSoon?: boolean
  /** 0-1 when the learner has started the topic. */
  progress?: number
}

interface TopicCardProps {
  topic: TopicCardData
  /** sm: compact row (lists, search, related). md: grid card. lg: featured hero card. */
  size?: 'sm' | 'md' | 'lg'
  /** Defaults to /learn/<slug>. */
  href?: string
  /** lg only: call-to-action text. Defaults to "Continue" when progress > 0, else "Start learning". */
  cta?: string
  className?: string
}

const focusRing = 'outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50'

/** Wraps the card in a link for available topics, or a plain article for coming-soon ones. */
function Frame({
  topic,
  href,
  className,
  children,
}: {
  topic: TopicCardData
  href: string
  className: string
  children: React.ReactNode
}) {
  const shared = cn('cat-scope group relative min-w-0', className)
  if (topic.comingSoon) {
    return (
      <article
        aria-label={`${topic.title}, coming soon`}
        className={shared}
        style={categoryVars(topic.category)}
        data-coming-soon
      >
        {children}
      </article>
    )
  }
  return (
    <Link href={href} className={cn(shared, focusRing)} style={categoryVars(topic.category)}>
      {children}
    </Link>
  )
}

function Meta({ topic, className }: { topic: TopicCardData; className?: string }) {
  const items: React.ReactNode[] = []
  if (topic.moduleCount)
    items.push(
      <span key="m" className="inline-flex items-center gap-1.5">
        <Layers className="size-3.5" aria-hidden />
        {topic.moduleCount} {topic.moduleCount === 1 ? 'module' : 'modules'}
      </span>,
    )
  if (topic.estHours)
    items.push(
      <span key="h" className="inline-flex items-center gap-1.5">
        <Clock className="size-3.5" aria-hidden />
        {topic.estHours} h
      </span>,
    )
  if (topic.level) items.push(<span key="l">{topic.level}</span>)
  if (items.length === 0) return null
  return (
    <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground', className)}>
      {items}
    </div>
  )
}

function EmojiBadge({ emoji, className }: { emoji?: string; className?: string }) {
  if (!emoji) return null
  return (
    <span
      aria-hidden
      className={cn(
        'grid place-items-center rounded-xl bg-card/95 shadow-raised ring-1 ring-black/5 dark:ring-white/10',
        className,
      )}
    >
      {emoji}
    </span>
  )
}

function ComingSoon({ className }: { className?: string }) {
  return (
    <Badge variant="solid" size="sm" className={cn('bg-card/95 text-foreground shadow-card', className)}>
      Coming soon
    </Badge>
  )
}

/** Topic card in three sizes; cover art, category hue, emoji, meta and optional progress. */
export function TopicCard({ topic, size = 'md', href = `/learn/${topic.slug}`, cta, className }: TopicCardProps) {
  const hasProgress = topic.progress !== undefined && topic.progress > 0 && !topic.comingSoon

  if (size === 'sm') {
    return (
      <Frame
        topic={topic}
        href={href}
        className={cn(
          'flex items-center gap-3.5 rounded-2xl border bg-card p-2.5 pr-4 text-card-foreground transition-[background-color,border-color] duration-150 ease-out',
          !topic.comingSoon && 'hover:border-cat/40 hover:bg-cat-soft/40',
          className,
        )}
      >
        <span
          className={cn(
            'relative size-14 shrink-0 overflow-hidden rounded-xl',
            topic.comingSoon && 'opacity-60 grayscale-[.4]',
          )}
        >
          <TopicCover slug={topic.slug} category={topic.category} />
          {topic.emoji && (
            <span aria-hidden className="absolute inset-0 grid place-items-center text-2xl drop-shadow-sm">
              {topic.emoji}
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{topic.title}</span>
          <span className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
            <span className="truncate text-cat-fg">{topic.categoryName}</span>
            {topic.estHours ? (
              <>
                <span aria-hidden>·</span>
                <span className="shrink-0">{topic.estHours} h</span>
              </>
            ) : null}
            {topic.comingSoon && (
              <>
                <span aria-hidden>·</span>
                <span className="shrink-0">Coming soon</span>
              </>
            )}
          </span>
          {hasProgress && (
            <ProgressBar
              value={topic.progress!}
              label={`${topic.title} progress`}
              size="sm"
              tone="category"
              className="mt-2"
            />
          )}
        </span>
        {!topic.comingSoon && (
          <ArrowRight
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-hover:text-cat-fg"
          />
        )}
      </Frame>
    )
  }

  if (size === 'lg') {
    const ctaText = cta ?? (hasProgress ? 'Continue' : 'Start learning')
    // Container query: side-by-side once the card itself is wide enough, wherever it is placed.
    return (
      <div className={cn('@container', className)}>
        <Frame
          topic={topic}
          href={href}
          className={cn(
            'flex flex-col overflow-hidden rounded-3xl border bg-card text-card-foreground shadow-card transition-[box-shadow,transform] duration-200 ease-out @xl:flex-row',
            !topic.comingSoon && 'hover:-translate-y-0.5 hover:shadow-raised',
          )}
        >
          <div
            className={cn(
              'relative aspect-[16/9] @xl:aspect-auto @xl:min-h-72 @xl:w-[44%] @xl:shrink-0',
              topic.comingSoon && 'opacity-70 grayscale-[.4]',
            )}
          >
            <TopicCover slug={topic.slug} category={topic.category} className="absolute inset-0" />
            <EmojiBadge emoji={topic.emoji} className="absolute bottom-4 left-4 size-16 text-4xl" />
            {topic.comingSoon && <ComingSoon className="absolute top-4 left-4" />}
          </div>
          <div className="flex flex-1 flex-col p-6 @lg:p-8">
            <CategoryChip id={topic.category} name={topic.categoryName} />
            <h3 className="mt-4 font-serif text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-3xl">
              {topic.title}
            </h3>
            {topic.tagline && (
              <p className="mt-3 text-base leading-relaxed text-pretty text-muted-foreground">{topic.tagline}</p>
            )}
            <Meta topic={topic} className="mt-5" />
            {hasProgress && (
              <ProgressBar
                value={topic.progress!}
                label={`${topic.title} progress`}
                tone="category"
                showValue
                className="mt-5"
              />
            )}
            {!topic.comingSoon && (
              <div className="mt-6 @xl:mt-auto @xl:pt-6">
                <span className="inline-flex h-11 w-fit items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-card transition-colors duration-150 group-hover:bg-primary/90">
                  {ctaText}
                  <ArrowRight
                    aria-hidden
                    className="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                  />
                </span>
              </div>
            )}
          </div>
        </Frame>
      </div>
    )
  }

  return (
    <Frame
      topic={topic}
      href={href}
      className={cn(
        'flex h-full flex-col overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-card transition-[box-shadow,transform,border-color] duration-200 ease-out',
        !topic.comingSoon && 'hover:-translate-y-0.5 hover:shadow-raised dark:hover:border-cat/40',
        className,
      )}
    >
      <div className={cn('relative aspect-[5/2]', topic.comingSoon && 'opacity-70 grayscale-[.4]')}>
        <TopicCover slug={topic.slug} category={topic.category} className="absolute inset-0" />
        <EmojiBadge emoji={topic.emoji} className="absolute -bottom-5 left-5 size-12 text-2xl" />
        {topic.comingSoon && <ComingSoon className="absolute top-3 right-3" />}
      </div>
      <div className={cn('flex flex-1 flex-col p-5', topic.emoji ? 'pt-8' : 'pt-5')}>
        <p className="flex items-center gap-1.5 text-xs font-medium text-cat-fg">{topic.categoryName}</p>
        <h3 className="mt-1.5 text-lg leading-snug font-semibold tracking-tight text-balance">{topic.title}</h3>
        {topic.tagline && <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">{topic.tagline}</p>}
        {topic.comingSoon && !topic.tagline && (
          <p className="mt-1.5 text-sm text-muted-foreground">This course is being written. Check back soon.</p>
        )}
        <div className="mt-auto pt-5">
          {hasProgress ? (
            <ProgressBar
              value={topic.progress!}
              label={`${topic.title} progress`}
              size="sm"
              tone="category"
              showValue
            />
          ) : (
            <div className="flex items-center">
              <Meta topic={topic} />
              {!topic.comingSoon && (
                <ArrowRight
                  aria-hidden
                  className="ml-auto size-4 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-hover:text-cat-fg"
                />
              )}
            </div>
          )}
        </div>
      </div>
    </Frame>
  )
}

/** Loading placeholder matching the md card. */
export function TopicCardSkeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('flex flex-col overflow-hidden rounded-2xl border bg-card', className)}>
      <div className="aspect-[5/2] animate-shimmer bg-muted bg-[linear-gradient(90deg,transparent_0%,color-mix(in_oklch,var(--foreground)_6%,transparent)_50%,transparent_100%)] bg-[length:200%_100%]" />
      <div className="space-y-2.5 p-5 pt-8">
        <div className="h-3 w-20 rounded bg-muted" />
        <div className="h-4.5 w-3/4 rounded bg-muted" />
        <div className="h-3.5 w-full rounded bg-muted" />
        <div className="mt-5 h-3 w-1/2 rounded bg-muted" />
      </div>
    </div>
  )
}
