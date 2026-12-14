import { Bookmark, Compass, House, type LucideIcon, Route, RotateCcw, Settings, UserRound } from 'lucide-react'

/*
 * App shell navigation model (docs/DESIGN.md "Always know where you are"). Pure data + route helpers so the
 * desktop top nav and the mobile tab bar stay in sync and the matching rules are unit tested.
 */

export interface NavItem {
  href: string
  label: string
  icon: LucideIcon
  /** `due`: shows the spaced-review due count. */
  badge?: 'due'
}

export const NAV_ITEMS: readonly NavItem[] = [
  { href: '/', label: 'Home', icon: House },
  { href: '/explore', label: 'Explore', icon: Compass },
  { href: '/tracks', label: 'Tracks', icon: Route },
  { href: '/review', label: 'Review', icon: RotateCcw, badge: 'due' },
  { href: '/library', label: 'Library', icon: Bookmark },
]

export const PROFILE_LINKS: readonly { href: string; label: string; icon: LucideIcon }[] = [
  { href: '/me', label: 'Profile & stats', icon: UserRound },
  { href: '/settings', label: 'Settings', icon: Settings },
]

/** Path segments under /learn/<slug>/ that are browsing pages, not focus-mode lesson/placement screens. */
const BROWSE_SUBPAGES = new Set(['glossary', 'practice'])

function cleanPath(pathname: string): string {
  const path = pathname.split(/[?#]/)[0] ?? ''
  const trimmed = path.replace(/\/+$/, '')
  return trimmed === '' ? '/' : trimmed
}

function within(path: string, base: string): boolean {
  return path === base || path.startsWith(base + '/')
}

/**
 * Which primary nav item a route belongs to, or null (profile, settings, design...). Topic pages and search live
 * under Explore, since that is where you browse to them.
 */
export function activeNavHref(pathname: string | null | undefined): string | null {
  if (pathname == null) return null
  const path = cleanPath(pathname)
  if (path === '/') return '/'
  if (within(path, '/learn') || within(path, '/search')) return '/explore'
  const item = NAV_ITEMS.find((i) => i.href !== '/' && within(path, i.href))
  return item?.href ?? null
}

/**
 * Focus routes (the lesson player and placement check) hide the global nav: one block, one action, no competing
 * chrome. /learn/<slug>/<lessonId|placement>, but not browse subpages like the topic glossary.
 */
export function isFocusRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false
  const parts = cleanPath(pathname).split('/').filter(Boolean)
  return parts.length === 3 && parts[0] === 'learn' && !BROWSE_SUBPAGES.has(parts[2]!)
}

/** Badge text for a count: hidden at 0, capped at 99+. */
export function formatBadgeCount(n: number): string | null {
  if (!Number.isFinite(n) || n < 1) return null
  const whole = Math.floor(n)
  return whole > 99 ? '99+' : String(whole)
}
