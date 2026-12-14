import { describe, expect, it } from 'vitest'

import { getProvider, isTestRuntime, selectProviderName, TUTOR_MODES } from './provider'
import { forbidNetwork } from './test-utils'

forbidNetwork()

const KEY = 'sk-ant-test-not-a-real-key'

describe('selectProviderName', () => {
  it('defaults to mock', () => {
    expect(selectProviderName({})).toBe('mock')
    expect(selectProviderName({ AI_PROVIDER: 'mock', ANTHROPIC_API_KEY: KEY })).toBe('mock')
    expect(selectProviderName({ AI_PROVIDER: 'something-else', ANTHROPIC_API_KEY: KEY })).toBe('mock')
  })

  it('needs BOTH AI_PROVIDER=anthropic and a non-empty key', () => {
    expect(selectProviderName({ AI_PROVIDER: 'anthropic' })).toBe('mock')
    expect(selectProviderName({ AI_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: '' })).toBe('mock')
    expect(selectProviderName({ AI_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: '   ' })).toBe('mock')
    expect(selectProviderName({ ANTHROPIC_API_KEY: KEY })).toBe('mock')
    expect(selectProviderName({ AI_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: KEY })).toBe('anthropic')
    expect(selectProviderName({ AI_PROVIDER: ' Anthropic ', ANTHROPIC_API_KEY: KEY })).toBe('anthropic')
  })

  it('never selects the live provider under a test runner', () => {
    const live = { AI_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: KEY }
    expect(selectProviderName({ ...live, NODE_ENV: 'test' })).toBe('mock')
    expect(selectProviderName({ ...live, VITEST: 'true' })).toBe('mock')
    expect(selectProviderName({ ...live, PLAYWRIGHT_TEST: '1' })).toBe('mock')
    expect(isTestRuntime(process.env)).toBe(true)
  })
})

describe('getProvider', () => {
  it('returns the mock provider for the current (test) environment, even with a key set', () => {
    expect(getProvider().name).toBe('mock')
    expect(getProvider({ ...process.env, AI_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: KEY }).name).toBe('mock')
  })

  it('constructs (but does not call) the anthropic provider outside tests', () => {
    // Construction makes no request; fetch is stubbed to throw if anything tried.
    expect(getProvider({ AI_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: KEY }).name).toBe('anthropic')
  })

  it('exposes all five modes', () => {
    expect(TUTOR_MODES).toEqual(['ask', 'explain-differently', 'explain-my-mistake', 'quiz-me', 'eli5'])
  })
})
