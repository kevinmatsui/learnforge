import { House, UserRound } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { PageContainer, PageHeader } from '@/components/shell/page-header'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'

export const metadata: Metadata = { title: 'Profile' }

// Empty state for the profile; stats and achievements arrive with A22.
export default function ProfilePage() {
  return (
    <PageContainer>
      <PageHeader
        eyebrow="Profile"
        title="Your learning"
        description="Streaks, XP, mastery and achievements. Everything is saved on this device; no account needed."
      />
      <EmptyState
        className="mt-10"
        headingLevel={2}
        icon={UserRound}
        title="Your stats start with your first lesson"
        description="Finish a lesson to start a streak. Your progress, mastery and achievements will build up here."
        action={
          <Button asChild>
            <Link href="/">
              <House aria-hidden />
              Pick a course
            </Link>
          </Button>
        }
      />
    </PageContainer>
  )
}
