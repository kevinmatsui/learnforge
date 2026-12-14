'use client'

import { Minus, Plus, TriangleAlert } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type * as React from 'react'

import { BlockShell } from '@/components/block-shell'
import { IconButton } from '@/components/ui/icon-button'
import { compileExpr, formatNumber, formatWithUnit } from '@/lib/expr'
import type { SliderBlock } from '@/lib/content/schema'
import { cn } from '@/lib/utils'

import { promptParts, type BlockProps } from './shared'

const SAMPLES = 96

/** Snap to the slider grid and drop float noise (0.1 + 0.2). */
function snap(v: number, min: number, max: number, step: number): number {
  const n = Math.round((v - min) / step)
  const decimals = (String(step).split('.')[1] ?? '').length
  return Math.min(max, Math.max(min, Number((min + n * step).toFixed(Math.min(decimals + 2, 10)))))
}

/**
 * Parameter explorer: drag the slider, the output recomputes live from the whitelisted expression (lib/expr, never
 * eval). A small chart shows the whole curve with the current point. Reports a result the first time it's moved.
 */
export function Slider({ block, onResult, position, className }: BlockProps<SliderBlock>) {
  const { name, min, max, step, initial } = block.var
  const inputId = useId()
  const [value, setValue] = useState(initial)
  const compiled = useMemo(() => compileExpr(block.expr, name), [block.expr, name])
  const { title, body } = promptParts(block.prompt)
  const reported = useRef(false)
  const callback = useRef(onResult)
  useEffect(() => {
    callback.current = onResult
  }, [onResult])

  const change = (v: number) => {
    const next = snap(v, min, max, step)
    setValue(next)
    if (!reported.current && next !== initial) {
      reported.current = true
      callback.current?.({ correct: true, attempts: 1, usedHint: false })
    }
  }

  const output = compiled.ok ? compiled.at(value) : NaN
  const outputText = formatWithUnit(output, block.unit)
  const pct = ((value - min) / (max - min)) * 100

  const curve = useMemo(() => {
    if (!compiled.ok) return null
    const count = Math.min(SAMPLES, Math.floor((max - min) / step) + 1)
    const pts: [number, number][] = []
    for (let i = 0; i < count; i++) {
      const x = count === 1 ? min : min + ((max - min) * i) / (count - 1)
      const y = compiled.at(x)
      if (Number.isFinite(y)) pts.push([x, y])
    }
    if (pts.length < 2) return null
    const ys = pts.map((p) => p[1])
    return { pts, lo: Math.min(...ys), hi: Math.max(...ys) }
  }, [compiled, min, max, step])

  if (!compiled.ok) {
    return (
      <BlockShell type="slider" title={title} position={position} className={className}>
        {body}
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-warning-foreground" />
          <p>
            <span className="font-semibold text-warning-foreground">This explorer can&apos;t run.</span> Its formula
            isn&apos;t one we can evaluate ({compiled.error}). The rest of the lesson works as normal.
          </p>
        </div>
      </BlockShell>
    )
  }

  const valueText = `${name} = ${formatNumber(value)}; ${block.outputLabel}: ${outputText}`

  return (
    <BlockShell type="slider" title={title} position={position} className={className}>
      {body}
      <div className="overflow-hidden rounded-2xl border bg-secondary/40">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 px-4 pt-4 sm:px-5 sm:pt-5">
          <div className="min-w-0">
            <p className="text-sm font-medium text-muted-foreground">{block.outputLabel}</p>
            <p
              data-testid="slider-output"
              className={cn(
                'font-semibold tracking-tight text-foreground tabular-nums transition-colors',
                outputText.length > 14 ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl',
                !Number.isFinite(output) && 'text-muted-foreground',
              )}
            >
              {outputText}
            </p>
          </div>
          <p className="pb-1 font-mono text-sm text-muted-foreground">
            {name} = <span className="font-semibold text-foreground tabular-nums">{formatNumber(value)}</span>
          </p>
        </div>

        {/* Same horizontal inset as the slider thumb's travel, so the marker sits right above the thumb. */}
        {curve && (
          <div className="px-16 sm:px-18">
            <Sparkline curve={curve} x={value} y={output} min={min} max={max} />
          </div>
        )}

        <div className="border-t bg-card/60 px-3 py-3 sm:px-4">
          <label htmlFor={inputId} className="sr-only">
            {name}
          </label>
          <div className="flex items-center gap-2 sm:gap-3">
            <IconButton
              label={`Decrease ${name}`}
              icon={<Minus aria-hidden />}
              size="sm"
              variant="outline"
              disabled={value <= min}
              onClick={() => change(value - step)}
            />
            <input
              id={inputId}
              type="range"
              min={min}
              max={max}
              step={step}
              value={value}
              aria-valuetext={valueText}
              onChange={(e) => change(Number(e.target.value))}
              style={{ '--pct': `${pct}%` } as React.CSSProperties}
              className={cn(
                'h-8 min-w-0 flex-1 cursor-pointer appearance-none bg-transparent outline-none',
                '[&::-webkit-slider-runnable-track]:h-2 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-[linear-gradient(to_right,var(--primary)_var(--pct),var(--secondary)_var(--pct))]',
                '[&::-webkit-slider-thumb]:-mt-2 [&::-webkit-slider-thumb]:size-6 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-primary [&::-webkit-slider-thumb]:bg-background [&::-webkit-slider-thumb]:shadow-raised [&::-webkit-slider-thumb]:transition-transform active:[&::-webkit-slider-thumb]:scale-110',
                '[&::-moz-range-track]:h-2 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-secondary [&::-moz-range-progress]:h-2 [&::-moz-range-progress]:rounded-full [&::-moz-range-progress]:bg-primary',
                '[&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-primary [&::-moz-range-thumb]:bg-background',
                'focus-visible:[&::-webkit-slider-thumb]:ring-[4px] focus-visible:[&::-webkit-slider-thumb]:ring-ring/40',
              )}
            />
            <IconButton
              label={`Increase ${name}`}
              icon={<Plus aria-hidden />}
              size="sm"
              variant="outline"
              disabled={value >= max}
              onClick={() => change(value + step)}
            />
          </div>
          {/* Aligned with the thumb's travel: outer padding + step button + gap + half the thumb. */}
          <div aria-hidden className="mt-0.5 flex justify-between px-13 text-xs text-muted-foreground tabular-nums sm:px-14">
            <span className="-translate-x-1/2">{formatNumber(min)}</span>
            <span className="translate-x-1/2">{formatNumber(max)}</span>
          </div>
        </div>
      </div>
    </BlockShell>
  )
}

