// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { InlineMarkdown, Markdown } from './markdown'

afterEach(cleanup)

describe('Markdown', () => {
  it('renders formatting as elements', () => {
    const { container } = render(<Markdown source={'Hello **world** and *you*.\n\n- `a`\n- b'} />)
    expect(container.querySelector('strong')?.textContent).toBe('world')
    expect(container.querySelector('em')?.textContent).toBe('you')
    expect(container.querySelectorAll('ul > li')).toHaveLength(2)
    expect(container.querySelector('code')?.textContent).toBe('a')
  })

  it('never renders raw HTML from content', () => {
    const evil =
      '<script>window.__pwned = 1</script>\n\n<img src=x onerror="window.__pwned=1"> <b>bold?</b> <a href="javascript:alert(1)">x</a>\n\n[click](javascript:alert(1))'
    const { container } = render(<Markdown source={evil} />)
    expect(container.querySelector('script, img, b, iframe')).toBeNull()
    expect(container.querySelector('a')).toBeNull()
    expect(container.textContent).toContain('<script>window.__pwned = 1</script>')
    expect(container.textContent).toContain('<b>bold?</b>')
    expect((window as unknown as { __pwned?: number }).__pwned).toBeUndefined()
  })

  it('renders safe links with rel=noopener', () => {
    render(<Markdown source="See [docs](https://example.org)." />)
    const a = screen.getByRole('link', { name: 'docs' })
    expect(a.getAttribute('href')).toBe('https://example.org')
    expect(a.getAttribute('rel')).toContain('noopener')
  })

  it('renders tables with header cells', () => {
    render(<Markdown source={'| Words | Op |\n|---|---|\n| sum | + |'} />)
    expect(screen.getByRole('columnheader', { name: 'Words' })).toBeTruthy()
    expect(screen.getByRole('cell', { name: '+' })).toBeTruthy()
  })

  it('renders code fences in pre', () => {
    const { container } = render(<Markdown source={'```python\nprint("hi")\n```'} />)
    expect(container.querySelector('pre code')?.textContent).toBe('print("hi")')
    expect(container.textContent).toContain('python')
  })

  it('InlineMarkdown renders no block elements', () => {
    const { container } = render(
      <span>
        <InlineMarkdown source="**a** `b`" />
      </span>,
    )
    expect(container.querySelector('p, div, ul')).toBeNull()
    expect(container.querySelector('strong')).toBeTruthy()
  })

  it('renders every markdown string in content/ without throwing or leaking HTML', () => {
    const root = join(process.cwd(), 'content/topics')
    const strings: string[] = []
    const walk = (v: unknown) => {
      if (typeof v === 'string') strings.push(v)
      else if (v && typeof v === 'object') Object.values(v).forEach(walk)
    }
    for (const topic of readdirSync(root)) {
      walk(JSON.parse(readFileSync(join(root, topic, 'topic.json'), 'utf8')))
      for (const f of readdirSync(join(root, topic, 'lessons')))
        walk(JSON.parse(readFileSync(join(root, topic, 'lessons', f), 'utf8')))
    }
    expect(strings.length).toBeGreaterThan(100)
    for (const s of strings) {
      const { container } = render(<Markdown source={s} />)
      expect(container.querySelector('script, img, iframe, object, embed, style')).toBeNull()
      cleanup()
    }
  })
})
