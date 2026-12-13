// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { applyThemeToDocument, parsePreference, resolveTheme, THEME_STORAGE_KEY, themeInitScript } from './index'

function mockSystemDark(dark: boolean) {
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: dark && q.includes('dark'),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
}

beforeEach(() => {
  localStorage.clear()
  document.documentElement.className = ''
  document.documentElement.style.colorScheme = ''
})
afterEach(() => vi.useRealTimers())

describe('theme preference', () => {
  it('parses unknown values as system (the default)', () => {
    expect(parsePreference('dark')).toBe('dark')
    expect(parsePreference('light')).toBe('light')
    expect(parsePreference(null)).toBe('system')
    expect(parsePreference('purple')).toBe('system')
  })

  it('resolves system from the OS setting', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })
})

describe('applyThemeToDocument', () => {
  it('follows the system when nothing is saved', () => {
    mockSystemDark(true)
    applyThemeToDocument(THEME_STORAGE_KEY, false)
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.style.colorScheme).toBe('dark')
    mockSystemDark(false)
    applyThemeToDocument(THEME_STORAGE_KEY, false)
    expect(document.documentElement.classList.contains('light')).toBe(true)
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('a saved choice wins over the system', () => {
    mockSystemDark(true)
    localStorage.setItem(THEME_STORAGE_KEY, 'light')
    applyThemeToDocument(THEME_STORAGE_KEY, false)
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('ignores garbage in storage', () => {
    mockSystemDark(false)
    localStorage.setItem(THEME_STORAGE_KEY, '<script>')
    applyThemeToDocument(THEME_STORAGE_KEY, false)
    expect(document.documentElement.classList.contains('light')).toBe(true)
  })

  it('briefly disables transitions while swapping', () => {
    vi.useFakeTimers()
    mockSystemDark(false)
    applyThemeToDocument(THEME_STORAGE_KEY, true)
    expect(document.head.querySelectorAll('style').length).toBe(1)
    vi.runAllTimers()
    expect(document.head.querySelectorAll('style').length).toBe(0)
  })
})

describe('themeInitScript', () => {
  it('is a self-invoking call of our own function with the storage key, no content interpolated', () => {
    expect(themeInitScript.startsWith('(')).toBe(true)
    expect(themeInitScript).toContain(JSON.stringify(THEME_STORAGE_KEY))
    expect(themeInitScript.endsWith(',false)')).toBe(true)
  })
})
