'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { ThemeToggle } from '@/components/theme-toggle'
import { activeNavHref, isFocusRoute, NAV_ITEMS } from '@/lib/nav'
import { useDueReviewCount } from '@/lib/review/use-due-count'
import { cn } from '@/lib/utils'

import { Logo } from './logo'
import { dueLabel, NavBadge } from './nav-badge'
import { ProfileMenu } from './profile-menu'

/**
 * Sticky top bar. Desktop (md+): logo, primary nav, theme toggle, profile menu. Mobile: logo + toggle + profile; the
 * primary nav moves to the bottom tab bar. Hidden on focus routes (lesson player, placement).
 */
export function SiteHeader() {
  const pathname = usePathname()
  const due = useDueReviewCount()
  if (isFocusRoute(pathname)) return null
  const active = activeNavHref(pathname)

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4 sm:px-6 lg:gap-8">
        <Logo />
        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-0.5">
            {NAV_ITEMS.map((item) => {
              const isActive = active === item.href
              const count = item.badge === 'due' ? due : 0
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isActive ? 'page' : undefined}
                    aria-label={count > 0 ? `${item.label}${dueLabel(count)}` : undefined}
                    className={cn(
                      'relative inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors duration-150 ease-out outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                      isActive
                        ? 'bg-secondary text-foreground'
                        : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
                    )}
                  >
                    {item.label}
                    <NavBadge count={count} />
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle />
          <ProfileMenu />
        </div>
      </div>
    </header>
  )
}
