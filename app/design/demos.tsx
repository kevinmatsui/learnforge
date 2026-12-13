'use client'

import { Bell, Bookmark, Check, CircleHelp, Settings, Sparkles } from 'lucide-react'
import { createContext, useContext, useState } from 'react'
import type * as React from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { IconButton } from '@/components/ui/icon-button'
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from '@/components/ui/toaster'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { XPCounter } from '@/components/ui/xp-counter'
import { Chip } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

const PaneContext = createContext<HTMLElement | null>(null)

/**
 * Renders its children in a forced theme (the `.light` / `.dark` class scopes every token), so the gallery can show
 * both themes side by side. Overlays opened inside portal into the pane and keep its theme.
 */
export function ThemePane({
  theme,
  children,
  className,
}: {
  theme: 'light' | 'dark'
  children: React.ReactNode
  className?: string
}) {
  const [el, setEl] = useState<HTMLElement | null>(null)
  return (
    <div
      ref={setEl}
      data-theme-pane={theme}
      className={cn(theme, '@container relative min-w-0 rounded-2xl border bg-background p-4 sm:p-6', className)}
    >
      <p className="mb-4 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{theme}</p>
      <PaneContext.Provider value={el}>{children}</PaneContext.Provider>
    </div>
  )
}

export function TabsDemo() {
  return (
    <Tabs defaultValue="modules">
      <TabsList>
        <TabsTrigger value="modules">Modules</TabsTrigger>
        <TabsTrigger value="glossary">Glossary</TabsTrigger>
        <TabsTrigger value="notes">Notes</TabsTrigger>
      </TabsList>
      <TabsContent value="modules" className="text-sm text-muted-foreground">
        Six modules, from describing data to testing claims.
      </TabsContent>
      <TabsContent value="glossary" className="text-sm text-muted-foreground">
        42 terms, each with a plain-language definition.
      </TabsContent>
      <TabsContent value="notes" className="text-sm text-muted-foreground">
        Your notes appear here.
      </TabsContent>
    </Tabs>
  )
}

export function ChipsDemo() {
  const [selected, setSelected] = useState<string[]>(['Beginner'])
  const toggle = (v: string) => setSelected((s) => (s.includes(v) ? s.filter((x) => x !== v) : [...s, v]))
  return (
    <div className="flex flex-wrap gap-2">
      {['Beginner', 'Intermediate', 'Under 3 h', 'Full course'].map((v) => (
        <Chip key={v} selected={selected.includes(v)} onClick={() => toggle(v)}>
          {selected.includes(v) && <Check aria-hidden />}
          {v}
        </Chip>
      ))}
    </div>
  )
}

export function OverlayDemo() {
  const container = useContext(PaneContext)
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="outline">Open dialog</Button>
        </DialogTrigger>
        <DialogContent container={container}>
          <DialogHeader>
            <DialogTitle>Leave this lesson?</DialogTitle>
            <DialogDescription>
              Your progress in this lesson is saved. You can pick up from block 4 of 9 next time.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost">Keep learning</Button>
            </DialogClose>
            <DialogClose asChild>
              <Button>Leave lesson</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Sheet>
        <SheetTrigger asChild>
          <Button variant="outline">Open sheet</Button>
        </SheetTrigger>
        <SheetContent side="bottom" container={container}>
          <SheetHeader>
            <SheetTitle>Ask the tutor</SheetTitle>
            <SheetDescription>Answers are based on the lesson you are on.</SheetDescription>
          </SheetHeader>
          <SheetBody className="space-y-2 text-sm text-muted-foreground">
            <p>Try: &ldquo;Why is the median better here?&rdquo;</p>
          </SheetBody>
          <SheetFooter>
            <Button size="lg">Start a question</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <Tooltip>
        <TooltipTrigger asChild>
          <IconButton label="Save lesson" variant="outline" icon={<Bookmark aria-hidden />} title="" />
        </TooltipTrigger>
        <TooltipContent container={container}>Save to your library</TooltipContent>
      </Tooltip>

      <Button
        variant="soft"
        onClick={() => toast.success('Lesson complete', { description: '+20 XP. Next up: Measures of spread.' })}
      >
        <Bell aria-hidden />
        Show toast
      </Button>
    </div>
  )
}

export function XPDemo() {
  const [xp, setXp] = useState(1240)
  const [gained, setGained] = useState<number | undefined>()
  return (
    <div className="flex flex-wrap items-center gap-3">
      <XPCounter xp={xp} gained={gained} />
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          setGained(15)
          setXp((x) => x + 15)
        }}
      >
        <Sparkles aria-hidden />
        Earn 15 XP
      </Button>
    </div>
  )
}

export function IconButtonsDemo() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <IconButton label="Help" icon={<CircleHelp aria-hidden />} size="sm" />
      <IconButton label="Settings" icon={<Settings aria-hidden />} />
      <IconButton label="Save lesson" icon={<Bookmark aria-hidden />} variant="outline" />
      <IconButton label="Notifications" icon={<Bell aria-hidden />} variant="soft" size="lg" />
    </div>
  )
}