/** The output across the slider's range, with the current point. Decorative: the numbers above carry the meaning. */
function Sparkline({
  curve,
  x,
  y,
  min,
  max,
}: {
  curve: { pts: [number, number][]; lo: number; hi: number }
  x: number
  y: number
  min: number
  max: number
}) {
  const W = 400
  const H = 72
  const pad = 6
  const span = curve.hi - curve.lo || 1
  const sx = (v: number) => ((v - min) / (max - min)) * W
  const sy = (v: number) => (curve.hi === curve.lo ? H / 2 : H - pad - ((v - curve.lo) / span) * (H - 2 * pad))
  const d = curve.pts.map(([px, py], i) => `${i ? 'L' : 'M'}${sx(px).toFixed(1)},${sy(py).toFixed(1)}`).join(' ')
  const area = `${d} L${sx(curve.pts.at(-1)![0]).toFixed(1)},${H} L${sx(curve.pts[0]![0]).toFixed(1)},${H} Z`
  const finite = Number.isFinite(y)
  const dotY = finite ? Math.min(H - pad, Math.max(pad, sy(y))) : 0
  return (
    <div aria-hidden className="relative mt-2 h-16 overflow-visible sm:h-20">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 block size-full">
        <path d={area} className="fill-primary/10" />
        <path
          d={d}
          className="fill-none stroke-primary/70"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
        />
        <line
          x1={sx(x)}
          x2={sx(x)}
          y1={0}
          y2={H}
          className="stroke-primary/40"
          strokeDasharray="3 3"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {/* HTML dot so it stays round however the chart stretches. */}
      {finite && (
        <span
          className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-primary shadow-card"
          style={{ left: `${(sx(x) / W) * 100}%`, top: `${(dotY / H) * 100}%` }}
        />
      )}
    </div>
  )
}
