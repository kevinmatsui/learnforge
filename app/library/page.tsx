import { Bookmark, House } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { PageContainer, PageHeader } from '@/components/shell/page-header'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'

export const metadata: Metadata = { title: 'Library' }

// Empty state for the library; saving, notes and highlights arrive with A20.
export default function LibraryPage() {
  return (
    <PageContainer>
      <PageHeader
        eyebrow="Library"
        title="Your library"
        description="Saved lessons, highlights and notes, all in one place and linked back to where you found them."
      />
      <EmptyState
        className="mt-10"
        headingLevel={2}
        icon={Bookmark}
        title="Your library is empty"
        description="Save a lesson or highlight a sentence while you learn, and it will be waiting for you here."
        action={
          <Button asChild>
            <Link href="/">
              <House aria-hidden />
              Find something to learn
            </Link>
          </Button>
        }
      />
    </PageContainer>
  )
}
