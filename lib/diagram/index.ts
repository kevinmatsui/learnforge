/**
 * Mermaid configuration for `diagram` blocks. Mermaid's colour maths needs hex colours (not oklch), so the palette
 * here mirrors the design tokens in app/globals.css by hand. `securityLevel: 'strict'` makes Mermaid sanitise labels
 * (no HTML/script, no click handlers) and is never relaxed.
 */

export type DiagramTheme = 'light' | 'dark'

// next/font exposes the self-hosted Inter through this variable (app/fonts.ts).
const FONT = 'var(--font-inter), ui-sans-serif, system-ui, sans-serif'

const PALETTE = {
  light: {
    background: '#ffffff',
    primaryColor: '#eef0ff', // accent (soft brand)
    primaryBorderColor: '#6366f1',
    primaryTextColor: '#27272a',
    secondaryColor: '#f4f4f5',
    secondaryBorderColor: '#a1a1aa',
    tertiaryColor: '#fafafa',
    tertiaryBorderColor: '#d4d4d8',
    lineColor: '#71717a',
    textColor: '#27272a',
    edgeLabelBackground: '#ffffff',
    noteBkgColor: '#fef9c3',
    noteBorderColor: '#eab308',
    noteTextColor: '#422006',
    actorBkg: '#eef0ff',
    actorBorder: '#6366f1',
    signalColor: '#3f3f46',
  },
  dark: {
    background: '#1c1c20',
    primaryColor: '#2c2b4d',
    primaryBorderColor: '#8b8ff5',
    primaryTextColor: '#f4f4f5',
    secondaryColor: '#27272a',
    secondaryBorderColor: '#71717a',
    tertiaryColor: '#202024',
    tertiaryBorderColor: '#3f3f46',
    lineColor: '#a1a1aa',
    textColor: '#f4f4f5',
    edgeLabelBackground: '#1c1c20',
    noteBkgColor: '#3a3216',
    noteBorderColor: '#ca8a04',
    noteTextColor: '#fef9c3',
    actorBkg: '#2c2b4d',
    actorBorder: '#8b8ff5',
    signalColor: '#d4d4d8',
  },
} as const

export function mermaidConfig(theme: DiagramTheme) {
  const p = PALETTE[theme]
  return {
    startOnLoad: false,
    securityLevel: 'strict' as const,
    theme: 'base' as const,
    darkMode: theme === 'dark',
    fontFamily: FONT,
    themeVariables: {
      ...p,
      darkMode: theme === 'dark',
      fontFamily: FONT,
      fontSize: '15px',
      mainBkg: p.primaryColor,
      nodeBorder: p.primaryBorderColor,
      clusterBkg: p.tertiaryColor,
      clusterBorder: p.tertiaryBorderColor,
      titleColor: p.textColor,
      labelTextColor: p.textColor,
      signalTextColor: p.textColor,
      actorTextColor: p.textColor,
      actorLineColor: p.lineColor,
    },
    flowchart: { curve: 'basis' as const, padding: 12, useMaxWidth: true },
    sequence: { useMaxWidth: true, mirrorActors: false },
  }
}

/** Mermaid needs a document-unique id per render. */
let counter = 0
export function nextDiagramId(): string {
  return `lf-mermaid-${++counter}`
}

const BLOCKED_ELEMENTS =
  'script, iframe, object, embed, link, meta, base, form, input, button, textarea, select, audio, video, image, use[href^="http"]'

/** The only HTML allowed inside foreignObject labels (Mermaid's HTML labels). */
const LABEL_HTML = new Set(['div', 'span', 'p', 'br', 'b', 'i', 'strong', 'em', 'code', 'sub', 'sup', 'small', 'u', 's'])

export interface SanitizedSvg {
  svg: string
  /** Natural width from the viewBox, if any (used to keep wide diagrams readable). */
  width?: number
}

/**
 * Defence in depth on top of Mermaid's own strict-mode sanitising: parses the SVG and drops scripts, embedded
 * documents, event-handler attributes, non-fragment links and CSS url()s; inside foreignObject (HTML labels) only
 * plain text formatting elements survive. Returns null if the markup isn't a single <svg>. Browser-only (DOMParser).
 */
export function sanitizeSvg(svg: string): SanitizedSvg | null {
  // The HTML parser is lenient (Mermaid output isn't always well-formed XML) and still builds a real SVG subtree.
  const doc = new DOMParser().parseFromString(svg, 'text/html')
  const root = doc.body.firstElementChild
  if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.body.children.length !== 1) return null
  root.querySelectorAll(BLOCKED_ELEMENTS).forEach((el) => el.remove())
  root.querySelectorAll('foreignObject *').forEach((el) => {
    if (el.namespaceURI === 'http://www.w3.org/1999/xhtml' && !LABEL_HTML.has(el.localName)) el.remove()
  })
  for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase()
      const value = attr.value.trim().toLowerCase()
      if (name.startsWith('on')) el.removeAttribute(attr.name)
      else if ((name === 'href' || name === 'xlink:href' || name === 'src') && !value.startsWith('#'))
        el.removeAttribute(attr.name)
      else if (name === 'style' && /url\s*\(\s*['"]?\s*(?!#)|expression\s*\(|javascript:/i.test(value))
        el.removeAttribute(attr.name)
    }
  }
  const vb = root.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number)
  const width = vb && vb.length === 4 && Number.isFinite(vb[2]) && vb[2]! > 0 ? vb[2] : undefined
  return { svg: root.outerHTML, width }
}

const HORIZONTAL_HEADER = /^(\s*(?:%%[^\n]*\n\s*)*)(flowchart|graph)(\s+)(LR|RL)\b/

/**
 * On narrow screens, left-to-right flowcharts become top-to-bottom so they fit a phone without sideways scrolling.
 * Other diagram kinds (and vertical flowcharts) are returned unchanged.
 */
export function adaptForWidth(source: string, narrow: boolean): string {
  if (!narrow) return source
  return source.replace(HORIZONTAL_HEADER, (_, pre: string, kind: string, ws: string, dir: string) => `${pre}${kind}${ws}${dir === 'LR' ? 'TD' : 'BT'}`)
}
