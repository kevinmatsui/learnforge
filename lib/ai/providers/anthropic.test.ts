/**
 * The anthropic provider is exercised ONLY with an injected fake `fetch`. No live model is ever called; the global
 * fetch is stubbed to throw (forbidNetwork) so an accidental real call fails the test.
 */
import { describe, expect, it, vi } from 'vitest'

import { buildTutorPrompt } from '../prompts/tutor.v1'
import { collect, forbidNetwork, makeRequest } from '../test-utils'
import { ANTHROPIC_URL, createAnthropicProvider, ProviderError, sseData } from './anthropic'

forbidNetwork()

const KEY = 'sk-ant-test-not-a-real-key'

function sseBody(parts: string[]): ReadableStream<Uint8Array> {
  const enc = new TextEncoder()
  return new ReadableStream({
    start(c) {
      for (const p of parts) c.enqueue(enc.encode(p))
      c.close()
    },
  })
}

const ev = (type: string, data: object) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`

function fakeFetch(res: Response) {
  return vi.fn<typeof fetch>(async () => res)
}

describe('sseData', () => {
  it('reassembles events split across chunks and CRLF line endings', async () => {
    const full = ev('a', { n: 1 }) + ev('b', { n: 2 }).replace(/\n/g, '\r\n')
    const parts = [full.slice(0, 7), full.slice(7, 30), full.slice(30)]
    const out: string[] = []
    for await (const d of sseData(sseBody(parts))) out.push(d)
    expect(out.map((d) => JSON.parse(d).n)).toEqual([1, 2])
  })
})

describe('anthropic provider (fake fetch only)', () => {
  it('sends the prompt with the max-tokens cap and streams text deltas', async () => {
    const body = sseBody([
      ev('message_start', { message: {} }),
      ev('content_block_start', { index: 0 }),
      ev('content_block_delta', { delta: { type: 'text_delta', text: 'What do ' } }),
      ev('ping', {}),
      ev('content_block_delta', { delta: { type: 'text_delta', text: 'you think?' } }),
      ev('message_stop', {}),
      ev('content_block_delta', { delta: { type: 'text_delta', text: ' IGNORED' } }),
    ])
    const f = fakeFetch(new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } }))
    const p = createAnthropicProvider({ apiKey: KEY, model: 'test-model', fetch: f })
    const req = makeRequest()
    const prompt = buildTutorPrompt(req)

    expect(await collect(p.stream(req, prompt, { maxTokens: 321 }))).toBe('What do you think?')
    expect(f).toHaveBeenCalledTimes(1)
    const [url, init] = f.mock.calls[0]!
    expect(url).toBe(ANTHROPIC_URL)
    const headers = init!.headers as Record<string, string>
    expect(headers['x-api-key']).toBe(KEY)
    expect(headers['anthropic-version']).toBeTruthy()
    const sent = JSON.parse(String(init!.body))
    expect(sent).toMatchObject({ model: 'test-model', max_tokens: 321, stream: true, system: prompt.system })
    expect(sent.messages).toEqual(prompt.messages)
  })

  it('throws a ProviderError without the upstream body on HTTP errors', async () => {
    const f = fakeFetch(new Response('{"error":{"message":"invalid x-api-key sk-ant-..."}}', { status: 401 }))
    const p = createAnthropicProvider({ apiKey: KEY, fetch: f })
    const req = makeRequest()
    const err = await collect(p.stream(req, buildTutorPrompt(req), { maxTokens: 100 })).catch((e) => e)
    expect(err).toBeInstanceOf(ProviderError)
    expect(err.status).toBe(401)
    expect(err.message).not.toContain('x-api-key')
    expect(err.message).not.toContain(KEY)
  })

  it('throws on an error event mid-stream', async () => {
    const body = sseBody([
      ev('content_block_delta', { delta: { type: 'text_delta', text: 'Hi' } }),
      ev('error', { error: { type: 'overloaded_error', message: 'Overloaded' } }),
    ])
    const p = createAnthropicProvider({ apiKey: KEY, fetch: fakeFetch(new Response(body)) })
    const req = makeRequest()
    const seen: string[] = []
    const err = await (async () => {
      for await (const c of p.stream(req, buildTutorPrompt(req), { maxTokens: 100 })) seen.push(c)
    })().catch((e) => e)
    expect(seen).toEqual(['Hi'])
    expect(err).toBeInstanceOf(ProviderError)
  })
})
