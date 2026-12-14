/**
 * Whitelisted arithmetic for `slider` blocks (SPEC section 11.3). A hand-written tokenizer + recursive-descent parser
 * builds a tiny AST, which is then evaluated by walking it. Content is NEVER handed to eval / new Function / the JS
 * engine: the only things an expression can do are the operations listed below.
 *
 * Grammar (lowest to highest precedence):
 *   expr    := term (('+' | '-') term)*
 *   term    := unary (('*' | '/') unary)*
 *   unary   := ('-' | '+') unary | power
 *   power   := primary ('^' unary)?          // right-associative; -2^2 = -(2^2), 2^-1 = 0.5
 *   primary := NUMBER | IDENT | FUNC '(' expr (',' expr)* ')' | '(' expr ')'
 * Functions: sqrt(x), abs(x), round(x), min(a, b, ...), max(a, b, ...). Exactly one variable (the slider's).
 */

export const EXPR_FUNCTIONS = ['sqrt', 'abs', 'round', 'min', 'max'] as const
export type ExprFunction = (typeof EXPR_FUNCTIONS)[number]

export type ExprNode =
  | { kind: 'num'; value: number }
  | { kind: 'var'; name: string }
  | { kind: 'neg'; arg: ExprNode }
  | { kind: 'bin'; op: '+' | '-' | '*' | '/' | '^'; left: ExprNode; right: ExprNode }
  | { kind: 'call'; fn: ExprFunction; args: ExprNode[] }

export class ExprError extends Error {
  constructor(
    message: string,
    readonly position?: number,
  ) {
    super(message)
    this.name = 'ExprError'
  }
}

type Token =
  | { t: 'num'; v: number; pos: number }
  | { t: 'id'; v: string; pos: number }
  | { t: 'op'; v: '+' | '-' | '*' | '/' | '^' | '(' | ')' | ','; pos: number }
  | { t: 'end'; pos: number }

/** Hard limits so hostile content can't make the parser do unbounded work. */
const MAX_LENGTH = 500
const MAX_DEPTH = 64

export function tokenize(src: string): Token[] {
  if (src.length > MAX_LENGTH) throw new ExprError(`Expression is longer than ${MAX_LENGTH} characters`)
  const out: Token[] = []
  let i = 0
  while (i < src.length) {
    const c = src[i]!
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r') {
      i++
      continue
    }
    if ((c >= '0' && c <= '9') || c === '.') {
      const start = i
      while (i < src.length && /[0-9]/.test(src[i]!)) i++
      if (src[i] === '.') {
        i++
        while (i < src.length && /[0-9]/.test(src[i]!)) i++
      }
      if (src[i] === 'e' || src[i] === 'E') {
        // Optional exponent, only if digits follow (so "2e" is an error, not a variable named e).
        const m = /^[eE][+-]?[0-9]+/.exec(src.slice(i))
        if (m) i += m[0].length
      }
      const text = src.slice(start, i)
      const v = Number(text)
      if (text === '.' || !Number.isFinite(v)) throw new ExprError(`Invalid number "${text}"`, start)
      out.push({ t: 'num', v, pos: start })
      continue
    }
    if (/[a-z_]/i.test(c)) {
      const start = i
      while (i < src.length && /[a-z0-9_]/i.test(src[i]!)) i++
      out.push({ t: 'id', v: src.slice(start, i), pos: start })
      continue
    }
    if ('+-*/^(),'.includes(c)) {
      out.push({ t: 'op', v: c as '+', pos: i })
      i++
      continue
    }
    throw new ExprError(`Unexpected character "${c}"`, i)
  }
  out.push({ t: 'end', pos: src.length })
  return out
}

const isFunction = (id: string): id is ExprFunction => (EXPR_FUNCTIONS as readonly string[]).includes(id)

