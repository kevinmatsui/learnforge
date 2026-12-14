'use client'

import { useEffect } from 'react'

import { ErrorState } from '@/components/shell/error-state'

/** Route error boundary: renders inside the app shell, so the nav stays usable. */
export default function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined
  return <ErrorState onRetry={retry} digest={digest} />
}
