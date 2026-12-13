import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Merge class names, resolving Tailwind conflicts (last one wins). Used by every shadcn/ui component. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
