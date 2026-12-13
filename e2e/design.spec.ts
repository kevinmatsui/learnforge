import { expect, test } from '@playwright/test'

test.describe('/design', () => {
  test('shows every component group in both themes', async ({ page }) => {
    await page.goto('/design')
    await expect(page.getByRole('heading', { level: 1, name: 'Design system' })).toBeVisible()
    for (const name of [
      'Color',
      'Type',
      'Shape & motion',
      'Buttons',
      'Badges & chips',
      'Cards',
      'Tabs & overlays',
      'Progress',
      'Streaks & XP',
      'Empty & loading',
      'Block shell',
      'Topic cards',
      'Covers',
    ]) {
      await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible()
    }
    await expect(page.locator('[data-theme-pane="light"]')).toHaveCount(13)
    await expect(page.locator('[data-theme-pane="dark"]')).toHaveCount(13)
    // The golden topic renders as a card with generated cover art.
    await expect(page.getByRole('link', { name: /Intro to Statistics/ }).first()).toBeVisible()
    await expect(page.locator('svg[data-pattern]').first()).toBeVisible()
    // The dark pane really is dark.
    const bg = (sel: string) =>
      page
        .locator(sel)
        .first()
        .evaluate((el) => getComputedStyle(el).backgroundColor)
    expect(await bg('[data-theme-pane="light"]')).not.toBe(await bg('[data-theme-pane="dark"]'))
  })

  test('dialog opens and closes with the keyboard', async ({ page }) => {
    await page.goto('/design')
    await page.getByRole('button', { name: 'Open dialog' }).first().click()
    const dialog = page.getByRole('dialog', { name: 'Leave this lesson?' })
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  })
})

test.describe('theme', () => {
  test('defaults to the system theme', async ({ browser }) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      const ctx = await browser.newContext({ colorScheme })
      const page = await ctx.newPage()
      await page.goto('/')
      await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${colorScheme}\\b`))
      await ctx.close()
    }
  })

  test('toggle persists across reloads and pages without a flash', async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'light' })
    const page = await ctx.newPage()
    await page.goto('/')
    await page.getByRole('button', { name: 'Switch to dark theme' }).click()
    await expect(page.locator('html')).toHaveClass(/\bdark\b/)

    await page.reload()
    // Applied by the pre-paint script: already dark at DOMContentLoaded, before hydration.
    await expect(page.locator('html')).toHaveClass(/\bdark\b/)
    await page.goto('/learn/intro-statistics')
    await expect(page.locator('html')).toHaveClass(/\bdark\b/)

    await page.goto('/design')
    await page.getByRole('radio', { name: 'System' }).click()
    await expect(page.locator('html')).toHaveClass(/\blight\b/)
    await page.reload()
    await expect(page.getByRole('radio', { name: 'System' })).toHaveAttribute('aria-checked', 'true')
    await ctx.close()
  })
})
