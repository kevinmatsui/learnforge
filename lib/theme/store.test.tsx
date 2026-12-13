// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ThemeSelect, ThemeToggle } from '@/components/theme-toggle'

import { THEME_STORAGE_KEY } from './index'

let systemDark = false
const mqListeners = new Set<() => void>()

beforeEach(() => {
  localStorage.clear()
  document.documentElement.className = ''
  systemDark = false
  mqListeners.clear()
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    get matches() {
      return q.includes('dark') && systemDark
    },
    media: q,
    addEventListener: (_: string, l: () => void) => mqListeners.add(l),
    removeEventListener: (_: string, l: () => void) => mqListeners.delete(l),
  })) as unknown as typeof window.matchMedia
})
afterEach(cleanup)

describe('ThemeSelect', () => {
  it('defaults to System and persists an explicit choice', () => {
    render(<ThemeSelect />)
    expect(screen.getByRole('radio', { name: 'System' }).getAttribute('aria-checked')).toBe('true')

    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }))
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(screen.getByRole('radio', { name: 'Dark' }).getAttribute('aria-checked')).toBe('true')

    fireEvent.click(screen.getByRole('radio', { name: 'System' }))
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull()
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('supports arrow keys', () => {
    render(<ThemeSelect />)
    const system = screen.getByRole('radio', { name: 'System' })
    fireEvent.keyDown(system, { key: 'ArrowRight' })
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Light' }))
  })

  it('follows OS changes while on System', () => {
    render(<ThemeSelect />)
    systemDark = true
    act(() => mqListeners.forEach((l) => l()))
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('syncs when another tab changes the theme', () => {
    render(<ThemeSelect />)
    localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: THEME_STORAGE_KEY }))
    })
    expect(screen.getByRole('radio', { name: 'Dark' }).getAttribute('aria-checked')).toBe('true')
  })
})

describe('ThemeToggle', () => {
  it('flips the resolved theme and saves it', () => {
    systemDark = true
    render(<ThemeToggle />)
    fireEvent.click(screen.getByRole('button', { name: 'Switch to light theme' }))
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    expect(screen.getByRole('button', { name: 'Switch to dark theme' })).toBeTruthy()
  })
})
