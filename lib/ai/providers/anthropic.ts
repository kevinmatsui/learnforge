/**
 * Anthropic provider (Messages API, streaming SSE) over plain `fetch` — no SDK dependency.
 *
 * Only constructed by `getProvider()` when AI_PROVIDER=anthropic AND ANTHROPIC_API_KEY is set, and never under a test
 * runner. Tests exercise the SSE parsing with an injected fake `fetch`; nothing here is ever called live in tests/CI.
 * The key stays on the server: it is only placed in the outgoing request header and never logged or returned.
 */
import type { StreamOptions, TutorPrompt, TutorProvider, TutorRequest } from '../provider'

export const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages'
export const ANTHROPIC_VERSION = '2023-06-01'
/** Override with ANTHROPIC_MODEL. */
export const DEFAULT_ANTHROPIC_MODEL = 'claude-sonnet-4-5'

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message)
    this.name = 'ProviderError'
  }
}

export interface AnthropicOptions {
  apiKey: string
  model?: string
  fetch?: typeof fetch
}

/** Parses an SSE byte stream into `data:` payloads. */
export async function* sseData(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buf += decoder.decode(value, { stream: true })
      let sep: number
      while ((sep = buf.search(/\r?\n\r?\n/)) !== -1) {
        const event = buf.slice(0, sep)
        buf = buf.slice(sep).replace(/^\r?\n\r?\n/, '')
        const data = event
          .split(/\r?\n/)
          .filter((l) => l.startsWith('data:'))
          .map((l) => l.slice(5).trimStart())
          .join('\n')
        if (data) yield data
      }
    }
  } finally {
    reader.releaseLock()
  }
}

export function createAnthropicProvider(opts: AnthropicOptions): TutorProvider {
  const doFetch = opts.fetch ?? fetch
  const model = opts.model ?? DEFAULT_ANTHROPIC_MODEL
  return {
    name: 'anthropic',
    async *stream(_request: TutorRequest, prompt: TutorPrompt, options: StreamOptions) {
      const res = await doFetch(ANTHROPIC_URL, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': opts.apiKey,
          'anthropic-version': ANTHROPIC_VERSION,
        },
        body: JSON.stringify({
          model,
          max_tokens: options.maxTokens,
          system: prompt.system,
          messages: prompt.messages,
          stream: true,
        }),
        signal: options.signal,
      })
      if (!res.ok || !res.body) {
        // Never include the upstream body: it is not useful to learners and must not leak details.
        throw new ProviderError(`Upstream model error (${res.status})`, res.status)
      }
      for await (const data of sseData(res.body)) {
        let event: { type?: string; delta?: { type?: string; text?: string }; error?: { type?: string } }
        try {
          event = JSON.parse(data)
        } catch {
          continue
        }
        if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta' && event.delta.text) {
          yield event.delta.text
        } else if (event.type === 'error') {
          throw new ProviderError(`Upstream model error (${event.error?.type ?? 'unknown'})`)
        } else if (event.type === 'message_stop') {
          return
        }
      }
    },
  }
}
