import { describe, expect, it } from 'vitest'

import { activeNavHref, formatBadgeCount, isFocusRoute, NAV_ITEMS, PROFILE_LINKS } from './index'

describe('NAV_ITEMS', () => {
  it('has the primary destinations in order', () => {
    expect(NAV_ITEMS.map((i) => i.label)).toEqual(['Home', 'Explore', 'Tracks', 'Review', 'Library'])
    expect(NAV_ITEMS.map((i) => i.href)).toEqual(['/', '/explore', '/tracks', '/review', '/library'])
  })

  it('only Review carries the due badge', () => {
    expect(NAV_ITEMS.filter((i) => i.badge === 'due').map((i) => i.label)).toEqual(['Review'])
  })

  it('profile menu links to profile and settings', () => {
    expect(PROFILE_LINKS.map((l) => l.href)).toEqual(['/me', '/settings'])
  })
})

describe('activeNavHref', () => {
  it.each([
    ['/', '/'],
    ['/explore', '/explore'],
    ['/explore/math-data', '/explore'],
    ['/learn/intro-statistics', '/explore'],
    ['/learn/intro-statistics/glossary', '/explore'],
    ['/search', '/explore'],
    ['/tracks', '/tracks'],
    ['/tracks/data-analyst', '/tracks'],
    ['/review', '/review'],
    ['/library', '/library'],
    ['/me', null],
    ['/settings', null],
    ['/design', null],
    ['/explorer', null],
    ['/reviews', null],
  ])('%s -> %s', (path, expected) => {
    expect(activeNavHref(path)).toBe(expected)
  })

  it('ignores query strings, hashes and trailing slashes', () => {
    expect(activeNavHref('/tracks/?x=1')).toBe('/tracks')
    expect(activeNavHref('/review#top')).toBe('/review')
    expect(activeNavHref('')).toBe('/')
    expect(activeNavHref(null)).toBe(null)
  })
})

describe('isFocusRoute', () => {
  it.each([
    ['/learn/intro-statistics/m1-l1', true],
    ['/learn/intro-statistics/placement', true],
    ['/learn/intro-statistics/m1-l1/', true],
    ['/learn/intro-statistics', false],
    ['/learn/intro-statistics/glossary', false],
    ['/learn/intro-statistics/practice', false],
    ['/', false],
    ['/review', false],
    ['/explore/math-data', false],
  ])('%s -> %s', (path, expected) => {
    expect(isFocusRoute(path)).toBe(expected)
  })
})

describe('formatBadgeCount', () => {
  it.each([
    [0, null],
    [-3, null],
    [Number.NaN, null],
    [1, '1'],
    [42, '42'],
    [99, '99'],
    [100, '99+'],
    [2.6, '2'],
  ])('%s -> %s', (n, expected) => {
    expect(formatBadgeCount(n)).toBe(expected)
  })
})
