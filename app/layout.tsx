import type { Metadata, Viewport } from 'next'
import Link from 'next/link'

import { ThemeToggle } from '@/components/theme-toggle'
import { Toaster } from '@/components/ui/toaster'
import { TooltipProvider } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { themeInitScript } from '@/lib/theme'

import { inter, jetbrainsMono, sourceSerif } from './fonts'
import './globals.css'

export const metadata: Metadata = {
  title: {
    default: 'LearnForge',
    template: '%s · LearnForge',
  },
  description: 'Learn almost anything through ready-made, adaptive courses with interactive practice.',
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fcfcfd' },
    { media: '(prefers-color-scheme: dark)', color: '#121214' },
  ],
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: the pre-paint theme script sets the theme class on <html> before React hydrates.
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(inter.variable, sourceSerif.variable, jetbrainsMono.variable)}
    >
      <head>
        {/* Our own constant script (lib/theme), not content: applies the saved / system theme before first paint. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <TooltipProvider>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
          >
            Skip to content
          </a>
          <header className="border-b border-border/70">
            <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
              <Link
                href="/"
                className="flex items-center gap-2 rounded-md font-semibold tracking-tight focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <span
                  aria-hidden
                  className="grid size-7 place-items-center rounded-lg bg-primary text-sm font-bold text-primary-foreground"
                >
                  L
                </span>
                LearnForge
              </Link>
              <ThemeToggle />
            </div>
          </header>
          <main id="main" className="flex-1">
            {children}
          </main>
          <footer className="border-t border-border/70">
            <div className="mx-auto max-w-5xl px-4 py-6 text-sm text-muted-foreground sm:px-6">
              LearnForge prototype. Progress is saved on this device only.
            </div>
          </footer>
          <Toaster />
        </TooltipProvider>
      </body>
    </html>
  )
}
