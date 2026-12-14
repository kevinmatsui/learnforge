import type { Metadata } from 'next'

import { PageContainer, PageHeader } from '@/components/shell/page-header'
import { ThemeSelect } from '@/components/theme-toggle'
import { Card } from '@/components/ui/card'

export const metadata: Metadata = { title: 'Settings' }

// Appearance works today; the full settings screen (goal, text size, data export...) arrives with A23.
export default function SettingsPage() {
  return (
    <PageContainer className="max-w-3xl">
      <PageHeader title="Settings" description="Preferences are saved on this device." />
      <Card className="mt-10 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold">Appearance</h2>
            <p className="mt-1 text-sm text-muted-foreground">System follows your device&apos;s light or dark setting.</p>
          </div>
          <ThemeSelect className="self-start sm:self-auto" />
        </div>
      </Card>
      <p className="mt-6 text-sm text-muted-foreground">
        More settings, like your daily goal, text size and progress export, are coming soon.
      </p>
    </PageContainer>
  )
}
