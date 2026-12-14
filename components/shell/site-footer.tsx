'use client'

import { usePathname } from 'next/navigation'

import { isFocusRoute } from '@/lib/nav'

export function SiteFooter() {
  const pathname = usePathname()
  if (isFocusRoute(pathname)) return null
  return (
    <footer className="border-t border-border/70">
      <div className="mx-auto max-w-5xl px-4 py-6 text-sm text-muted-foreground sm:px-6">
        LearnForge prototype. Progress is saved on this device only.
      </div>
    </footer>
  )
}
