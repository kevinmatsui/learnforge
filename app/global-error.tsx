'use client'

import { useEffect } from 'react'

import { ErrorState } from '@/components/shell/error-state'
import { cn } from '@/lib/utils'
import { themeInitScript } from '@/lib/theme'

import { inter, jetbrainsMono, sourceSerif } from './fonts'
import './globals.css'

/**
 * Last-resort boundary for errors in the root layout itself. Replaces the whole document, so it brings its own
 * <html>, fonts, styles and the saved theme.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(inter.variable, sourceSerif.variable, jetbrainsMono.variable)}
    >
      <head>
        <title>Something went wrong · LearnForge</title>
        {/* Our own constant script (lib/theme), not content. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <main id="main">
          <ErrorState onRetry={retry} digest={digest} variant="document" />
        </main>
      </body>
    </html>
  )
}
