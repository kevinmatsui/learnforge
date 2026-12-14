import { House, Route } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { PageContainer, PageHeader } from '@/components/shell/page-header'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { getTracks } from '@/lib/content/load'

export const metadata: Metadata = { title: 'Tracks' }

// Placeholder destination for the shell nav; track pages arrive with A08.
export default function TracksPage() {
  const tracks = getTracks()
  return (
    <PageContainer>
      <PageHeader
        eyebrow="Tracks"
        title="Guided paths across topics"
        description="Curated sequences of courses that build toward a goal, like becoming a data analyst."
      />
      <EmptyState
        className="mt-10"
        headingLevel={2}
        icon={Route}
        title="Tracks are being laid out"
        description={
          tracks.length > 0
            ? `${tracks.length} tracks are planned, starting with ${tracks[0]!.title}. Start one of their courses today.`
            : 'Start any course today; it will count toward its track when tracks open.'
        }
        action={
          <Button asChild>
            <Link href="/">
              <House aria-hidden />
              Browse courses
            </Link>
          </Button>
        }
      />
    </PageContainer>
  )
}
