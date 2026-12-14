'use client'

import { CircleCheck, CircleX, Info, Lightbulb } from 'lucide-react'
import { Toaster as Sonner, toast } from 'sonner'

import { useTheme } from '@/lib/theme/store'

/**
 * App-wide toasts (sonner), restyled to the design tokens. Mount once in the root layout; call `toast()` anywhere.
 * Bottom on mobile, stacked above the tab bar; bottom-right on desktop.
 */
function Toaster() {
  const { resolved } = useTheme()
  return (
    <Sonner
      theme={resolved}
      position="bottom-right"
      // Clears the mobile tab bar (4rem) plus the iOS home-indicator inset, with breathing room.
      mobileOffset={{ bottom: 'calc(5rem + env(safe-area-inset-bottom))' }}
      gap={10}
      icons={{
        success: <CircleCheck className="size-4 text-success" aria-hidden />,
        error: <CircleX className="size-4 text-danger" aria-hidden />,
        warning: <Lightbulb className="size-4 text-warning" aria-hidden />,
        info: <Info className="size-4 text-primary" aria-hidden />,
      }}
      toastOptions={{
        classNames: {
          toast:
            '!rounded-xl !border !border-border !bg-popover !text-popover-foreground !shadow-overlay !font-sans !gap-3 !px-4 !py-3.5',
          title: '!text-sm !font-medium',
          description: '!text-[13px] !text-muted-foreground',
          actionButton: '!bg-primary !text-primary-foreground !rounded-md !font-medium',
          cancelButton: '!bg-secondary !text-secondary-foreground !rounded-md',
        },
      }}
    />
  )
}

export { toast, Toaster }
