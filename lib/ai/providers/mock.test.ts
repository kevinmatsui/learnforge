import { describe, expect, it } from 'vitest'

import { buildTutorPrompt } from '../prompts/tutor.v1'
import { TUTOR_MODES } from '../provider'
import { collect, forbidNetwork, makeContext, makeRequest } from '../test-utils'
import { chunkText, createMockProvider, learnerInsists, mockReply } from './mock'

forbidNetwork()

describe('mock tutor', () => {
  it('is deterministic', () => {
    for (const mode of TUTOR_MODES) {
      const req = makeRequest({ mode })
      expect(mockReply(req)).toBe(mockReply(structuredClone(req)))
    }
  })

  it.each(TUTOR_MODES)('%s: references the lesson title and the current block', (mode) => {
    const reply = mockReply(makeRequest({ mode }))
    expect(reply).toContain('What kind of data is this?')
    expect(reply).toContain('A survey asks for each person’s phone area code.')
    expect(reply.length).toBeGreaterThan(80)
  })

  it.each(TUTOR_MODES)('%s: references an objective when no block is selected', (mode) => {
    const reply = mockReply(makeRequest({ mode, context: makeContext({ block: undefined }) }))
    expect(reply).toContain('What kind of data is this?')
    expect(reply).toMatch(/Tell categorical from numerical data|tell categorical from numerical data/)
  })

  it('ask: asks a guiding question first instead of the answer', () => {
    const reply = mockReply(makeRequest())
    expect(reply).toMatch(/\*\*what do you think is the key idea here, in your own words\?\*\*/)
    expect(reply).not.toContain('Area codes identify places')
  })

  it('ask: gives the full answer when the learner insists', () => {
    const reply = mockReply(makeRequest({ message: 'Just tell me the answer please' }))
    expect(reply).toContain('Area codes identify places')
    expect(reply).not.toContain('in your own words?**')
  })

  it('ask: gives the full answer after the learner has had a guiding turn', () => {
    const reply = mockReply(
      makeRequest({
        history: [
          { role: 'user', content: 'Why?' },
          { role: 'assistant', content: 'What do you think?' },
        ],
        message: 'Because it is a label?',
      }),
    )
    expect(reply).toContain('Area codes identify places')
  })

  it('explain-my-mistake: quotes the learner answer and asks why before explaining', () => {
    const reply = mockReply(makeRequest({ mode: 'explain-my-mistake', context: makeContext({ learnerAnswer: 'Numerical' }) }))
    expect(reply).toContain('“Numerical”')
    expect(reply.indexOf('what made that answer look right')).toBeLessThan(reply.indexOf('Area codes identify places'))
  })

  it('quiz-me: asks one question, then grades and moves to the next objective', () => {
    const first = mockReply(makeRequest({ mode: 'quiz-me', message: '' }))
    expect(first).toContain('**Question 1:**')
    expect(first).toContain('tell categorical from numerical data')
    const second = mockReply(
      makeRequest({
        mode: 'quiz-me',
        history: [
          { role: 'user', content: 'Quiz me' },
          { role: 'assistant', content: first },
        ],
        message: 'Categorical is labels.',
      }),
    )
    expect(second).toContain('**Question 2:**')
    expect(second).toContain('tell discrete from continuous numerical data')
  })

  it('eli5 and explain-differently use plain analogies and end with a check question', () => {
    expect(mockReply(makeRequest({ mode: 'eli5' }))).toMatch(/toys[\s\S]*\?$/)
    expect(mockReply(makeRequest({ mode: 'explain-differently' }))).toMatch(/different angle[\s\S]*\?$/)
  })

  it('notes outline-only lessons', () => {
    const reply = mockReply(makeRequest({ context: makeContext({ authored: false, block: undefined }) }))
    expect(reply).toContain('still an outline')
  })

  it('detects insisting phrases', () => {
    expect(learnerInsists("what's the answer?")).toBe(true)
    expect(learnerInsists('I give up')).toBe(true)
    expect(learnerInsists('Why is that?')).toBe(false)
  })

  it('streams word chunks that concatenate to the full reply', async () => {
    const req = makeRequest({ mode: 'quiz-me' })
    const chunks = chunkText(mockReply(req))
    expect(chunks.length).toBeGreaterThan(10)
    const streamed = await collect(createMockProvider().stream(req, buildTutorPrompt(req), { maxTokens: 600 }))
    expect(streamed).toBe(mockReply(req).trimEnd())
  })

  it('stops when aborted', async () => {
    const req = makeRequest()
    const ac = new AbortController()
    let n = 0
    for await (const _ of createMockProvider().stream(req, buildTutorPrompt(req), { maxTokens: 600, signal: ac.signal })) {
      void _
      if (++n === 3) ac.abort()
    }
    expect(n).toBe(3)
  })
})
