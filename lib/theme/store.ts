'use client'

import { useCallback, useSyncExternalStore } from 'react'

import {
  applyThemeToDocument,
  DARK_QUERY,
  parsePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  type ResolvedTheme,
  type ThemePreference,
} from './index'

/*
 * Tiny external store for the theme preference. Components read it with `useTheme()`; changes are written to
 * localStorage, applied to <html>, and broadcast to other tabs via the `storage` event.
 */

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

function readPreference(): ThemePreference {
  try {
    return parsePreference(window.localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    return 'system'
  }
}

function systemPrefersDark(): boolean {
  return (
    typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches
  )
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY || e.key === null) {
      applyThemeToDocument(THEME_STORAGE_KEY, true)
      emit()
    }
  }
  const mq = typeof window.matchMedia === 'function' ? window.matchMedia(DARK_QUERY) : undefined
  const onSystemChange = () => {
    if (readPreference() === 'system') applyThemeToDocument(THEME_STORAGE_KEY, true)
    emit()
  }
  window.addEventListener('storage', onStorage)
  mq?.addEventListener('change', onSystemChange)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
    mq?.removeEventListener('change', onSystemChange)
  }
}

export function setThemePreference(pref: ThemePreference): void {
  try {
    if (pref === 'system') window.localStorage.removeItem(THEME_STORAGE_KEY)
    else window.localStorage.setItem(THEME_STORAGE_KEY, pref)
  } catch {
    // Storage blocked: the change still applies for this page view.
    document.documentElement.classList.toggle('dark', resolveTheme(pref, systemPrefersDark()) === 'dark')
    emit()
    return
  }
  applyThemeToDocument(THEME_STORAGE_KEY, true)
  emit()
}

const getSnapshot = () => `${readPreference()}:${systemPrefersDark() ? 'dark' : 'light'}`
// On the server (and during hydration) we don't know the preference; the pre-paint script has already set the
// correct class on <html>, and the toggle re-renders with the real value right after hydration.
const getServerSnapshot = () => 'system:light'

export interface ThemeState {
  preference: ThemePreference
  resolved: ResolvedTheme
  /** False during SSR / hydration, when `preference` is a placeholder. */
  ready: boolean
  setPreference: (pref: ThemePreference) => void
}

export function useTheme(): ThemeState {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  const ready = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  )
  const [pref, system] = snap.split(':') as [ThemePreference, ResolvedTheme]
  const setPreference = useCallback((p: ThemePreference) => setThemePreference(p), [])
  return { preference: pref, resolved: resolveTheme(pref, system === 'dark'), ready, setPreference }
}

const noopSubscribe = () => () => {}
