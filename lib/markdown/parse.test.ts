import { describe, expect, it } from 'vitest'

import { inlineText, parseInline, parseMarkdown, safeHref } from './parse'

describe('parseInline', () => {
  it('parses strong, em, code and escapes', () => {
    expect(parseInline('a **b** *c* `d` \\*e\\*')).toEqual([
      { type: 'text', value: 'a ' },
      { type: 'strong', children: [{ type: 'text', value: 'b' }] },
      { type: 'text', value: ' ' },
      { type: 'em', children: [{ type: 'text', value: 'c' }] },
      { type: 'text', value: ' ' },
      { type: 'code', value: 'd' },
      { type: 'text', value: ' *e*' },
    ])
  })

  it('treats * between digits or with spaces as multiplication', () => {
    expect(inlineText(parseInline('2*3*4 and 3 * 4 * 5'))).toBe('2*3*4 and 3 * 4 * 5')
    expect(parseInline('2*3*4').every((n) => n.type === 'text')).toBe(true)
  })

  it('does not treat underscores as emphasis', () => {
    expect(parseInline('fill ___ and snake_case_name')).toEqual([{ type: 'text', value: 'fill ___ and snake_case_name' }])
  })

  it('keeps code spans literal', () => {
    expect(parseInline('`**not bold**` and ``a ` b``')).toEqual([
      { type: 'code', value: '**not bold**' },
      { type: 'text', value: ' and ' },
      { type: 'code', value: 'a ` b' },
    ])
  })

  it('keeps raw HTML as text', () => {
    expect(parseInline('<script>alert(1)</script> <img src=x onerror=alert(1)>')).toEqual([
      { type: 'text', value: '<script>alert(1)</script> <img src=x onerror=alert(1)>' },
    ])
  })

  it('only links safe URLs', () => {
    expect(parseInline('[ok](https://example.org)')[0]).toMatchObject({ type: 'link', href: 'https://example.org' })
    expect(parseInline('[bad](javascript:alert(1))').some((n) => n.type === 'link')).toBe(false)
    expect(parseInline('[bad](data:text/html,x)')).toEqual([{ type: 'text', value: 'bad' }])
    expect(safeHref('mailto:a@b.c')).toBe('mailto:a@b.c')
    expect(safeHref('/relative')).toBeNull()
    expect(safeHref('JAVASCRIPT:alert(1)')).toBeNull()
  })

  it('turns soft line breaks into spaces', () => {
    expect(inlineText(parseInline('one\ntwo'))).toBe('one two')
  })

  it('leaves unmatched delimiters alone', () => {
    expect(inlineText(parseInline('a ** b and `c'))).toBe('a ** b and `c')
  })
})

describe('parseMarkdown', () => {
  it('splits paragraphs and lists', () => {
    const ast = parseMarkdown('Intro line\ncontinues.\n\n- one\n- **two**\n\n1. first\n2. second')
    expect(ast.map((b) => b.type)).toEqual(['paragraph', 'list', 'list'])
    const [, ul, ol] = ast
    expect(ul).toMatchObject({ type: 'list', ordered: false })
    expect(ol).toMatchObject({ type: 'list', ordered: true, start: 1 })
    if (ul?.type === 'list') expect(ul.items).toHaveLength(2)
  })

  it('parses a list directly after a paragraph line', () => {
    const ast = parseMarkdown('Key points:\n- a\n- b')
    expect(ast.map((b) => b.type)).toEqual(['paragraph', 'list'])
  })

  it('supports nested lists', () => {
    const ast = parseMarkdown('- a\n  - a1\n  - a2\n- b')
    const list = ast[0]
    expect(list?.type).toBe('list')
    if (list?.type === 'list') {
      expect(list.items).toHaveLength(2)
      expect(list.items[0]!.map((b) => b.type)).toEqual(['paragraph', 'list'])
    }
  })

  it('parses fenced code verbatim', () => {
    const ast = parseMarkdown('Run:\n\n```python\n# comment\nprint("<b>hi</b>")\n```\n\nDone.')
    expect(ast).toEqual([
      { type: 'paragraph', children: [{ type: 'text', value: 'Run:' }] },
      { type: 'code', lang: 'python', value: '# comment\nprint("<b>hi</b>")' },
      { type: 'paragraph', children: [{ type: 'text', value: 'Done.' }] },
    ])
  })

  it('parses tables with alignment', () => {
    const ast = parseMarkdown('| A | B |\n|:---|---:|\n| 1 | `x|y` |\n| 2 | 3 |')
    expect(ast[0]).toMatchObject({ type: 'table', align: ['left', 'right'] })
    if (ast[0]?.type === 'table') {
      expect(ast[0].rows).toHaveLength(2)
      expect(ast[0].rows[0]![1]).toEqual([{ type: 'code', value: 'x|y' }])
    }
  })

  it('parses blockquotes and headings', () => {
    const ast = parseMarkdown('> **Outcome** for who\n\n## Title')
    expect(ast[0]).toMatchObject({ type: 'quote' })
    expect(ast[1]).toMatchObject({ type: 'heading', level: 2 })
  })

  it('handles empty input and CRLF', () => {
    expect(parseMarkdown('')).toEqual([])
    expect(parseMarkdown('a\r\n\r\nb')).toHaveLength(2)
  })

  it('is bounded on pathological nesting', () => {
    const deep = '> '.repeat(200) + 'x'
    expect(() => parseMarkdown(deep)).not.toThrow()
    expect(() => parseInline('*'.repeat(5000))).not.toThrow()
  })
})
