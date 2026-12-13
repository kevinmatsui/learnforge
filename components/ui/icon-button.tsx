import type * as React from 'react'

import { Button, type ButtonProps } from './button'

type IconButtonProps = Omit<ButtonProps, 'size' | 'children' | 'aria-label'> & {
  /** Accessible name. Required: an icon alone is not a label. */
  label: string
  icon: React.ReactNode
  size?: 'sm' | 'default' | 'lg'
}

const SIZE = { sm: 'icon-sm', default: 'icon', lg: 'icon-lg' } as const

/** Square button with a single icon and a required accessible label (also shown as the native tooltip). */
function IconButton({ label, icon, size = 'default', variant = 'ghost', title, ...props }: IconButtonProps) {
  return (
    <Button aria-label={label} title={title ?? label} size={SIZE[size]} variant={variant} {...props}>
      {icon}
    </Button>
  )
}

export { IconButton }
export type { IconButtonProps }
