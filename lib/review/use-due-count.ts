'use client'

import { useSyncExternalStore } from 'react'

import { PROGRESS_EVENT, PROGRESS_KEY, readDueCount } from './due'

function safeStorage(): Storage | undefined {
  try {
    return window.localStorage
  } catch {
    return undefined
  }
}

function subscribe(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === PROGRESS_KEY || e.key === null) onChange()
  }
  // Items become due as time passes: re-check when the tab comes back and once a minute while open.
  const onVisible = () => {
    if (document.visibilityState === 'visible') onChange()
  }
  const timer = window.setInterval(onChange, 60_000)
  window.addEventListener('storage', onStorage)
  window.addEventListener(PROGRESS_EVENT, onChange)
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    window.clearInterval(timer)
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(PROGRESS_EVENT, onChange)
    document.removeEventListener('visibilitychange', onVisible)
  }
}

/** Number of spaced-review items due now. 0 during server render and before hydration (no badge flash). */
export function useDueReviewCount(): number {
  return useSyncExternalStore(
    subscribe,
    () => readDueCount(safeStorage(), Date.now()),
    () => 0,
  )
}
