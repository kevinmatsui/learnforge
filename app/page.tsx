import { TopicList } from '@/components/topic-list'
import { getCatalog, getCategoryName, listDoneTopics } from '@/lib/content/load'

export default function HomePage() {
  const catalog = getCatalog()
  const topics = listDoneTopics().map((t) => ({
    slug: t.slug,
    title: t.title,
    category: t.category,
    emoji: t.emoji,
    tagline: t.tagline,
    categoryName: getCategoryName(t.category),
    estHours: t.estHours,
    moduleCount: t.modules.length,
  }))
  const comingSoon = catalog.topics.length - topics.length

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
      <section className="max-w-2xl">
        <p className="text-sm font-medium text-primary">Ready-made courses, not a blank chat box</p>
        <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          Learn almost anything, one clear step at a time.
        </h1>
        <p className="mt-4 text-lg text-pretty text-muted-foreground">
          Take a short placement check, skip what you already know, and work through bite-size lessons with practice in
          every one.
        </p>
      </section>

      <section aria-labelledby="courses-heading" className="mt-12">
        <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
          <h2 id="courses-heading" className="text-xl font-semibold tracking-tight">
            Available courses
          </h2>
          {comingSoon > 0 && (
            <p className="text-sm text-muted-foreground">
              {comingSoon} more across {catalog.categories.length} categories coming soon
            </p>
          )}
        </div>
        <TopicList topics={topics} />
      </section>
    </div>
  )
}
