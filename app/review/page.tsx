import { House, RotateCcw } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { PageContainer, PageHeader } from '@/components/shell/page-header'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'

export const metadata: Metadata = { title: 'Review' }

// Empty state for the review queue; the session itself arrives with A16.
export default function ReviewPage() {
  return (
    <PageContainer>
      <PageHeader
        eyebrow="Review"
        title="Spaced review"
        description="A few minutes a day keeps what you've learned. Missed questions come back just before you'd forget them."
      />
      <EmptyState
        className="mt-10"
        headingLevel={2}
        icon={RotateCcw}
        title="Nothing to review yet"
        description="Questions you miss and flashcards you mark “Again” will show up here, mixed across all your topics."
        action={
          <Button asChild>
            <Link href="/">
              <House aria-hidden />
              Start a course
            </Link>
          </Button>
        }
      />
    </PageContainer>
  )
}
