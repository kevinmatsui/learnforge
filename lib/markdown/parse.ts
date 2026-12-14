/**
 * A small Markdown parser for lesson copy. It produces a plain-data AST that components/markdown.tsx renders as React
 * elements, so there is no HTML string anywhere in the pipeline: raw HTML in content (`<script>`, `<b>`, `<img
 * onerror>`) can only ever come out as visible text (SPEC section 11.4). Links are kept only for http(s) and mailto.
 *
 * Supported (the subset content uses, see docs/CONTENT_SCHEMA.md):
 *   blocks:  paragraphs, ATX headings, bullet and numbered lists (nestable), fenced code, blockquotes, pipe tables
 *   inline:  **strong**, *em*, `code`, [text](https://link), backslash escapes, soft line breaks
 * Underscore emphasis is deliberately NOT supported: `___` marks fill-in blanks and identifiers like snake_case are
 * common in code lessons.
 */

export type Inline =
  | { type: 'text'; value: string }
  | { type: 'strong'; children: Inline[] }
  | { type: 'em'; children: Inline[] }
  | { type: 'code'; value: string }
  | { type: 'link'; href: string; children: Inline[] }
  | { type: 'break' }

export type Align = 'left' | 'center' | 'right' | null

export type MdBlock =
  | { type: 'paragraph'; children: Inline[] }
  | { type: 'heading'; level: number; children: Inline[] }
  | { type: 'list'; ordered: boolean; start: number; items: MdBlock[][] }
  | { type: 'code'; lang: string; value: string }
  | { type: 'quote'; children: MdBlock[] }
  | { type: 'table'; align: Align[]; head: Inline[][]; rows: Inline[][][] }

const MAX_DEPTH = 8

// ------------------------------------------------------------------------------------------------ inline

const ESCAPABLE = new Set('\\`*_{}[]()#+-.!|<>~"\''.split(''))

/** Only these link targets survive; everything else (javascript:, data:, relative paths) renders as plain text. */
export function safeHref(href: string): string | null {
  const h = href.trim()
  return /^(https?:\/\/|mailto:)[^\s<>"']+$/i.test(h) ? h : null
}

export function parseInline(src: string, depth = 0): Inline[] {
  const out: Inline[] = []
  let buf = ''
  const flush = () => {
    if (buf) out.push({ type: 'text', value: buf })
    buf = ''
  }
  let i = 0
  while (i < src.length) {
    const c = src[i]!

    if (c === '\\' && i + 1 < src.length && ESCAPABLE.has(src[i + 1]!)) {
      buf += src[i + 1]
      i += 2
      continue
    }

    if (c === '\n') {
      // A trailing backslash or two trailing spaces mean a hard break; otherwise a soft break is a space.
      if (buf.endsWith('  ')) {
        buf = buf.trimEnd()
        flush()
        out.push({ type: 'break' })
      } else {
        buf = buf.trimEnd() + ' '
      }
      i++
      while (src[i] === ' ') i++
      continue
    }

    if (c === '`') {
      let n = 0
      while (src[i + n] === '`') n++
      const fence = '`'.repeat(n)
      const close = src.indexOf(fence, i + n)
      // The closing run must be exactly n backticks long.
      if (close !== -1 && src[close + n] !== '`') {
        flush()
        let code = src.slice(i + n, close).replace(/\n/g, ' ')
        if (code.length > 2 && code.startsWith(' ') && code.endsWith(' ') && code.trim()) code = code.slice(1, -1)
        out.push({ type: 'code', value: code })
        i = close + n
        continue
      }
      buf += fence
      i += n
      continue
    }

    if (c === '*' && depth < MAX_DEPTH) {
      const strong = src.startsWith('**', i)
      const marker = strong ? '**' : '*'
      const start = i + marker.length
      // Opening delimiter must be followed by non-space; closing must follow non-space. A single `*` between
      // alphanumerics (2*3*4, a*b) is multiplication, not emphasis.
      const intraword = !strong && i > 0 && /[\p{L}\p{N}]/u.test(src[i - 1]!)
      if (start < src.length && !/\s/.test(src[start]!) && !intraword) {
        const close = findClosing(src, start, marker)
        if (close !== -1) {
          flush()
          const children = parseInline(src.slice(start, close), depth + 1)
          out.push(strong ? { type: 'strong', children } : { type: 'em', children })
          i = close + marker.length
          continue
        }
      }
      buf += marker
      i += marker.length
      continue
    }

    if (c === '[' && depth < MAX_DEPTH) {
      const m = /^\[([^\]\n]+)\]\(([^)\s]*)\)/.exec(src.slice(i))
      if (m) {
        const href = safeHref(m[2]!)
        flush()
        const children = parseInline(m[1]!, depth + 1)
        if (href) out.push({ type: 'link', href, children })
        else out.push(...children)
        i += m[0].length
        continue
      }
    }

    buf += c
    i++
  }
  flush()
  return out
}

