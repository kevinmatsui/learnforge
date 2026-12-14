import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

import { compileExpr, evaluate, ExprError, formatNumber, formatWithUnit, parseExpr, tokenize } from './index'

const run = (src: string, v = 0, name = 'x') => evaluate(parseExpr(src, name), v)

describe('parseExpr / evaluate', () => {
  it('handles precedence and associativity', () => {
    expect(run('1 + 2 * 3')).toBe(7)
    expect(run('(1 + 2) * 3')).toBe(9)
    expect(run('10 - 4 - 3')).toBe(3)
    expect(run('100 / 10 / 2')).toBe(5)
    expect(run('2 ^ 3 ^ 2')).toBe(512) // right-assoc
    expect(run('-2 ^ 2')).toBe(-4) // unary minus binds looser than ^
    expect(run('2 ^ -1')).toBe(0.5)
    expect(run('--3')).toBe(3)
    expect(run('+3')).toBe(3)
    expect(run('2*3^2')).toBe(18)
  })

  it('binds the variable', () => {
    expect(run('9 * C / 5 + 32', 100, 'C')).toBe(212)
    expect(run('-3 * x', 2)).toBe(-6)
    expect(run('30 * m - (50 + 20 * m)', 5, 'm')).toBe(0)
  })

  it('supports the whitelisted functions', () => {
    expect(run('sqrt(16)')).toBe(4)
    expect(run('abs(-2.5)')).toBe(2.5)
    expect(run('round(2.5)')).toBe(3)
    expect(run('min(3, 1, 2)')).toBe(1)
    expect(run('max(0, min(100 * t / 37, 100 - 8 * (t - 37)))', 37, 't')).toBe(100)
  })

  it('parses numbers with decimals and exponents', () => {
    expect(run('.5 + 1.25')).toBe(1.75)
    expect(run('1e3')).toBe(1000)
    expect(run('2.5E-1')).toBe(0.25)
  })

  it('rejects anything outside the grammar', () => {
    const bad = [
      'alert(1)',
      'x; alert(1)',
      'constructor',
      'Math.pow(2, 3)',
      'x.constructor',
      'y + 1',
      '"a"',
      '`x`',
      'x = 1',
      '[1]',
      '1 +',
      '(1',
      '1)',
      'sqrt 4',
      'sqrt(1, 2)',
      'abs()',
      '',
      '1 2',
      '1..2',
      '.',
      'x ** 2',
      '__proto__',
    ]
    for (const src of bad) expect(() => parseExpr(src, 'x'), src).toThrow(ExprError)
  })

  it('caps input size and nesting depth', () => {
    expect(() => parseExpr('1+'.repeat(300) + '1', 'x')).toThrow(/longer than/)
    expect(() => parseExpr('('.repeat(100) + '1' + ')'.repeat(100), 'x')).toThrow(/nested too deeply/)
    expect(() => parseExpr('-'.repeat(100) + '1', 'x')).toThrow(/nested too deeply/)
  })

  it('reports the position of a bad token', () => {
    try {
      parseExpr('1 + $', 'x')
      expect.unreachable()
    } catch (e) {
      expect((e as ExprError).position).toBe(4)
    }
  })

  it('tokenizes into a closed set of token kinds', () => {
    expect(tokenize('min(x,2)').map((t) => t.t)).toEqual(['id', 'op', 'id', 'op', 'num', 'op', 'end'])
  })

  it('never reaches for eval or Function', () => {
    const evalSpy = vi.spyOn(globalThis, 'eval')
    const fnSpy = vi.spyOn(globalThis, 'Function')
    run('max(1, 2) * sqrt(9) ^ 2', 1)
    expect(evalSpy).not.toHaveBeenCalled()
    expect(fnSpy).not.toHaveBeenCalled()
  })

  it('compileExpr returns an error object instead of throwing', () => {
    const ok = compileExpr('x * 2', 'x')
    expect(ok.ok && ok.at(4)).toBe(8)
    const bad = compileExpr('window', 'x')
    expect(bad).toEqual({ ok: false, error: 'Unknown name "window"' })
  })

  it('parses and evaluates every slider expression in content/', () => {
    const root = join(process.cwd(), 'content/topics')
    let count = 0
    for (const topic of readdirSync(root)) {
      const dir = join(root, topic, 'lessons')
      for (const file of readdirSync(dir)) {
        const lesson = JSON.parse(readFileSync(join(dir, file), 'utf8'))
        for (const b of lesson.blocks) {
          if (b.type !== 'slider') continue
          const c = compileExpr(b.expr, b.var.name)
          expect(c.ok, `${topic}/${file}: ${b.expr}`).toBe(true)
          if (c.ok) expect(Number.isNaN(c.at(b.var.initial)), `${topic}/${file}`).toBe(false)
          count++
        }
      }
    }
    expect(count).toBeGreaterThan(0)
  })
})

describe('formatNumber / formatWithUnit', () => {
  it('formats readable numbers', () => {
    expect(formatNumber(1234.567)).toBe('1,234.57')
    expect(formatNumber(68)).toBe('68')
    expect(formatNumber(-6)).toBe('−6')
    expect(formatNumber(0)).toBe('0')
    expect(formatNumber(1 / 12)).toBe('0.0833')
    expect(formatNumber(2 ** 128 / 1e12 / 31536000)).toBe('1.08 × 10¹⁹')
    expect(formatNumber(1e-6)).toBe('1 × 10⁻⁶')
    expect(formatNumber(NaN)).toBe('—')
    expect(formatNumber(Infinity)).toBe('∞')
  })

  it('places units', () => {
    expect(formatWithUnit(12.5, '$')).toBe('$12.5')
    expect(formatWithUnit(-20, '$')).toBe('−$20')
    expect(formatWithUnit(68, '°F')).toBe('68°F')
    expect(formatWithUnit(40, '%')).toBe('40%')
    expect(formatWithUnit(8, 'cells')).toBe('8 cells')
    expect(formatWithUnit(8, '')).toBe('8')
    expect(formatWithUnit(8)).toBe('8')
  })
})
