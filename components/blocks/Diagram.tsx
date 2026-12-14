'use client'

import { ImageOff, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { BlockShell } from '@/components/block-shell'
import { InlineMarkdown } from '@/components/markdown'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { DiagramBlock } from '@/lib/content/schema'
import {
  adaptForWidth,
  mermaidConfig,
  nextDiagramId,
  sanitizeSvg,
  type DiagramTheme,
  type SanitizedSvg,
} from '@/lib/diagram'
import { useTheme } from '@/lib/theme/store'

import type { BlockProps } from './shared'

// Mermaid keeps global config, so renders are serialised: initialise for this diagram's theme, render, repeat.
let queue: Promise<unknown> = Promise.resolve()

function renderMermaid(source: string, theme: DiagramTheme): Promise<SanitizedSvg> {
  const job = queue.then(async () => {
    // Lazy-loaded: Mermaid is large and only lessons with diagrams need it.
    const { default: mermaid } = await import('mermaid')
    mermaid.initialize(mermaidConfig(theme))
    const id = nextDiagramId()
    try {
      const { svg } = await mermaid.render(id, source)
      const clean = sanitizeSvg(svg)
      if (!clean) throw new Error('Diagram output was not an SVG')
      return clean
    } finally {
      // Mermaid leaves its scratch nodes behind when parsing fails.
      document.getElementById(id)?.remove()
      document.getElementById(`d${id}`)?.remove()
    }
  })
  queue = job.catch(() => undefined)
  return job
}

/** Below this width, left-to-right flowcharts are drawn top-to-bottom. */
const NARROW_PX = 520

/** Smallest scale a diagram is shown at before the frame scrolls instead (15px labels stay ≥ ~9px). */
const MIN_SCALE = 0.6

type State = { status: 'loading' } | { status: 'ready'; svg: SanitizedSvg } | { status: 'error'; message: string }

/** The nearest forced theme (e.g. a /design pane) wins over the page theme. */
function themeOf(el: Element | null, fallback: DiagramTheme): DiagramTheme {
  const scope = el?.closest('.dark, .light')
  return scope ? (scope.classList.contains('dark') ? 'dark' : 'light') : fallback
}

/** Mermaid diagram rendered client-side, themed, with a loading state and an error fallback. */
export function Diagram({ block, position, className }: BlockProps<DiagramBlock>) {
  const { resolved } = useTheme()
  const ref = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<State>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  // null until measured; without ResizeObserver (SSR, old browsers) assume wide.
  const [narrow, setNarrow] = useState<boolean | null>(() => (typeof ResizeObserver === 'undefined' ? false : null))

  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setNarrow(entry.contentRect.width < NARROW_PX)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (narrow === null) return
    let cancelled = false
    const theme = themeOf(ref.current, resolved)
    renderMermaid(adaptForWidth(block.mermaid, narrow), theme).then(
      (svg) => !cancelled && setState({ status: 'ready', svg }),
      (e: unknown) =>
        !cancelled && setState({ status: 'error', message: e instanceof Error ? e.message : 'Could not draw the diagram' }),
    )
    return () => {
      cancelled = true
    }
  }, [block.mermaid, resolved, attempt, narrow])

  return (
    <BlockShell type="diagram" position={position} className={className}>
      <figure ref={ref} className="m-0">
        {state.status === 'loading' && (
          <div role="status" aria-busy="true" aria-label="Loading diagram" className="grid gap-3 rounded-xl border p-5">
            <div className="flex items-center justify-center gap-6">
              <Skeleton className="h-12 w-24 rounded-xl" />
              <Skeleton className="h-0.5 w-10" />
              <Skeleton className="h-12 w-24 rounded-xl" />
              <Skeleton className="hidden h-0.5 w-10 sm:block" />
              <Skeleton className="hidden h-12 w-24 rounded-xl sm:block" />
            </div>
          </div>
        )}
        {state.status === 'ready' && (
          <div
            data-testid="diagram-svg"
            role="img"
            aria-label={`Diagram: ${block.caption}`}
            className="animate-fade-up overflow-x-auto rounded-xl border bg-card px-3 py-4 sm:px-5"
          >
            <div
              className="mx-auto [&_svg]:block [&_svg]:h-auto [&_svg]:w-full [&_svg]:!max-w-full"
              // Wide diagrams shrink to fit, but never below MIN_SCALE of natural size (labels stay readable); past
              // that the frame scrolls sideways.
              style={state.svg.width ? { maxWidth: state.svg.width, minWidth: Math.round(state.svg.width * MIN_SCALE) } : undefined}
              // Mermaid output in strict mode, then re-sanitised by sanitizeSvg (no scripts, handlers, embedded
              // documents or external links). Lesson Markdown never takes this path.
              dangerouslySetInnerHTML={{ __html: state.svg.svg }}
            />
          </div>
        )}
        {state.status === 'ready' && (state.svg.width ?? 0) * MIN_SCALE > 320 && (
          <p aria-hidden className="mt-2 text-center text-xs text-muted-foreground sm:hidden">
            Swipe sideways to see the whole diagram
          </p>
        )}
        {state.status === 'error' && (
          <div role="alert" className="rounded-xl border border-dashed border-warning/50 bg-warning-soft/60 p-5">
            <div className="flex items-start gap-3">
              <ImageOff aria-hidden className="mt-0.5 size-5 shrink-0 text-warning-foreground" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-warning-foreground">This diagram couldn&apos;t be drawn</p>
                <p className="mt-1 text-sm text-foreground/80">
                  The caption below still describes it. You can try again, or carry on with the lesson.
                </p>
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Show diagram source</summary>
                  <pre className="mt-2 max-h-48 overflow-auto rounded-lg border bg-card p-3 font-mono text-xs leading-relaxed">
                    {block.mermaid}
                  </pre>
                </details>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setState({ status: 'loading' })
                  setAttempt((a) => a + 1)
                }}
              >
                <RotateCcw aria-hidden />
                Retry
              </Button>
            </div>
          </div>
        )}
        <figcaption className="mt-3 text-center text-sm leading-relaxed text-pretty text-muted-foreground">
          <InlineMarkdown source={block.caption} />
        </figcaption>
      </figure>
    </BlockShell>
  )
}
