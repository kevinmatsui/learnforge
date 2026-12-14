import { Compass, House } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { PageContainer, PageHeader } from '@/components/shell/page-header'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { getCatalog, listDoneSlugs } from '@/lib/content/load'

export const metadata: Metadata = { title: 'Explore' }

// Placeholder destination for the shell nav; the full category browser arrives with A05.
export default function ExplorePage() {
  const catalog = getCatalog()
  const done = listDoneSlugs().length
  return (
    <PageContainer>
      <PageHeader
        eyebrow="Explore"
        title="Browse the catalog"
        description={`${catalog.topics.length} topics across ${catalog.categories.length} categories, ${done} ready to start today.`}
      />
      <EmptyState
        className="mt-10"
        headingLevel={2}
        icon={Compass}
        title="Category browsing is almost here"
        description="Soon you'll filter every topic by category, level and length. For now, the ready courses are on the home page."
        action={
          <Button asChild>
            <Link href="/">
              <House aria-hidden />
              See available courses
            </Link>
          </Button>
        }
      />
    </PageContainer>
  )
}
