/**
 * Mock tutor provider: deterministic canned replies that reference the lesson title, the current block and the
 * objectives. Default provider; the only one tests and CI ever use. No network, no randomness.
 */
import type { TutorContext, TutorPrompt, TutorProvider, TutorRequest, StreamOptions } from '../provider'

/** Phrases that mean "stop guiding me and give me the answer". */
export const INSIST_RE =
  /\b(just tell me|just give me|give me the answer|tell me the answer|what(?:'| i)?s the answer|show me the answer|i give up|no hints?|skip the hints?)\b/i

export function learnerInsists(message: string): boolean {
  return INSIST_RE.test(message)
}

const quote = (s: string) => `“${s}”`

function focus(ctx: TutorContext): string {
  if (ctx.block) return ctx.block.label
  return ctx.objectives[0] ?? ctx.lessonTitle
}

function explanationOf(ctx: TutorContext): string | undefined {
  const line = ctx.block?.detail.split('\n').find((l) => /^(Explanation|Why|Answer): /.test(l))
  return line?.replace(/^(Explanation|Why|Answer): /, '')
}

function objectivesList(ctx: TutorContext): string {
  return ctx.objectives.map((o) => `- ${o}`).join('\n')
}

function assistantTurns(req: TutorRequest): number {
  return req.history.filter((m) => m.role === 'assistant').length
}

function replyAsk(req: TutorRequest): string {
  const ctx = req.context
  const where = ctx.block ? `the part on ${quote(ctx.block.label)}` : `**${ctx.lessonTitle}**`
  const firstTime = assistantTurns(req) === 0
  if (firstTime && !learnerInsists(req.message)) {
    return [
      `Good question — let's work it out together. We're in ${where}, in the lesson **${ctx.lessonTitle}**.`,
      '',
      `Before I explain: **what do you think is the key idea here, in your own words?** Think about this objective:`,
      '',
      `> ${ctx.objectives[0] ?? ctx.lessonTitle}`,
      '',
      'Take a guess — a rough answer is fine. If you would rather skip ahead, say "just tell me".',
    ].join('\n')
  }
  const why = explanationOf(ctx)
  return [
    `Here's the full picture for **${ctx.lessonTitle}**.`,
    '',
    ctx.block ? `On ${quote(ctx.block.label)}: ${why ?? 'focus on what the block is asking and why each step follows.'}` : `This lesson is about:`,
    ...(ctx.block ? [] : ['', objectivesList(ctx)]),
    '',
    'In short, tie it back to the lesson goals:',
    '',
    objectivesList(ctx),
    '',
    'Does that match what you were thinking?',
  ].join('\n')
}

function replyExplainDifferently(req: TutorRequest): string {
  const ctx = req.context
  return [
    `Let's try a different angle on ${quote(focus(ctx))} from **${ctx.lessonTitle}**.`,
    '',
    'Picture it as an everyday situation: instead of the definition, imagine sorting your own shopping receipts.',
    `Each step in the lesson is one question you'd ask about those receipts — that's the idea behind: _${ctx.objectives[0] ?? ctx.lessonTitle}_.`,
    '',
    '**Quick check:** can you think of one example from your own life where this applies?',
  ].join('\n')
}

function replyExplainMistake(req: TutorRequest): string {
  const ctx = req.context
  const given = ctx.learnerAnswer ? ` You answered ${quote(ctx.learnerAnswer)}.` : ''
  const why = explanationOf(ctx)
  return [
    `No worries — mistakes are how this sticks.${given}`,
    '',
    `**First, a question for you:** what made that answer look right for ${quote(focus(ctx))}?`,
    '',
    'Here is the idea to re-check:',
    '',
    why ? `> ${why}` : `> Go back to the objective: ${ctx.objectives[0] ?? ctx.lessonTitle}`,
    '',
    `This is a common mix-up in **${ctx.lessonTitle}**. Try the question again with that in mind.`,
  ].join('\n')
}

function replyQuizMe(req: TutorRequest): string {
  const ctx = req.context
  const n = assistantTurns(req)
  const objective = ctx.objectives[n % ctx.objectives.length] ?? ctx.lessonTitle
  const question = `**Question ${n + 1}:** In your own words, how would you ${objective.charAt(0).toLowerCase()}${objective.slice(1).replace(/\.$/, '')}? Give one example.`
  if (n === 0) {
    const from = ctx.block ? ` We'll start near where you are (${quote(ctx.block.label)}).` : ''
    return [`Let's quiz you on **${ctx.lessonTitle}**. One question at a time.${from}`, '', question].join('\n')
  }
  return [
    'Thanks for your answer. Compare it with the lesson: did you use the key terms and give a concrete example? If so, nice work.',
    '',
    `Next one from **${ctx.lessonTitle}**:`,
    '',
    question,
  ].join('\n')
}

function replyEli5(req: TutorRequest): string {
  const ctx = req.context
  return [
    `Okay, super simple version of ${quote(focus(ctx))}:`,
    '',
    `Imagine you have a big box of toys. **${ctx.lessonTitle}** is about looking at the toys carefully before you play,`,
    'so you know which game they are good for.',
    '',
    'Did that make sense? Want me to add one more step?',
  ].join('\n')
}

/** The full deterministic reply for a request. Exported for tests. */
export function mockReply(req: TutorRequest): string {
  let body: string
  switch (req.mode) {
    case 'ask':
      body = replyAsk(req)
      break
    case 'explain-differently':
      body = replyExplainDifferently(req)
      break
    case 'explain-my-mistake':
      body = replyExplainMistake(req)
      break
    case 'quiz-me':
      body = replyQuizMe(req)
      break
    case 'eli5':
      body = replyEli5(req)
      break
  }
  if (!req.context.authored) {
    body += `\n\n_This lesson is still an outline, so I'm working from its objectives._`
  }
  return body
}

/** Splits text into word-sized chunks that concatenate back to the original. */
export function chunkText(text: string): string[] {
  return text.match(/\s*\S+/g) ?? []
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    const t = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => (clearTimeout(t), resolve()), { once: true })
  })

export interface MockOptions {
  /** Delay between chunks, so the UI can show streaming. 0 in tests. */
  chunkDelayMs?: number
}

export function createMockProvider(opts: MockOptions = {}): TutorProvider {
  const delay = opts.chunkDelayMs ?? 0
  return {
    name: 'mock',
    async *stream(request: TutorRequest, _prompt: TutorPrompt, options: StreamOptions) {
      for (const chunk of chunkText(mockReply(request))) {
        if (options.signal?.aborted) return
        if (delay > 0) await sleep(delay, options.signal)
        yield chunk
      }
    },
  }
}
