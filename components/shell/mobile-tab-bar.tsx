'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { activeNavHref, isFocusRoute, NAV_ITEMS } from '@/lib/nav'
import { useDueReviewCount } from '@/lib/review/use-due-count'
import { cn } from '@/lib/utils'

import { dueLabel, NavBadge } from './nav-badge'

/**
 * Mobile bottom tab bar (below md): thumb-reachable primary nav. Renders a spacer so page content never hides
 * behind it. Respects the iOS home-indicator safe area. Hidden on focus routes.
 */
export function MobileTabBar() {
  const pathname = usePathname()
  const due = useDueReviewCount()
  if (isFocusRoute(pathname)) return null
  const active = activeNavHref(pathname)

  return (
    <>
      <div aria-hidden className="h-[calc(4rem+env(safe-area-inset-bottom))] md:hidden" />
      <nav
        aria-label="Main"
        data-slot="tab-bar"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md supports-[backdrop-filter]:bg-background/75 md:hidden"
      >
        <ul className="mx-auto flex h-16 max-w-md items-stretch">
          {NAV_ITEMS.map((item) => {
            const isActive = active === item.href
            const count = item.badge === 'due' ? due : 0
            const Icon = item.icon
            return (
              <li key={item.href} className="flex flex-1">
                <Link
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={count > 0 ? `${item.label}${dueLabel(count)}` : undefined}
                  className={cn(
                    'group flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset',
                    isActive ? 'text-foreground' : 'text-muted-foreground active:text-foreground',
                  )}
                >
                  <span
                    className={cn(
                      'relative grid h-8 w-14 place-items-center rounded-full transition-[background-color,transform] duration-200 ease-out group-active:scale-95',
                      isActive && 'bg-accent text-accent-foreground',
                    )}
                  >
                    <Icon aria-hidden className="size-5" strokeWidth={isActive ? 2.25 : 1.9} />
                    <NavBadge count={count} className="absolute -top-1 right-1.5 ring-2 ring-background" />
                  </span>
                  {item.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </>
  )
}