/** Finds the closing `marker` for emphasis starting at `from`, skipping code spans and escapes. */
function findClosing(src: string, from: number, marker: string): number {
  let i = from
  while (i < src.length) {
    const c = src[i]!
    if (c === '\\') {
      i += 2
      continue
    }
    if (c === '`') {
      let n = 0
      while (src[i + n] === '`') n++
      const close = src.indexOf('`'.repeat(n), i + n)
      i = close === -1 ? i + n : close + n
      continue
    }
    if (src.startsWith(marker, i) && i > from && !/\s/.test(src[i - 1]!)) {
      if (marker === '*') {
        // `*a **b** c*`: a `**` inside an em is a nested strong, not the end of the em.
        if (src[i + 1] === '*') {
          const inner = findClosing(src, i + 2, '**')
          if (inner !== -1) {
            i = inner + 2
            continue
          }
        }
        return i
      }
      return i
    }
    i++
  }
  return -1
}

// ------------------------------------------------------------------------------------------------ blocks

const FENCE_RE = /^ {0,3}(`{3,}|~{3,})\s*([\w+-]*)/
const HEADING_RE = /^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$/
const QUOTE_RE = /^ {0,3}>\s?/
const LIST_RE = /^( *)([-*+]|\d{1,9}[.)])( +|$)/
const TABLE_SEP_RE = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/

const isBlank = (l: string) => l.trim() === ''

function splitRow(line: string): string[] {
  let s = line.trim()
  if (s.startsWith('|')) s = s.slice(1)
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1)
  const cells: string[] = []
  let cur = ''
  let inCode = false
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!
    if (c === '\\' && s[i + 1] === '|') {
      cur += '|'
      i++
    } else if (c === '`') {
      inCode = !inCode
      cur += c
    } else if (c === '|' && !inCode) {
      cells.push(cur.trim())
      cur = ''
    } else cur += c
  }
  cells.push(cur.trim())
  return cells
}

function startsBlock(lines: string[], i: number): boolean {
  const l = lines[i]!
  return (
    FENCE_RE.test(l) ||
    HEADING_RE.test(l) ||
    QUOTE_RE.test(l) ||
    LIST_RE.test(l) ||
    (l.includes('|') && i + 1 < lines.length && TABLE_SEP_RE.test(lines[i + 1]!) && lines[i + 1]!.includes('-'))
  )
}

export function parseMarkdown(src: string, depth = 0): MdBlock[] {
  const lines = src.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n')
  return parseLines(lines, depth)
}

