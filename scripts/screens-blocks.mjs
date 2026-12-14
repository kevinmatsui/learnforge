#!/usr/bin/env node
// Screenshots of every lesson block (A09) from /design/blocks: each block's resting state plus an "after" state
// (answered / flipped / run / revealed), light + dark, 375px + 1280px.
// Usage: pnpm build && pnpm start --port 3100 &   then   node scripts/screens-blocks.mjs [outDir]
// Output: docs/screens/A09/<type>[-after]-<theme>-<width>.png. BASE_URL overrides http://127.0.0.1:3100.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const base = process.env.BASE_URL ?? 'http://127.0.0.1:3100'
const outDir = process.argv[2] ?? join(new URL('..', import.meta.url).pathname, 'docs/screens/A09')
mkdirSync(outDir, { recursive: true })

const TYPES = ['text', 'callout', 'example', 'mcq', 'multi', 'fill', 'order', 'match', 'flashcards', 'slider', 'diagram', 'code', 'recap']

/** Puts a block into an interesting "after" state. `s` is the section locator. */
const AFTER = {
  example: async (s) => {
    for (let i = 0; i < 6; i++) {
      const b = s.getByRole('button', { name: /step|Reveal answer/ })
      if (!(await b.count())) break
      await b.first().click()
    }
  },
  mcq: async (s) => {
    // B is wrong in the sample, so this shows the retry state with the hint.
    await s.locator('label').nth(1).click()
    await s.getByRole('button', { name: 'Check' }).click()
    if (await s.getByRole('button', { name: 'Show hint' }).count()) await s.getByRole('button', { name: 'Show hint' }).click()
  },
  multi: async (s) => {
    await s.locator('label').nth(0).click()
    await s.locator('label').nth(1).click()
    await s.getByRole('button', { name: 'Check' }).click()
    await s.getByRole('button', { name: 'Show answer' }).click()
  },
  fill: async (s) => {
    const inputs = s.getByRole('textbox')
    for (let i = 0; i < (await inputs.count()); i++) await inputs.nth(i).fill('mean')
    await s.getByRole('button', { name: 'Check' }).click()
  },
  order: async (s) => {
    await s.getByRole('button', { name: 'Check' }).click()
  },
  match: async (s) => {
    const chips = s.getByRole('list', { name: 'Answers to place' }).getByRole('button')
    const slots = s.getByRole('button', { name: /empty slot/ })
    await chips.first().click()
    await slots.first().click()
    await chips.first().click()
  },
  flashcards: async (s) => {
    await s.getByRole('button', { name: 'Flip card' }).click()
    await s.page().waitForTimeout(700)
  },
  slider: async (s) => {
    const r = s.getByRole('slider')
    await r.focus()
    for (let i = 0; i < 8; i++) await r.press('ArrowRight')
  },
  code: async (s) => {
    await s.getByRole('button', { name: /Run code/ }).click()
    await s.getByText(/Output matches|Not the expected|error|too long/).first().waitFor({ timeout: 8000 })
  },
}

const browser = await chromium.launch()
try {
  for (const colorScheme of ['light', 'dark']) {
    for (const width of [375, 1280]) {
      const context = await browser.newContext({
        colorScheme,
        reducedMotion: 'reduce',
        viewport: { width, height: 900 },
        deviceScaleFactor: width < 640 ? 2 : 1,
        // Phones: coarse pointer, so blocks show their tap instructions.
        isMobile: width < 640,
        hasTouch: width < 640,
      })
      const page = await context.newPage()
      await page.goto(`${base}/design/blocks`, { waitUntil: 'networkidle' })
      await page.locator('#block-diagram [data-testid="diagram-svg"]').waitFor({ timeout: 15000 })
      for (const type of TYPES) {
        const s = page.locator(`#block-${type}`)
        await s.scrollIntoViewIfNeeded()
        await s.screenshot({ path: join(outDir, `${type}-${colorScheme}-${width}.png`) })
        if (AFTER[type]) {
          await AFTER[type](s)
          await page.waitForTimeout(150)
          await s.screenshot({ path: join(outDir, `${type}-after-${colorScheme}-${width}.png`) })
        }
      }
      for (const name of ['Diagram that fails to render']) {
        const s = page.getByRole('region', { name })
        await s.getByRole('alert').waitFor({ timeout: 15000 })
        await s.screenshot({ path: join(outDir, `diagram-error-${colorScheme}-${width}.png`) })
      }
      await context.close()
      console.log(`${colorScheme} ${width} done`)
    }
  }
} finally {
  await browser.close()
}
