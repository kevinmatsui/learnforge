import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import type * as React from 'react'

import { cn } from '@/lib/utils'

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center gap-1 rounded-full border border-transparent font-medium whitespace-nowrap [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
  {
    variants: {
      variant: {
        neutral: 'bg-secondary text-secondary-foreground',
        brand: 'bg-accent text-accent-foreground',
        success: 'bg-success-soft text-success-foreground',
        danger: 'bg-danger-soft text-danger-foreground',
        warning: 'bg-warning-soft text-warning-foreground',
        outline: 'border-border text-muted-foreground',
        /** Requires a `cat-scope` ancestor or class + categoryVars(). */
        category: 'bg-cat-soft text-cat-fg',
        solid: 'bg-foreground text-background',
      },
      size: {
        sm: 'h-5 px-2 text-[11px]',
        default: 'h-6 px-2.5 text-xs',
      },
    },
    defaultVariants: { variant: 'neutral', size: 'default' },
  },
)

function Badge({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : 'span'
  return <Comp data-slot="badge" className={cn(badgeVariants({ variant, size }), className)} {...props} />
}

/** Toggleable filter chip (e.g. level / length filters). Exposes its state with aria-pressed. */
function Chip({
  className,
  selected = false,
  ...props
}: Omit<React.ComponentProps<'button'>, 'aria-pressed'> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      data-slot="chip"
      className={cn(
        "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-[color,background-color,border-color] duration-150 ease-out outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 [&_svg:not([class*='size-'])]:size-4",
        selected
          ? 'border-primary/30 bg-accent text-accent-foreground'
          : 'border-border bg-background text-foreground hover:bg-secondary dark:bg-transparent',
        className,
      )}
      {...props}
    />
  )
}

export { Badge, badgeVariants, Chip }