function parseLines(lines: string[], depth: number): MdBlock[] {
  const blocks: MdBlock[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]!
    if (isBlank(line)) {
      i++
      continue
    }

    // Fenced code
    const fence = FENCE_RE.exec(line)
    if (fence) {
      const marker = fence[1]!
      const body: string[] = []
      i++
      while (i < lines.length && !lines[i]!.trim().startsWith(marker)) body.push(lines[i++]!)
      i++ // closing fence (or end of input)
      blocks.push({ type: 'code', lang: fence[2] ?? '', value: body.join('\n') })
      continue
    }

    // Heading
    const heading = HEADING_RE.exec(line)
    if (heading) {
      blocks.push({ type: 'heading', level: heading[1]!.length, children: parseInline(heading[2]!) })
      i++
      continue
    }

    // Blockquote
    if (QUOTE_RE.test(line) && depth < MAX_DEPTH) {
      const body: string[] = []
      while (i < lines.length && !isBlank(lines[i]!) && (QUOTE_RE.test(lines[i]!) || body.length > 0)) {
        if (!QUOTE_RE.test(lines[i]!) && startsBlock(lines, i)) break
        body.push(lines[i]!.replace(QUOTE_RE, ''))
        i++
      }
      blocks.push({ type: 'quote', children: parseLines(body, depth + 1) })
      continue
    }

    // Table: header row, separator row, body rows
    if (line.includes('|') && i + 1 < lines.length && TABLE_SEP_RE.test(lines[i + 1]!) && lines[i + 1]!.includes('-')) {
      const head = splitRow(line)
      const align: Align[] = splitRow(lines[i + 1]!).map((c) => {
        const l = c.startsWith(':')
        const r = c.endsWith(':')
        return l && r ? 'center' : r ? 'right' : l ? 'left' : null
      })
      i += 2
      const rows: Inline[][][] = []
      while (i < lines.length && !isBlank(lines[i]!) && lines[i]!.includes('|')) {
        const cells = splitRow(lines[i]!)
        rows.push(head.map((_, ci) => parseInline(cells[ci] ?? '')))
        i++
      }
      blocks.push({
        type: 'table',
        align: head.map((_, ci) => align[ci] ?? null),
        head: head.map((h) => parseInline(h)),
        rows,
      })
      continue
    }

    // List
    const li = LIST_RE.exec(line)
    if (li && depth < MAX_DEPTH) {
      const baseIndent = li[1]!.length
      const ordered = /\d/.test(li[2]!)
      const start = ordered ? parseInt(li[2]!, 10) : 1
      const items: string[][] = []
      while (i < lines.length) {
        const m = LIST_RE.exec(lines[i]!)
        if (!m || m[1]!.length !== baseIndent || /\d/.test(m[2]!) !== ordered) break
        const contentIndent = m[0].length
        const item = [lines[i]!.slice(contentIndent)]
        i++
        // Continuation: indented lines (nested lists, extra paragraphs after a blank) or lazy paragraph lines.
        while (i < lines.length) {
          const l = lines[i]!
          if (isBlank(l)) {
            const next = lines[i + 1]
            if (next !== undefined && !isBlank(next) && next.length - next.trimStart().length > baseIndent) {
              item.push('')
              i++
              continue
            }
            break
          }
          const indent = l.length - l.trimStart().length
          if (indent > baseIndent) {
            item.push(l.slice(Math.min(indent, contentIndent)))
            i++
            continue
          }
          if (LIST_RE.test(l) || startsBlock(lines, i)) break
          item.push(l.trimStart()) // lazy continuation
          i++
        }
        items.push(item)
        // A blank line between items keeps the list going.
        if (i < lines.length && isBlank(lines[i]!)) {
          let j = i
          while (j < lines.length && isBlank(lines[j]!)) j++
          const m2 = j < lines.length ? LIST_RE.exec(lines[j]!) : null
          if (m2 && m2[1]!.length === baseIndent && /\d/.test(m2[2]!) === ordered) i = j
        }
      }
      blocks.push({ type: 'list', ordered, start, items: items.map((it) => parseLines(it, depth + 1)) })
      continue
    }

    // Paragraph
    const para: string[] = [line]
    i++
    while (i < lines.length && !isBlank(lines[i]!) && !startsBlock(lines, i)) para.push(lines[i++]!)
    blocks.push({ type: 'paragraph', children: parseInline(para.map((l) => l.trimStart()).join('\n').trimEnd()) })
  }
  return blocks
}

/** Plain text of inline nodes (for aria-labels and comparisons). */
export function inlineText(nodes: Inline[]): string {
  return nodes
    .map((n) => {
      switch (n.type) {
        case 'text':
        case 'code':
          return n.value
        case 'break':
          return ' '
        default:
          return inlineText(n.children)
      }
    })
    .join('')
}
