// @vitest-environment jsdom
import { JSDOM } from 'jsdom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  applyThemeToDocument,
  DARK_QUERY,
  parsePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  themeInitScript,
} from './index'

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
  type Stored = 'light' | 'dark' | 'garbage' | null | 'blocked'

  /** Load a page with the script injected in <head>, as app/layout.tsx does, and report what it applied. */
  function runInPage(stored: Stored, systemDark: boolean) {
    const dom = new JSDOM(`<!doctype html><html><head><script>${themeInitScript}</script></head><body></body></html>`, {
      url: 'https://learnforge.test/',
      runScripts: 'dangerously',
      beforeParse(win) {
        win.matchMedia = ((q: string) => ({
          matches: q === DARK_QUERY && systemDark,
          media: q,
        })) as never
        if (stored === 'blocked') {
          Object.defineProperty(win, 'localStorage', {
            get() {
              throw new Error('SecurityError')
            },
          })
        } else if (stored !== null) {
          win.localStorage.setItem(THEME_STORAGE_KEY, stored)
        }
      },
    })
    const root = dom.window.document.documentElement
    const result = {
      dark: root.classList.contains('dark'),
      light: root.classList.contains('light'),
      colorScheme: root.style.colorScheme,
    }
    dom.window.close()
    return result
  }

  /** The runtime function's result for the same inputs, in the test document. */
  function runtime(stored: Stored, systemDark: boolean) {
    document.documentElement.className = ''
    document.documentElement.style.colorScheme = ''
    mockSystemDark(systemDark)
    const spy =
      stored === 'blocked'
        ? vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('SecurityError')
          })
        : undefined
    if (stored !== null && stored !== 'blocked') localStorage.setItem(THEME_STORAGE_KEY, stored)
    else localStorage.removeItem(THEME_STORAGE_KEY)
    applyThemeToDocument(THEME_STORAGE_KEY, false)
    spy?.mockRestore()
    const root = document.documentElement
    return {
      dark: root.classList.contains('dark'),
      light: root.classList.contains('light'),
      colorScheme: root.style.colorScheme,
    }
  }

  it('runs as an injected <head> script and applies the saved or system theme', () => {
    expect(runInPage('dark', false)).toEqual({
      dark: true,
      light: false,
      colorScheme: 'dark',
    })
    expect(runInPage('light', true)).toEqual({
      dark: false,
      light: true,
      colorScheme: 'light',
    })
    expect(runInPage(null, true)).toEqual({
      dark: true,
      light: false,
      colorScheme: 'dark',
    })
    expect(runInPage(null, false)).toEqual({
      dark: false,
      light: true,
      colorScheme: 'light',
    })
    expect(runInPage('garbage', true)).toEqual({
      dark: true,
      light: false,
      colorScheme: 'dark',
    })
    // Storage blocked: falls back to the system theme instead of throwing.
    expect(runInPage('blocked', true)).toEqual({
      dark: true,
      light: false,
      colorScheme: 'dark',
    })
  })

  it('matches applyThemeToDocument for every input', () => {
    for (const stored of ['light', 'dark', 'garbage', null, 'blocked'] as const) {
      for (const systemDark of [false, true]) {
        expect(runInPage(stored, systemDark), `${stored}/${systemDark}`).toEqual(runtime(stored, systemDark))
      }
    }
  })

  it('is a constant string: no content or function source interpolated', () => {
    expect(themeInitScript).not.toContain('applyThemeToDocument')
    expect(themeInitScript).toContain(JSON.stringify(THEME_STORAGE_KEY))
    expect(themeInitScript).not.toMatch(/<\/?script/i)
  })
})
