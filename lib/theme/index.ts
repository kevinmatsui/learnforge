/**
 * Light/dark theme: a persisted preference (light | dark | system) with system as the default.
 *
 * The preference lives in its own localStorage key because it must be read synchronously by the pre-paint script in
 * <head> (no flash of the wrong theme), before React and the `lf:v1` progress store load.
 * The resolved theme is applied as a `light`/`dark` class plus `color-scheme` on <html>.
 */

export const THEME_STORAGE_KEY = 'lf:theme'
export const THEME_PREFERENCES = ['light', 'dark', 'system'] as const
export type ThemePreference = (typeof THEME_PREFERENCES)[number]
export type ResolvedTheme = 'light' | 'dark'

export const DARK_QUERY = '(prefers-color-scheme: dark)'

export function parsePreference(value: unknown): ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system' ? value : 'system'
}

export function resolveTheme(pref: ThemePreference, systemPrefersDark: boolean): ResolvedTheme {
  if (pref === 'system') return systemPrefersDark ? 'dark' : 'light'
  return pref
}

/**
 * Runs before first paint (inlined into <head> by `themeInitScript`) and again whenever the theme changes.
 * Must stay self-contained: it is serialised with Function.prototype.toString, so no imports or closures.
 */
export function applyThemeToDocument(storageKey: string, disableTransitions: boolean): void {
  let pref = 'system'
  try {
    const stored = window.localStorage.getItem(storageKey)
    if (stored === 'light' || stored === 'dark') pref = stored
  } catch {
    // Storage blocked (private mode, sandbox): fall back to the system preference.
  }
  const dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  const root = document.documentElement
  let style: HTMLStyleElement | undefined
  if (disableTransitions) {
    // Swap themes instantly: no colour transitions sweeping across the page.
    style = document.createElement('style')
    style.appendChild(document.createTextNode('*,*::before,*::after{transition:none!important}'))
    document.head.appendChild(style)
  }
  root.classList.toggle('dark', dark)
  root.classList.toggle('light', !dark)
  root.style.colorScheme = dark ? 'dark' : 'light'
  if (style) {
    const s = style
    void window.getComputedStyle(document.body).opacity // force a style flush before re-enabling transitions
    window.setTimeout(() => s.remove(), 1)
  }
}

/** Inline script for <head>. Built from our own constant function, never from content. */
export const themeInitScript = `(${applyThemeToDocument.toString()})(${JSON.stringify(THEME_STORAGE_KEY)},false)`
