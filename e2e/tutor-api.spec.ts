import { expect, test } from '@playwright/test'

// The web server runs with AI_PROVIDER=mock (playwright.config.ts): no live model is ever called.
test('POST /api/tutor streams a mock reply about the lesson', async ({ request }) => {
  const res = await request.post('/api/tutor', {
    data: { topic: 'intro-statistics', lessonId: 'm1-l1', blockIndex: 2, message: 'Why is an area code categorical?' },
  })
  expect(res.status()).toBe(200)
  expect(res.headers()['content-type']).toMatch(/^text\/plain/)
  expect(res.headers()['x-tutor-provider']).toBe('mock')
  const text = await res.text()
  expect(text).toContain('What kind of data is this?')
  expect(text).toMatch(/in your own words\?/)
})

test('POST /api/tutor rejects messages over 2,000 characters', async ({ request }) => {
  const res = await request.post('/api/tutor', {
    data: { topic: 'intro-statistics', lessonId: 'm1-l1', message: 'a'.repeat(2_001) },
  })
  expect(res.status()).toBe(400)
  expect((await res.json()).issues[0].path).toBe('message')
})

test('GET /api/tutor is not allowed', async ({ request }) => {
  const res = await request.get('/api/tutor')
  expect(res.status()).toBe(405)
})
