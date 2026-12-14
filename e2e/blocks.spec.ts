import { expect, test, type Page } from '@playwright/test'

const TYPES = ['text', 'callout', 'example', 'mcq', 'multi', 'fill', 'order', 'match', 'flashcards', 'slider', 'diagram', 'code', 'recap']

const section = (page: Page, type: string) => page.locator(`#block-${type}`)
const result = (page: Page, type: string) => section(page, type).getByTestId('block-result')

test.describe('/design/blocks', () => {
  test('renders all 13 block types from course content', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto('/design/blocks')
    await expect(page.getByRole('heading', { level: 1, name: 'Lesson blocks' })).toBeVisible()
    for (const type of TYPES) {
      await expect(section(page, type).locator(`[data-slot="block-shell"][data-block-type="${type}"]`)).toBeVisible()
    }
    await expect(section(page, 'diagram').getByTestId('diagram-svg').locator('svg')).toBeVisible()
    expect(errors).toEqual([])
  })

  test('mcq: answer, feedback and onResult', async ({ page }) => {
    await page.goto('/design/blocks')
    const s = section(page, 'mcq')
    const options = s.getByRole('radio')
    // Try options until one is right; every attempt gives immediate feedback.
    await options.first().check({ force: true })
    await s.getByRole('button', { name: 'Check' }).click()
    const status = s.getByRole('status')
    await expect(status).toContainText(/Correct!|Not quite|Not this time/)
    if ((await status.textContent())?.includes('Not quite')) {
      // Second (last) attempt resolves either way.
      await s.getByRole('button', { name: 'Try again' }).click()
      await s.locator('input[type="radio"]:not([disabled])').first().check({ force: true })
      await s.getByRole('button', { name: 'Check' }).click()
    }
    await expect(result(page, 'mcq')).toContainText(/onResult \{"correct":(true|false),"attempts":[12],"usedHint":false\}/)
  })

  test('order: keyboard reordering works', async ({ page }) => {
    await page.goto('/design/blocks')
    const s = section(page, 'order')
    const rows = s.getByRole('list').first().getByRole('listitem')
    const firstText = (await rows.nth(0).textContent()) ?? ''
    const second = s.getByRole('button', { name: /^Position 2:/ })
    await second.focus()
    await page.keyboard.press('Enter') // pick up
    await expect(second).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('Enter') // drop
    await expect(rows.nth(1)).toHaveText(firstText.replace(/^1/, '2').replace('Position 1:', 'Position 2:'))
  })

  test('order: mouse drag reorders', async ({ page }) => {
    await page.goto('/design/blocks')
    const s = section(page, 'order')
    const rows = s.getByRole('list').first().getByRole('listitem')
    const movedText = ((await rows.nth(0).textContent()) ?? '').replace(/^.*?Position 1:\s*/, '').slice(0, 20)
    await rows.nth(0).dragTo(rows.nth(2))
    await expect(rows.nth(2)).toContainText(movedText)
  })

  test('match: drag an answer onto a slot, then tap to place the rest', async ({ page }) => {
    await page.goto('/design/blocks')
    const s = section(page, 'match')
    const pool = s.getByRole('list', { name: 'Answers to place' })
    const slots = s.getByRole('button', { name: /empty slot/ })
    const n = await slots.count()
    await pool.getByRole('button').first().dragTo(slots.first())
    await expect(s.getByRole('button', { name: /matched with/ })).toHaveCount(1)
    for (let i = 1; i < n; i++) {
      await pool.getByRole('button').first().click()
      await s.getByRole('button', { name: /empty slot/ }).first().click()
    }
    await s.getByRole('button', { name: 'Check' }).click()
    await expect(s.getByRole('status')).toContainText(/All matched!|Not quite|Not this time/)
  })

  test('flashcards: flip and rate', async ({ page }) => {
    await page.goto('/design/blocks')
    const s = section(page, 'flashcards')
    await s.getByRole('button', { name: 'Flip card' }).click()
    await s.getByRole('button', { name: 'Again' }).click()
    await expect(result(page, 'flashcards')).toContainText('ratings [1:again]')
  })

  test('slider: keyboard changes the live output', async ({ page }) => {
    await page.goto('/design/blocks')
    const s = section(page, 'slider')
    const out = s.getByTestId('slider-output')
    const before = await out.textContent()
    await s.getByRole('slider').focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await expect(out).not.toHaveText(before ?? '')
    await expect(result(page, 'slider')).toContainText('"correct":true')
  })

  test('diagram: themed for dark, with an error fallback', async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'dark' })
    const page = await ctx.newPage()
    await page.goto('/design/blocks')
    const svg = section(page, 'diagram').getByTestId('diagram-svg').locator('svg')
    await expect(svg).toBeVisible()
    expect(await svg.evaluate((el) => el.innerHTML)).toMatch(/#2c2b4d/i) // dark node fill
    await expect(svg.locator('script')).toHaveCount(0)
    const broken = page.getByRole('region', { name: 'Diagram that fails to render' })
    await expect(broken.getByRole('alert')).toContainText("couldn't be drawn")
    await ctx.close()
  })

  test('code: runs in a sandboxed iframe and checks the output', async ({ page }) => {
    await page.goto('/design/blocks')
    const s = section(page, 'code')
    await expect(s.locator('.cm-editor')).toBeVisible() // CodeMirror loaded
    await s.getByRole('button', { name: /Run code/ }).click()
    const status = s.getByRole('status')
    await expect(status).toContainText(/Not the expected output yet|Output matches!/)
    if ((await status.textContent())?.includes('Not the expected')) {
      // Print exactly the expected lines.
      const expected = await status
        .locator('p', { hasText: 'Expected' })
        .locator('xpath=following-sibling::div[1]/pre')
        .allTextContents()
      await s.locator('.cm-content').click()
      await page.keyboard.press('ControlOrMeta+A')
      await page.keyboard.press('Backspace')
      await page.keyboard.insertText(expected.map((l) => `console.log(${JSON.stringify(l.trim())})`).join('\n'))
      await page.keyboard.press('ControlOrMeta+Enter')
      await expect(status).toContainText('Output matches!')
    }
    await expect(result(page, 'code')).toContainText('onResult')
  })

  test('code: infinite loops time out and the page stays responsive', async ({ page }) => {
    await page.goto('/design/blocks')
    const s = page.getByRole('region', { name: 'Code that never finishes' })
    await s.getByRole('button', { name: /Run code/ }).click()
    // While it runs, the only frame is sandboxed with scripts only.
    const frame = page.locator('iframe[title="Code sandbox"]')
    await expect(frame).toHaveAttribute('sandbox', 'allow-scripts')
    expect(await page.evaluate(() => 1 + 1)).toBe(2)
    await expect(s.getByRole('status')).toContainText('took too long', { timeout: 8000 })
    await expect(frame).toHaveCount(0)
  })
})

test('every authored lesson renders all its blocks without errors', async ({ page }) => {
  test.setTimeout(240_000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`))
  await page.goto('/design/blocks')
  const hrefs = await page
    .getByRole('link')
    .evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? '').filter((h) => /^\/design\/blocks\/[^/]+\/m\d+-l\d+$/.test(h)))
  expect(hrefs.length).toBeGreaterThan(3)
  for (const href of hrefs) {
    await page.goto(href)
    const blocks = page.getByTestId('lesson-blocks').locator('[data-slot="block-shell"]')
    await expect(blocks.first(), href).toBeVisible()
    expect(await blocks.count(), href).toBeGreaterThanOrEqual(4)
    await expect(page.getByTestId('lesson-check').locator('[data-slot="block-shell"]').first()).toBeVisible()
  }
  expect(errors).toEqual([])
})
