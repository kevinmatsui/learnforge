import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import type * as React from 'react'

import { cn } from '@/lib/utils'

const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg text-sm font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow,transform] duration-150 ease-out outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 disabled:shadow-none aria-disabled:pointer-events-none aria-disabled:opacity-50 aria-disabled:shadow-none dark:disabled:opacity-40 dark:disabled:saturate-0 dark:aria-disabled:opacity-40 dark:aria-disabled:saturate-0 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground shadow-card hover:bg-primary/90',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/70 dark:hover:bg-secondary/80',
        outline:
          'border border-input bg-background shadow-card hover:bg-accent hover:text-accent-foreground dark:bg-transparent dark:hover:bg-accent/60',
        soft: 'bg-accent text-accent-foreground hover:bg-accent/70',
        ghost: 'hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/60',
        success: 'bg-success text-white shadow-card hover:bg-success/90 dark:text-background',
        /** Gentle by default (danger is a gentle semantic colour); `destructive-solid` is for the final confirm in a dialog. */
        destructive: 'bg-danger-soft text-danger-foreground hover:bg-danger-soft/70 dark:hover:bg-danger-soft/80',
        'destructive-solid': 'bg-destructive text-white shadow-card hover:bg-destructive/90 dark:text-background',
        link: 'h-auto px-0 text-primary underline-offset-4 hover:underline active:scale-100',
      },
      size: {
        sm: 'h-8 gap-1.5 rounded-md px-3 text-[13px]',
        default: 'h-10 px-4',
        lg: 'h-12 rounded-xl px-6 text-base',
        /** Primary lesson / mobile action: full-width friendly, thumb-sized. */
        xl: "h-14 rounded-2xl px-8 text-base font-semibold [&_svg:not([class*='size-'])]:size-5",
        icon: 'size-10',
        'icon-sm': 'size-8 rounded-md',
        'icon-lg': "size-12 rounded-xl [&_svg:not([class*='size-'])]:size-5",
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

type ButtonProps = React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    /** Render the single child element (e.g. a Next.js <Link>) with button styles instead of a <button>. */
    asChild?: boolean
  }

function Button({ className, variant, size, asChild = false, type, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : 'button'
  return (
    <Comp
      data-slot="button"
      // Default to type="button" so buttons inside forms never submit by accident.
      type={asChild ? type : (type ?? 'button')}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
export type { ButtonProps }
