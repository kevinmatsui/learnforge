'use client'

import { House, RotateCcw, TriangleAlert } from 'lucide-react'
import Link from 'next/link'

import { Button } from '@/components/ui/button'

interface ErrorStateProps {
  /** Re-render the failed segment. */
  onRetry: () => void
  /** Next.js error digest, shown so a report can be matched to server logs. Never the raw message. */
  digest?: string
  /** `page`: inside the app shell; `document`: the global error page (no shell around it). */
  variant?: 'page' | 'document'
}

/** Designed error screen for the route and global error boundaries. Calm, and always offers a way forward. */
export function ErrorState({ onRetry, digest, variant = 'page' }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={
        variant === 'page'
          ? 'mx-auto flex max-w-lg flex-col items-center px-6 py-20 text-center sm:py-28'
          : 'mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center px-6 py-16 text-center'
      }
    >
      <span aria-hidden className="relative grid size-16 place-items-center">
        <span className="absolute inset-0 rounded-full bg-warning-soft" />
        <span className="absolute -inset-2 rounded-full border border-warning/30" />
        <TriangleAlert className="relative size-7 text-warning-foreground" strokeWidth={1.75} />
      </span>
      <h1 className="mt-8 font-serif text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
        Something went wrong on this page
      </h1>
      <p className="mt-3 max-w-sm text-pretty text-muted-foreground">
        It&apos;s not you. Your progress is safe on this device. Try again, or head home and pick up where you left off.
      </p>
      <div className="mt-8 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
        <Button size="lg" onClick={onRetry}>
          <RotateCcw aria-hidden />
          Try again
        </Button>
        <Button size="lg" variant="outline" asChild>
          <Link href="/">
            <House aria-hidden />
            Go home
          </Link>
        </Button>
      </div>
      {digest && <p className="mt-8 font-mono text-xs text-muted-foreground">Error reference: {digest}</p>}
    </div>
  )
}
