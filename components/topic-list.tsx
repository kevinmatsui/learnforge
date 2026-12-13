import { BookOpen } from 'lucide-react'

import { TopicCard, type TopicCardData } from '@/components/topic-card'
import { EmptyState } from '@/components/ui/empty-state'

export type TopicListItem = TopicCardData

/** Grid of available courses. Presentational only; data comes from lib/content at build time. */
export function TopicList({ topics }: { topics: TopicListItem[] }) {
  if (topics.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No courses yet"
        description="Courses appear here as soon as they are published."
      />
    )
  }
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {topics.map((t) => (
        <li key={t.slug}>
          <TopicCard topic={t} />
        </li>
      ))}
    </ul>
  )
}
