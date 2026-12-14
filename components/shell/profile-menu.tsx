'use client'

import { Monitor, Moon, Sun, UserRound } from 'lucide-react'
import Link from 'next/link'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { PROFILE_LINKS } from '@/lib/nav'
import { parsePreference } from '@/lib/theme'
import { useTheme } from '@/lib/theme/store'
import { cn } from '@/lib/utils'

const THEMES = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
] as const

/** Avatar button opening the profile menu: profile, settings and theme. No accounts in the prototype. */
export function ProfileMenu({ className }: { className?: string }) {
  const { preference, ready, setPreference } = useTheme()
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label="Open profile menu"
        className={cn(
          'group grid size-10 shrink-0 cursor-pointer place-items-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
          className,
        )}
      >
        <span
          aria-hidden
          className="grid size-8 place-items-center rounded-full bg-accent text-accent-foreground ring-1 ring-primary/15 transition-[box-shadow,transform] duration-150 ease-out group-hover:ring-primary/40 group-active:scale-95 group-data-[state=open]:ring-2 group-data-[state=open]:ring-primary/50"
        >
          <UserRound className="size-[18px]" strokeWidth={2} />
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <div className="flex items-center gap-3 px-2.5 pt-2 pb-3">
          <span aria-hidden className="grid size-10 place-items-center rounded-full bg-accent text-accent-foreground">
            <UserRound className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">Your learning</p>
            <p className="text-xs text-muted-foreground">Saved on this device</p>
          </div>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {PROFILE_LINKS.map(({ href, label, icon: Icon }) => (
            <DropdownMenuItem key={href} asChild>
              <Link href={href}>
                <Icon aria-hidden />
                {label}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={ready ? preference : undefined}
          onValueChange={(v) => setPreference(parsePreference(v))}
        >
          {THEMES.map(({ value, label, icon: Icon }) => (
            <DropdownMenuRadioItem key={value} value={value} onSelect={(e) => e.preventDefault()}>
              <Icon aria-hidden />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
