// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'

import { adaptForWidth, mermaidConfig, nextDiagramId, sanitizeSvg } from './index'

describe('mermaidConfig', () => {
  it('is always strict and themed', () => {
    for (const theme of ['light', 'dark'] as const) {
      const c = mermaidConfig(theme)
      expect(c.securityLevel).toBe('strict')
      expect(c.startOnLoad).toBe(false)
      expect(c.theme).toBe('base')
      expect(c.themeVariables.darkMode).toBe(theme === 'dark')
      // Mermaid can only do colour maths on hex.
      for (const [k, v] of Object.entries(c.themeVariables))
        if (/Color|Bkg|Border|background/.test(k)) expect(v, k).toMatch(/^#[0-9a-f]{6}$/i)
    }
    expect(mermaidConfig('light').themeVariables.primaryColor).not.toBe(mermaidConfig('dark').themeVariables.primaryColor)
  })

  it('hands out unique ids', () => {
    expect(nextDiagramId()).not.toBe(nextDiagramId())
  })
})

describe('sanitizeSvg', () => {
  it('keeps ordinary SVG', () => {
    const r = sanitizeSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 10"><g class="node"><rect width="5" height="5"/><text>A</text></g><a href="#x"><text>B</text></a><foreignObject><div xmlns="http://www.w3.org/1999/xhtml"><span class="nodeLabel"><p>Line<br/>two</p></span></div></foreignObject></svg>')
    expect(r?.width).toBe(120)
    const out = r!.svg
    expect(out).toContain('viewBox="0 0 120 10"')
    expect(out).toContain('<span class="nodeLabel"><p>Line<br>two</p></span>')
    expect(out).toContain('<rect')
    expect(out).toContain('>A</text>')
    expect(out).toContain('href="#x"')
  })

  it('strips scripts, handlers, non-text HTML in labels and external links', () => {
    const out = sanitizeSvg(
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" onload="alert(1)"><script>alert(1)</script><foreignObject><div xmlns="http://www.w3.org/1999/xhtml"><img src="x" onerror="alert(1)"/></div></foreignObject><a href="javascript:alert(1)"><text onclick="alert(1)">x</text></a><a xlink:href="https://evil.example"><text>y</text></a><rect style="fill:url(https://evil.example/x)"/></svg>',
    )!.svg
    expect(out).not.toMatch(/script|onload|onclick|onerror|<img|javascript:|evil\.example/i)
    expect(out).toContain('>x</text>')
  })

  it('rejects non-SVG input', () => {
    expect(sanitizeSvg('<html><body>hi</body></html>')).toBeNull()
    expect(sanitizeSvg('not markup')).toBeNull()
    expect(sanitizeSvg('<svg></svg><svg></svg>')).toBeNull()
  })
})

describe('adaptForWidth', () => {
  it('turns horizontal flowcharts vertical on narrow screens only', () => {
    expect(adaptForWidth('flowchart LR\n  A --> B', true)).toBe('flowchart TD\n  A --> B')
    expect(adaptForWidth('graph RL\n  A --> B', true)).toBe('graph BT\n  A --> B')
    expect(adaptForWidth('%% note\nflowchart LR\n  A', true)).toBe('%% note\nflowchart TD\n  A')
    expect(adaptForWidth('flowchart LR\n  A --> B', false)).toBe('flowchart LR\n  A --> B')
    expect(adaptForWidth('flowchart TD\n  A --> B', true)).toBe('flowchart TD\n  A --> B')
    expect(adaptForWidth('sequenceDiagram\n  A->>B: LR', true)).toBe('sequenceDiagram\n  A->>B: LR')
    // Only the header, never labels.
    expect(adaptForWidth('flowchart LR\n  A[LR] --> B', true)).toBe('flowchart TD\n  A[LR] --> B')
  })
})
