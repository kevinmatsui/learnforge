// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PROGRESS_EVENT, PROGRESS_KEY } from '@/lib/review/due'

import { ErrorState } from './error-state'
import { MobileTabBar } from './mobile-tab-bar'
import { SiteFooter } from './site-footer'
import { SiteHeader } from './site-header'

const nav = vi.hoisted(() => ({ pathname: '/' }))
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }))

function seedDue(count: number) {
  const past = new Date(Date.now() - 60_000).toISOString()
  const future = new Date(Date.now() + 86_400_000).toISOString()
  const items = [...Array.from({ length: count }, () => ({ due: past })), { due: future }]
  window.localStorage.setItem(PROGRESS_KEY, JSON.stringify({ review: { items } }))
}

beforeEach(() => {
  nav.pathname = '/'
  window.localStorage.clear()
  // jsdom lacks matchMedia (used by the theme store).
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
})
afterEach(cleanup)

const mainNav = () => screen.getByRole('navigation', { name: 'Main' })

describe('SiteHeader', () => {
  it('shows the logo, every primary destination, theme toggle and profile menu', () => {
    render(<SiteHeader />)
    expect(screen.getByRole('link', { name: 'LearnForge home' }).getAttribute('href')).toBe('/')
    const links = within(mainNav()).getAllByRole('link')
    expect(links.map((l) => l.textContent)).toEqual(['Home', 'Explore', 'Tracks', 'Review', 'Library'])
    expect(screen.getByRole('button', { name: /Switch to (dark|light) theme/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Open profile menu' })).toBeTruthy()
  })

  it('marks the current section with aria-current', () => {
    nav.pathname = '/learn/intro-statistics'
    render(<SiteHeader />)
    const current = within(mainNav())
      .getAllByRole('link')
      .filter((l) => l.getAttribute('aria-current') === 'page')
    expect(current.map((l) => l.textContent)).toEqual(['Explore'])
  })

  it('shows the due-review badge with an accessible label, and none when nothing is due', () => {
    const { unmount } = render(<SiteHeader />)
    expect(within(mainNav()).getByRole('link', { name: 'Review' })).toBeTruthy()
    expect(document.querySelector('[data-slot="nav-badge"]')).toBeNull()
    unmount()

    seedDue(3)
    render(<SiteHeader />)
    const review = within(mainNav()).getByRole('link', { name: 'Review, 3 due' })
    expect(review.querySelector('[data-slot="nav-badge"]')?.textContent).toBe('3')
  })

  it('updates the badge when progress changes in this tab', () => {
    render(<SiteHeader />)
    expect(document.querySelector('[data-slot="nav-badge"]')).toBeNull()
    act(() => {
      seedDue(120)
      window.dispatchEvent(new Event(PROGRESS_EVENT))
    })
    expect(document.querySelector('[data-slot="nav-badge"]')?.textContent).toBe('99+')
  })

  it('survives corrupted progress storage', () => {
    window.localStorage.setItem(PROGRESS_KEY, '{oops')
    render(<SiteHeader />)
    expect(within(mainNav()).getByRole('link', { name: 'Review' })).toBeTruthy()
  })

  it('opens the profile menu with profile, settings and theme choices', async () => {
    render(<SiteHeader />)
    const trigger = screen.getByRole('button', { name: 'Open profile menu' })
    // Radix opens on pointerdown / keyboard.
    fireEvent.keyDown(trigger, { key: 'Enter' })
    const menu = await screen.findByRole('menu')
    expect(within(menu).getByRole('menuitem', { name: 'Profile & stats' }).getAttribute('href')).toBe('/me')
    expect(within(menu).getByRole('menuitem', { name: 'Settings' }).getAttribute('href')).toBe('/settings')
    expect(within(menu).getAllByRole('menuitemradio').map((r) => r.textContent)).toEqual(['Light', 'Dark', 'System'])
  })

  it('is hidden on focus routes', () => {
    nav.pathname = '/learn/intro-statistics/m1-l1'
    const { container } = render(<SiteHeader />)
    expect(container.innerHTML).toBe('')
  })
})

describe('MobileTabBar', () => {
  it('renders five tabs with icons and labels, current one marked', () => {
    nav.pathname = '/tracks/data-analyst'
    render(<MobileTabBar />)
    const links = within(mainNav()).getAllByRole('link')
    expect(links.map((l) => l.textContent)).toEqual(['Home', 'Explore', 'Tracks', 'Review', 'Library'])
    expect(links.every((l) => l.querySelector('svg'))).toBe(true)
    expect(links.find((l) => l.getAttribute('aria-current') === 'page')?.textContent).toBe('Tracks')
  })

  it('shows the due badge on Review', () => {
    seedDue(5)
    render(<MobileTabBar />)
    expect(within(mainNav()).getByRole('link', { name: 'Review, 5 due' })).toBeTruthy()
  })

  it('is hidden on focus routes (with its spacer)', () => {
    nav.pathname = '/learn/intro-statistics/placement'
    const { container } = render(<MobileTabBar />)
    expect(container.innerHTML).toBe('')
  })
})

describe('SiteFooter', () => {
  it('renders on browse pages and hides on focus routes', () => {
    const { container, rerender } = render(<SiteFooter />)
    expect(container.querySelector('footer')).not.toBeNull()
    nav.pathname = '/learn/intro-statistics/m1-l1'
    rerender(<SiteFooter />)
    expect(container.querySelector('footer')).toBeNull()
  })
})

describe('ErrorState', () => {
  it('announces the error, retries, links home and shows the digest only', () => {
    const onRetry = vi.fn()
    render(<ErrorState onRetry={onRetry} digest="abc123" />)
    const alert = screen.getByRole('alert')
    expect(within(alert).getByRole('heading', { level: 1 }).textContent).toMatch(/Something went wrong/)
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledOnce()
    expect(within(alert).getByRole('link', { name: 'Go home' }).getAttribute('href')).toBe('/')
    expect(alert.textContent).toContain('abc123')
  })

  it('omits the reference line without a digest', () => {
    render(<ErrorState onRetry={() => {}} />)
    expect(screen.queryByText(/Error reference/)).toBeNull()
  })
})
