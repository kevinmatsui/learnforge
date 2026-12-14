import { Fragment, useMemo } from 'react'
import type * as React from 'react'

import { parseInline, parseMarkdown, type Inline, type MdBlock } from '@/lib/markdown/parse'
import { cn } from '@/lib/utils'

/*
 * Renders lesson Markdown as React elements from the AST in lib/markdown/parse.ts. There is no
 * dangerouslySetInnerHTML here or anywhere downstream: React escapes every text node, so raw HTML in content shows up
 * as text and can never execute (SPEC section 11.4).
 */

/** Render context: optional fill-in-the-blank slots. Every `___` in text or code becomes `blank(n)`, n counting up. */
interface Ctx {
  blank?: (index: number) => React.ReactNode
  n: number
}

const BLANK = '___'

function withBlanks(text: string, ctx: Ctx, key: string): React.ReactNode {
  if (!ctx.blank || !text.includes(BLANK)) return text
  const parts = text.split(BLANK)
  return parts.map((part, i) => (
    <Fragment key={`${key}~${i}`}>
      {part}
      {i < parts.length - 1 && ctx.blank!(ctx.n++)}
    </Fragment>
  ))
}

function renderInline(nodes: Inline[], ctx: Ctx, keyPrefix = ''): React.ReactNode[] {
  return nodes.map((n, i) => {
    const key = `${keyPrefix}${i}`
    switch (n.type) {
      case 'text':
        return <Fragment key={key}>{withBlanks(n.value, ctx, key)}</Fragment>
      case 'strong':
        return (
          <strong key={key} className="font-semibold text-foreground">
            {renderInline(n.children, ctx, key + '.')}
          </strong>
        )
      case 'em':
        return <em key={key}>{renderInline(n.children, ctx, key + '.')}</em>
      case 'code':
        return (
          <code
            key={key}
            className="rounded-md border border-border/60 bg-muted px-1.5 py-0.5 font-mono text-[0.875em] break-words [overflow-wrap:anywhere]"
          >
            {withBlanks(n.value, ctx, key)}
          </code>
        )
      case 'link':
        return (
          <a
            key={key}
            href={n.href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="font-medium text-primary underline underline-offset-4 hover:no-underline"
          >
            {renderInline(n.children, ctx, key + '.')}
          </a>
        )
      case 'break':
        return <br key={key} />
    }
  })
}

const ALIGN = { left: 'text-left', center: 'text-center', right: 'text-right' } as const

function renderBlocks(blocks: MdBlock[], ctx: Ctx, tight = false, keyPrefix = ''): React.ReactNode[] {
  return blocks.map((b, i) => {
    const key = `${keyPrefix}${i}`
    switch (b.type) {
      case 'paragraph':
        return tight ? (
          <Fragment key={key}>{renderInline(b.children, ctx, key)}</Fragment>
        ) : (
          <p key={key}>{renderInline(b.children, ctx, key)}</p>
        )
      case 'heading':
        return (
          <p key={key} role="heading" aria-level={Math.min(6, b.level + 3)} className="font-serif text-lg font-semibold">
            {renderInline(b.children, ctx, key)}
          </p>
        )
      case 'list': {
        const Tag = b.ordered ? 'ol' : 'ul'
        return (
          <Tag
            key={key}
            start={b.ordered && b.start !== 1 ? b.start : undefined}
            className={cn(
              'space-y-1.5 pl-6',
              b.ordered ? 'list-decimal marker:font-medium marker:text-muted-foreground' : 'list-disc marker:text-primary/70',
            )}
          >
            {b.items.map((item, j) => {
              const isTight = item.length <= 1 || item.slice(1).every((x) => x.type === 'list')
              return (
                <li key={j} className={cn('pl-1', !isTight && 'space-y-3')}>
                  {renderBlocks(item, ctx, isTight, `${key}.${j}.`)}
                </li>
              )
            })}
          </Tag>
        )
      }
      case 'code':
        return (
          <div key={key} className="relative">
            {b.lang && (
              <span className="absolute top-2 right-3 font-mono text-[11px] tracking-wide text-muted-foreground uppercase select-none">
                {b.lang}
              </span>
            )}
            <pre className="overflow-x-auto rounded-xl border bg-muted/60 px-4 py-3 font-mono text-sm leading-relaxed">
              <code>{withBlanks(b.value, ctx, key)}</code>
            </pre>
          </div>
        )
      case 'quote':
        return (
          <blockquote key={key} className="space-y-3 border-l-4 border-primary/40 pl-4 text-foreground/90">
            {renderBlocks(b.children, ctx, false, key + '.')}
          </blockquote>
        )
      case 'table':
        return (
          <div key={key} className="overflow-x-auto rounded-xl border" tabIndex={0} role="region" aria-label="Table">
            <table className="w-full border-collapse text-sm">
              <thead className="bg-muted/70">
                <tr>
                  {b.head.map((cell, c) => (
                    <th
                      key={c}
                      scope="col"
                      className={cn('px-3 py-2 text-left font-semibold whitespace-nowrap', b.align[c] && ALIGN[b.align[c]!])}
                    >
                      {renderInline(cell, ctx, `${key}.h${c}.`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.rows.map((row, r) => (
                  <tr key={r} className="border-t">
                    {row.map((cell, c) => (
                      <td key={c} className={cn('px-3 py-2 align-top', b.align[c] && ALIGN[b.align[c]!])}>
                        {renderInline(cell, ctx, `${key}.${r}.${c}.`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
    }
  })
}

/** Block-level Markdown (paragraphs, lists, tables, code, quotes). */
export function Markdown({
  source,
  className,
  blank,
}: {
  source: string
  className?: string
  /** Renders each `___` (fill blocks). Without it, underscores stay literal. */
  blank?: (index: number) => React.ReactNode
}) {
  const blocks = useMemo(() => parseMarkdown(source), [source])
  return (
    <div data-slot="markdown" className={cn('space-y-4 leading-relaxed', className)}>
      {renderBlocks(blocks, { blank, n: 0 })}
    </div>
  )
}

/** Inline-only Markdown (bold, italic, code, links) for options, labels and one-line prompts. */
export function InlineMarkdown({ source }: { source: string }) {
  const nodes = useMemo(() => parseInline(source), [source])
  return <>{renderInline(nodes, { n: 0 })}</>
}
