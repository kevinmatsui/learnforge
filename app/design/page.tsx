import { ArrowRight, BookOpen, Inbox, Play, SearchX, WifiOff } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import type * as React from 'react'

import { BlockShell } from '@/components/block-shell'
import { CategoryChip, CategoryIcon } from '@/components/category-chip'
import { ThemeSelect } from '@/components/theme-toggle'
import { TopicCard, TopicCardSkeleton, type TopicCardData } from '@/components/topic-card'
import { TopicCover } from '@/components/topic-cover'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { MasteryBar } from '@/components/ui/mastery-bar'
import { ProgressBar, SegmentedProgress } from '@/components/ui/progress-bar'
import { ProgressRing } from '@/components/ui/progress-ring'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'
import { StreakFlame } from '@/components/ui/streak-flame'
import { getCatalog, getCategoryName, isDone, listDoneTopics } from '@/lib/content/load'
import { COVER_PATTERNS } from '@/lib/covers'
import { CATEGORY_STYLES, categoryVars } from '@/lib/design/categories'
import { DURATION, TYPE_SCALE } from '@/lib/design/tokens'

import { ChipsDemo, IconButtonsDemo, OverlayDemo, TabsDemo, ThemePane, XPDemo } from './demos'

export const metadata: Metadata = {
  title: 'Design system',
  description: 'Every LearnForge component and token, in light and dark.',
  robots: { index: false },
}

const SECTIONS = [
  ['color', 'Color'],
  ['type', 'Type'],
  ['shape', 'Shape & motion'],
  ['buttons', 'Buttons'],
  ['badges', 'Badges & chips'],
  ['cards', 'Cards'],
  ['navigation', 'Tabs & overlays'],
  ['progress', 'Progress'],
  ['rewards', 'Streaks & XP'],
  ['states', 'Empty & loading'],
  ['blocks', 'Block shell'],
  ['topic-cards', 'Topic cards'],
  ['covers', 'Covers'],
] as const

function Section({
  id,
  title,
  description,
  stack = false,
  children,
}: {
  id: string
  title: string
  description: string
  /** Stack the two theme panes vertically (wide specimens). */
  stack?: boolean
  children: React.ReactNode
}) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-6 border-t py-12 first:border-t-0 sm:py-16">
      <h2 id={`${id}-h`} className="font-serif text-2xl font-semibold tracking-tight">
        {title}
      </h2>
      <p className="mt-2 max-w-2xl text-pretty text-muted-foreground">{description}</p>
      <div className={stack ? 'mt-8 grid gap-4' : 'mt-8 grid gap-4 lg:grid-cols-2'}>
        <ThemePane theme="light">{children}</ThemePane>
        <ThemePane theme="dark">{children}</ThemePane>
      </div>
    </section>
  )
}

function Label({ children }: { children: React.ReactNode }) {
  return <p className="mb-3 text-xs font-medium text-muted-foreground">{children}</p>
}

const SWATCHES = [
  ['background', 'bg-background'],
  ['card', 'bg-card'],
  ['muted', 'bg-muted'],
  ['foreground', 'bg-foreground'],
  ['primary', 'bg-primary'],
  ['accent', 'bg-accent'],
  ['success', 'bg-success'],
  ['danger', 'bg-danger'],
  ['warning', 'bg-warning'],
  ['streak', 'bg-streak'],
  ['xp', 'bg-xp'],
  ['border', 'bg-border'],
] as const

