import type * as React from 'react'

import { cn } from '@/lib/utils'

/** Standard page title block for top-level screens: eyebrow, serif h1, supporting line. */
export function PageHeader({
  eyebrow,
  title,
  description,
  className,
}: {
  eyebrow?: string
  title: string
  description?: React.ReactNode
  className?: string
}) {
  return (
    <header className={cn('max-w-2xl', className)}>
      {eyebrow && <p className="text-sm font-medium text-primary">{eyebrow}</p>}
      <h1 className={cn('font-serif text-2xl font-semibold tracking-tight text-balance sm:text-3xl', eyebrow && 'mt-2')}>
        {title}
      </h1>
      {description && <p className="mt-3 text-base text-pretty text-muted-foreground sm:text-lg">{description}</p>}
    </header>
  )
}

/** Page container matching the header width. */
export function PageContainer({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14', className)} {...props} />
}
