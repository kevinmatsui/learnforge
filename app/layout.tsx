import type { Metadata, Viewport } from 'next'
import { MobileTabBar } from '@/components/shell/mobile-tab-bar'
import { SiteFooter } from '@/components/shell/site-footer'
import { SiteHeader } from '@/components/shell/site-header'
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
  // Lets the tab bar pad for the iOS home indicator (env(safe-area-inset-bottom)).
  viewportFit: 'cover',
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
            className="sr-only focus:not-sr-only focus:fixed focus:top-2.5 focus:left-3 focus:z-[60] focus:shadow-raised focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
          >
            Skip to content
          </a>
          <SiteHeader />
          <main id="main" tabIndex={-1} className="flex-1 scroll-mt-14 outline-none">
            {children}
          </main>
          <SiteFooter />
          <MobileTabBar />
          <Toaster />
        </TooltipProvider>
      </body>
    </html>
  )
}