export default function DesignPage() {
  const catalog = getCatalog()
  const done: TopicCardData[] = listDoneTopics().map((t) => ({
    slug: t.slug,
    title: t.title,
    category: t.category,
    categoryName: getCategoryName(t.category),
    emoji: t.emoji,
    tagline: t.tagline,
    estHours: t.estHours,
    moduleCount: t.modules.length,
  }))
  const soon = catalog.topics.find((t) => !isDone(t.slug))
  const comingSoon: TopicCardData | undefined = soon && {
    slug: soon.slug,
    title: soon.title,
    category: soon.category,
    categoryName: getCategoryName(soon.category),
    comingSoon: true,
  }
  const featured = done[0]
  const coverSamples = catalog.categories.map((c) => catalog.topics.find((t) => t.category === c.id)).filter((t) => !!t)

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="max-w-3xl">
        <Badge variant="brand">Internal</Badge>
        <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          Design system
        </h1>
        <p className="mt-4 text-lg text-pretty text-muted-foreground">
          Tokens and components from <code className="font-mono text-[0.9em]">docs/DESIGN.md</code>, each shown in light
          and dark. Warm, confident, calm: typography does most of the work.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <ThemeSelect />
          <span className="text-sm text-muted-foreground">Page theme. Saved on this device; System by default.</span>
        </div>
        <Link
          href="/design/blocks"
          className="mt-4 inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          Lesson blocks gallery
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </header>

      {/* On mobile the chips scroll sideways; the edge fade hints there is more. */}
      <nav
        aria-label="Sections"
        className="mt-10 -mx-4 overflow-x-auto px-4 [mask-image:linear-gradient(to_right,transparent,black_1rem,black_calc(100%-2.5rem),transparent)] sm:mx-0 sm:px-0 sm:[mask-image:none]"
      >
        <ul className="flex gap-2 sm:flex-wrap">
          {SECTIONS.map(([id, label]) => (
            <li key={id}>
              <a
                href={`#${id}`}
                className="inline-flex h-8 items-center rounded-full border px-3 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-4">
        <Section
          id="color"
          title="Color"
          description="Zinc neutrals, one indigo-violet brand accent, and gentle semantic colors. Every category has its own hue for covers, chips and icons."
        >
          <Label>Core tokens</Label>
          <ul className="grid grid-cols-3 gap-3 @md:grid-cols-4 @xl:grid-cols-6">
            {SWATCHES.map(([name, cls]) => (
              <li key={name}>
                <span className={`block h-12 rounded-xl border ${cls}`} />
                <span className="mt-1.5 block truncate text-xs text-muted-foreground">{name}</span>
              </li>
            ))}
          </ul>
          <Label>
            <span className="mt-6 block">Category hues</span>
          </Label>
          <ul className="flex flex-wrap gap-2">
            {catalog.categories.map((c) => (
              <li key={c.id}>
                <CategoryChip id={c.id} name={c.name} />
              </li>
            ))}
          </ul>
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Category icons">
            {Object.keys(CATEGORY_STYLES).map((id) => (
              <li key={id}>
                <CategoryIcon id={id} />
              </li>
            ))}
          </ul>
        </Section>

        <Section
          id="type"
          title="Type"
          description="Inter for the interface, Source Serif 4 for lesson headings, JetBrains Mono for code. Scale 12/14/16/18/22/28/36/48."
        >
          <ul className="space-y-2">
            {TYPE_SCALE.slice()
              .reverse()
              .map((t) => (
                <li key={t.token} className="flex items-baseline gap-4">
                  <span className="w-10 shrink-0 text-xs tabular-nums text-muted-foreground">{t.px}</span>
                  <span className={`${t.token} truncate font-semibold tracking-tight`}>Learn anything</span>
                </li>
              ))}
          </ul>
          <div className="mt-8 rounded-xl border bg-card p-5">
            <h3 className="font-serif text-2xl font-semibold tracking-tight">Why the median resists outliers</h3>
            <p className="mt-3 prose-measure text-pretty">
              The mean uses every value, so one extreme number pulls it toward itself. The median only cares about the
              middle position, so a single billionaire walking into a coffee shop barely moves it.
            </p>
            <p className="mt-3 font-mono text-sm text-muted-foreground">median([2, 3, 4, 100]) = 3.5</p>
          </div>
        </Section>

        <Section
          id="shape"
          title="Shape & motion"
          description="4px spacing grid, 12-16px card radius, soft shadows in light mode and subtle borders in dark. Motion is 150-250ms ease-out with a spring for flips and drag, and turns off with reduced motion."
        >
          <Label>Elevation</Label>
          <div className="grid grid-cols-3 gap-3">
            {(['shadow-card', 'shadow-raised', 'shadow-overlay'] as const).map((s) => (
              <div
                key={s}
                className={`grid h-20 place-items-center rounded-2xl border bg-card text-xs text-muted-foreground ${s}`}
              >
                {s.replace('shadow-', '')}
              </div>
            ))}
          </div>
          <Label>
            <span className="mt-6 block">Radius</span>
          </Label>
          <div className="flex flex-wrap items-end gap-3">
            {(['rounded-md', 'rounded-lg', 'rounded-xl', 'rounded-2xl', 'rounded-3xl', 'rounded-full'] as const).map(
              (r) => (
                <div key={r} className="text-center">
                  <div className={`size-12 border-2 border-primary/40 bg-accent ${r}`} />
                  <span className="mt-1 block text-[11px] text-muted-foreground">{r.replace('rounded-', '')}</span>
                </div>
              ),
            )}
          </div>
          <Label>
            <span className="mt-6 block">Motion (hover the tiles)</span>
          </Label>
          <div className="flex flex-wrap gap-3">
            {Object.entries(DURATION).map(([name, ms]) => (
              <div
                key={name}
                className="grid h-14 w-24 cursor-default place-items-center rounded-xl bg-accent text-xs font-medium text-accent-foreground transition-transform ease-out hover:-translate-y-1"
                style={{ transitionDuration: `${ms}ms` }}
              >
                {name} {ms}ms
              </div>
            ))}
            <div className="grid h-14 w-24 cursor-default place-items-center rounded-xl bg-primary text-xs font-medium text-primary-foreground transition-transform duration-500 ease-spring hover:scale-110">
              spring
            </div>
          </div>
        </Section>

        <Section
          id="buttons"
          title="Buttons"
          description="One primary action per screen. The xl size is the thumb-reachable lesson action on mobile."
        >
          <div className="flex flex-wrap items-center gap-2">
            <Button>Continue</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="soft">Soft</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="link">Link</Button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button variant="success">
              <BookOpen aria-hidden />
              Check answer
            </Button>
            <Button variant="destructive">Reset progress</Button>
            <Button variant="destructive-solid">Yes, reset</Button>
            <Button disabled>Disabled</Button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button size="sm">Small</Button>
            <Button>Default</Button>
            <Button size="lg">Large</Button>
          </div>
          <Button size="xl" className="mt-3 w-full @md:w-auto">
            Continue
            <ArrowRight aria-hidden />
          </Button>
          <Label>
            <span className="mt-6 block">Icon buttons</span>
          </Label>
          <IconButtonsDemo />
        </Section>

        <Section
          id="badges"
          title="Badges & chips"
          description="Badges label; chips filter and expose their state with aria-pressed."
        >
          <div className="flex flex-wrap gap-2">
            <Badge>Neutral</Badge>
            <Badge variant="brand">New</Badge>
            <Badge variant="success">Tested out</Badge>
            <Badge variant="warning">Review first</Badge>
            <Badge variant="danger">Missed</Badge>
            <Badge variant="outline">Outline</Badge>
            <Badge variant="solid">Coming soon</Badge>
            <Badge size="sm" variant="brand">
              Small
            </Badge>
          </div>
          <div className="mt-5">
            <ChipsDemo />
          </div>
        </Section>

        <Section id="cards" title="Cards" description="16px radius. Interactive cards lift slightly on hover.">
          <div className="grid gap-4 @xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Daily goal</CardTitle>
                <CardDescription>10 minutes a day, 6 done today.</CardDescription>
              </CardHeader>
              <CardContent>
                <ProgressBar value={0.6} label="Daily goal" showValue />
              </CardContent>
            </Card>
            <Card interactive>
              <CardHeader>
                <CardTitle>5 reviews due</CardTitle>
                <CardDescription>Keep what you learned fresh. About 3 minutes.</CardDescription>
              </CardHeader>
              <CardFooter className="mt-5">
                <Button size="sm">
                  <Play aria-hidden />
                  Start review
                </Button>
              </CardFooter>
            </Card>
          </div>
        </Section>

        <Section
          id="navigation"
          title="Tabs & overlays"
          description="Segmented tabs, a dialog for confirmations, a bottom sheet for mobile panels, tooltips and toasts."
        >
          <TabsDemo />
          <div className="mt-6">
            <OverlayDemo />
          </div>
        </Section>

        <Section
          id="progress"
          title="Progress"
          description="Rings for goals, bars for courses, a segmented strip for lessons, and mastery with ticks at the placement thresholds (50%, 80%)."
        >
          <div className="flex flex-wrap items-center gap-5">
            <ProgressRing value={0} label="Daily goal, not started" />
            <ProgressRing value={0.35} label="Daily goal, 35%" />
            <ProgressRing value={0.7} label="Daily goal, 70%" tone="streak" />
            <ProgressRing value={1} label="Daily goal, complete" size={72} strokeWidth={7}>
              <span className="text-center leading-tight">
                10
                <span className="block text-[10px] font-medium text-muted-foreground">min</span>
              </span>
            </ProgressRing>
          </div>
          <div className="mt-6 space-y-4">
            <ProgressBar value={0.42} label="Course progress" showValue />
            <SegmentedProgress total={9} completed={4} label="Lesson progress" />
          </div>
          <div className="mt-6 grid gap-4 @md:grid-cols-2">
            <MasteryBar value={0} label="Probability" />
            <MasteryBar value={0.3} label="Charts" />
            <MasteryBar value={0.64} label="Describing data" />
            <MasteryBar value={0.92} label="Counting" />
          </div>
        </Section>

        <Section
          id="rewards"
          title="Streaks & XP"
          description="Quiet rewards. The flame lights once today's goal is met; XP counts up when earned."
        >
          <div className="flex flex-wrap items-center gap-3">
            <StreakFlame days={0} activeToday={false} />
            <StreakFlame days={7} activeToday />
            <StreakFlame days={12} activeToday={false} freezes={1} />
            <StreakFlame days={30} activeToday size="lg" />
          </div>
          <div className="mt-5">
            <XPDemo />
          </div>
        </Section>

        <Section
          id="states"
          title="Empty & loading"
          description="No dead ends: every empty or failed state explains itself and points somewhere useful."
        >
          <div className="grid gap-4 @xl:grid-cols-2">
            <EmptyState
              icon={Inbox}
              title="No reviews due"
              description="You're all caught up. New items appear after each lesson."
              action={<Button size="sm">Keep learning</Button>}
            />
            <EmptyState
              icon={SearchX}
              title="No topics match"
              description="Try a broader word, or ask for this topic to be added."
              action={
                <Button size="sm" variant="outline">
                  Request this topic
                </Button>
              }
            />
            <EmptyState
              icon={WifiOff}
              variant="plain"
              title="You're offline"
              description="Saved lessons still work. We'll sync when you're back."
              action={
                <Button size="sm" variant="outline">
                  Open saved lessons
                </Button>
              }
            />
            <div aria-busy="true" aria-label="Loading" className="space-y-4 rounded-2xl border bg-card p-5">
              <div className="flex items-center gap-3">
                <Skeleton className="size-10 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
              <SkeletonText lines={3} />
            </div>
          </div>
          <div className="mt-4 grid gap-4 @lg:grid-cols-2">
            <TopicCardSkeleton />
            <TopicCardSkeleton className="hidden @lg:flex" />
          </div>
        </Section>

        <Section
          id="blocks"
          title="Block shell"
          description="Wraps every lesson block: type eyebrow (accented for practice), serif title, 65-75ch copy, live feedback and one row of actions."
        >
          <div className="space-y-4">
            <BlockShell type="text" title="Mean vs. median" position="2 of 9">
              <p>
                The <strong>mean</strong> adds every value and divides by the count. The <strong>median</strong> is the
                middle value once the data is sorted.
              </p>
            </BlockShell>
            <BlockShell
              type="mcq"
              title="Which measure barely moves when one huge value is added?"
              position="3 of 9"
              feedback={{
                status: 'correct',
                title: 'Correct!',
                body: 'The median depends on the middle position, not on how extreme the largest value is.',
              }}
              footer={
                <Button size="xl" className="w-full @md:w-auto">
                  Continue
                  <ArrowRight aria-hidden />
                </Button>
              }
            >
              <ul className="space-y-2">
                {['Mean', 'Median', 'Range'].map((o) => (
                  <li
                    key={o}
                    className={
                      o === 'Median'
                        ? 'rounded-xl border-2 border-success bg-success-soft px-4 py-3 font-medium'
                        : 'rounded-xl border px-4 py-3'
                    }
                  >
                    {o}
                  </li>
                ))}
              </ul>
            </BlockShell>
            <BlockShell
              type="fill"
              position="4 of 9"
              feedback={{
                status: 'incorrect',
                title: 'Not quite',
                body: 'Sort the values first, then take the middle one.',
              }}
            >
              <p>The median of 7, 1, 3 is ___.</p>
            </BlockShell>
            <BlockShell
              type="slider"
              position="5 of 9"
              feedback={{ status: 'hint', title: 'Hint', body: 'Watch what happens to the mean as you drag past 50.' }}
            >
              <p>Drag the outlier and compare the two measures.</p>
            </BlockShell>
          </div>
        </Section>

        <Section
          id="topic-cards"
          title="Topic cards"
          description="Three sizes. Small for lists and search, medium for grids, large for the featured slot. Coming-soon topics are clearly marked and not links."
          stack
        >
          {featured && (
            <>
              <Label>Large</Label>
              <TopicCard topic={{ ...featured, progress: 0.35 }} size="lg" />
            </>
          )}
          <Label>
            <span className="mt-8 block">Medium</span>
          </Label>
          <div className="grid gap-4 @lg:grid-cols-2 @3xl:grid-cols-3">
            {done.map((t) => (
              <TopicCard key={t.slug} topic={t} />
            ))}
            {featured && <TopicCard topic={{ ...featured, progress: 0.6 }} />}
            {comingSoon && <TopicCard topic={comingSoon} />}
          </div>
          <Label>
            <span className="mt-8 block">Small</span>
          </Label>
          <div className="grid gap-2 @2xl:grid-cols-2">
            {done.map((t) => (
              <TopicCard key={t.slug} topic={t} size="sm" />
            ))}
            {featured && <TopicCard topic={{ ...featured, progress: 0.8 }} size="sm" />}
            {comingSoon && <TopicCard topic={comingSoon} size="sm" />}
          </div>
        </Section>

        <Section
          id="covers"
          title="Covers"
          description="Generated per topic: the category hue plus one of seven patterns, seeded by the slug. Same slug, same cover, everywhere."
          stack
        >
          <Label>One topic per category</Label>
          <ul className="grid grid-cols-2 gap-3 @xl:grid-cols-4 @4xl:grid-cols-7">
            {coverSamples.map((t) => (
              <li key={t.slug} className="cat-scope" style={categoryVars(t.category)}>
                <div className="aspect-[5/3] overflow-hidden rounded-xl">
                  <TopicCover slug={t.slug} category={t.category} />
                </div>
                <p className="mt-1.5 truncate text-xs font-medium">{t.title}</p>
                <p className="truncate text-[11px] text-cat-fg">{getCategoryName(t.category)}</p>
              </li>
            ))}
          </ul>
          <Label>
            <span className="mt-8 block">Patterns</span>
          </Label>
          <ul className="grid grid-cols-2 gap-3 @xl:grid-cols-4 @4xl:grid-cols-7">
            {COVER_PATTERNS.map((p, i) => (
              <li key={p}>
                <div className="aspect-[5/3] overflow-hidden rounded-xl">
                  <TopicCover
                    slug={`pattern-${p}`}
                    category={catalog.categories[i * 2]?.id ?? 'math-data'}
                    pattern={p}
                  />
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">{p}</p>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </div>
  )
}