/** Parses `src`, allowing only `varName` as a free variable. Throws ExprError on anything outside the grammar. */
export function parseExpr(src: string, varName: string): ExprNode {
  const tokens = tokenize(src)
  let p = 0
  let depth = 0
  const peek = () => tokens[p]!
  const isOp = (v: string) => {
    const tk = peek()
    return tk.t === 'op' && tk.v === v
  }
  const expect = (v: string) => {
    if (!isOp(v)) throw new ExprError(`Expected "${v}"`, peek().pos)
    p++
  }
  const enter = () => {
    if (++depth > MAX_DEPTH) throw new ExprError('Expression is nested too deeply', peek().pos)
  }

  function expr(): ExprNode {
    enter()
    let left = term()
    while (isOp('+') || isOp('-')) {
      const op = (tokens[p++] as { v: '+' | '-' }).v
      left = { kind: 'bin', op, left, right: term() }
    }
    depth--
    return left
  }

  function term(): ExprNode {
    let left = unary()
    while (isOp('*') || isOp('/')) {
      const op = (tokens[p++] as { v: '*' | '/' }).v
      left = { kind: 'bin', op, left, right: unary() }
    }
    return left
  }

  function unary(): ExprNode {
    if (isOp('-')) {
      p++
      enter()
      const arg = unary()
      depth--
      return { kind: 'neg', arg }
    }
    if (isOp('+')) {
      p++
      enter()
      const arg = unary()
      depth--
      return arg
    }
    return power()
  }

  function power(): ExprNode {
    const base = primary()
    if (isOp('^')) {
      p++
      enter()
      const exponent = unary()
      depth--
      return { kind: 'bin', op: '^', left: base, right: exponent }
    }
    return base
  }

  function primary(): ExprNode {
    const tk = peek()
    if (tk.t === 'num') {
      p++
      return { kind: 'num', value: tk.v }
    }
    if (tk.t === 'id') {
      p++
      if (isFunction(tk.v)) {
        expect('(')
        const args = [expr()]
        while (isOp(',')) {
          p++
          args.push(expr())
        }
        expect(')')
        const unaryFn = tk.v === 'sqrt' || tk.v === 'abs' || tk.v === 'round'
        if (unaryFn && args.length !== 1) throw new ExprError(`${tk.v}() takes exactly one argument`, tk.pos)
        return { kind: 'call', fn: tk.v, args }
      }
      if (tk.v === varName) return { kind: 'var', name: tk.v }
      throw new ExprError(`Unknown name "${tk.v}"`, tk.pos)
    }
    if (isOp('(')) {
      p++
      const inner = expr()
      expect(')')
      return inner
    }
    throw new ExprError(tk.t === 'end' ? 'Unexpected end of expression' : 'Unexpected token', tk.pos)
  }

  const ast = expr()
  if (peek().t !== 'end') throw new ExprError('Unexpected token', peek().pos)
  return ast
}

function applyBin(op: '+' | '-' | '*' | '/' | '^', a: number, b: number): number {
  switch (op) {
    case '+':
      return a + b
    case '-':
      return a - b
    case '*':
      return a * b
    case '/':
      return a / b
    case '^':
      return Math.pow(a, b)
  }
}

function applyFn(fn: ExprFunction, args: number[]): number {
  switch (fn) {
    case 'sqrt':
      return Math.sqrt(args[0]!)
    case 'abs':
      return Math.abs(args[0]!)
    case 'round':
      return Math.round(args[0]!)
    case 'min':
      return Math.min(...args)
    case 'max':
      return Math.max(...args)
  }
}

/** Evaluates a parsed expression with the variable bound to `value`. May return NaN or ±Infinity (e.g. 1/0). */
export function evaluate(node: ExprNode, value: number): number {
  switch (node.kind) {
    case 'num':
      return node.value
    case 'var':
      return value
    case 'neg':
      return -evaluate(node.arg, value)
    case 'bin':
      return applyBin(node.op, evaluate(node.left, value), evaluate(node.right, value))
    case 'call':
      return applyFn(
        node.fn,
        node.args.map((n) => evaluate(n, value)),
      )
  }
}

export type CompiledExpr = { ok: true; ast: ExprNode; at: (value: number) => number } | { ok: false; error: string }

/** Parse once, evaluate many times (the slider calls `at` on every input event and for the sparkline). */
export function compileExpr(src: string, varName: string): CompiledExpr {
  try {
    const ast = parseExpr(src, varName)
    return { ok: true, ast, at: (v) => evaluate(ast, v) }
  } catch (e) {
    return { ok: false, error: e instanceof ExprError ? e.message : 'Invalid expression' }
  }
}

const SUPERSCRIPT: Record<string, string> = {
  '-': '⁻',
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
}

/**
 * Human-friendly number: thousands separators, at most 2 decimals (3 significant digits below 1), and
 * "1.08 × 10¹⁹" style for very large or tiny magnitudes. Uses a fixed locale so server and client render the same.
 */
export function formatNumber(n: number): string {
  if (Number.isNaN(n)) return '—'
  if (!Number.isFinite(n)) return n > 0 ? '∞' : '−∞'
  const abs = Math.abs(n)
  const sign = n < 0 ? '−' : ''
  if (abs !== 0 && (abs >= 1e12 || abs < 1e-4)) {
    const [mant, exp] = abs.toExponential(2).split('e') as [string, string]
    const m = mant.replace(/\.?0+$/, '')
    const e = String(Number(exp))
      .split('')
      .map((ch) => SUPERSCRIPT[ch] ?? ch)
      .join('')
    return `${sign}${m} × 10${e}`
  }
  const opts: Intl.NumberFormatOptions =
    abs > 0 && abs < 1 ? { maximumSignificantDigits: 3 } : { maximumFractionDigits: 2 }
  return sign + new Intl.NumberFormat('en-US', opts).format(abs)
}

/** Currency-like units read before the number ($12), everything else after (12 %, 12 °F, 12 cells). */
const PREFIX_UNITS = new Set(['$', '€', '£', '¥'])
const TIGHT_UNITS = new Set(['%', '°', '°C', '°F'])

export function formatWithUnit(n: number, unit?: string): string {
  const num = formatNumber(n)
  const u = unit?.trim()
  if (!u || !Number.isFinite(n)) return num
  if (PREFIX_UNITS.has(u)) return num.startsWith('−') ? `−${u}${num.slice(1)}` : `${u}${num}`
  if (TIGHT_UNITS.has(u)) return `${num}${u}`
  return `${num} ${u}`
}
