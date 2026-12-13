'use client'

import { Monitor, Moon, Sun } from 'lucide-react'
import { useId } from 'react'

import { IconButton } from '@/components/ui/icon-button'
import { type ThemePreference } from '@/lib/theme'
import { useTheme } from '@/lib/theme/store'
import { cn } from '@/lib/utils'

/** Header toggle: flips between light and dark (an explicit choice, saved on this device). */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolved, setPreference } = useTheme()
  const next = resolved === 'dark' ? 'light' : 'dark'
  return (
    <IconButton
      label={`Switch to ${next} theme`}
      className={className}
      onClick={() => setPreference(next)}
      icon={
        <>
          {/* Both icons render; CSS shows the right one, so the server render never mismatches the saved theme. */}
          <Sun aria-hidden className="size-[18px] dark:hidden" />
          <Moon aria-hidden className="hidden size-[18px] dark:block" />
        </>
      }
    />
  )
}

const OPTIONS: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
]

/** Settings control: Light / Dark / System (default). A radio group, arrow keys move between options. */
export function ThemeSelect({ className }: { className?: string }) {
  const { preference, ready, setPreference } = useTheme()
  // Unique per instance, so two selects on one page never share element ids.
  const idPrefix = useId()
  const optionId = (value: ThemePreference) => `${idPrefix}-theme-${value}`
  const select = (i: number) => {
    const opt = OPTIONS[(i + OPTIONS.length) % OPTIONS.length]!
    setPreference(opt.value)
    document.getElementById(optionId(opt.value))?.focus()
  }
  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className={cn('inline-flex h-10 items-center gap-1 rounded-xl bg-muted p-1', className)}
    >
      {OPTIONS.map((o, i) => {
        const checked = ready && preference === o.value
        const Icon = o.icon
        return (
          <button
            key={o.value}
            id={optionId(o.value)}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked || (!ready && o.value === 'system') ? 0 : -1}
            onClick={() => setPreference(o.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                e.preventDefault()
                select(i + 1)
              } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                e.preventDefault()
                select(i - 1)
              }
            }}
            className={cn(
              'inline-flex h-full cursor-pointer items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-[color,background-color,box-shadow] duration-150 ease-out outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
              checked
                ? 'bg-background text-foreground shadow-card dark:bg-secondary'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon aria-hidden className="size-4" />
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
