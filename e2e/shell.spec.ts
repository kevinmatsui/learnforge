import { expect, test } from '@playwright/test'

const PRIMARY = ['Home', 'Explore', 'Tracks', 'Review', 'Library']

/** Runs in the page before load: stores `count` review items that are already due. */
function seedDueReviews({ count }: { count: number }) {
  const past = new Date(Date.now() - 60_000).toISOString()
  const items = Array.from({ length: count }, (_, i) => ({ id: `q${i}`, due: past }))
  window.localStorage.setItem('lf:v1', JSON.stringify({ review: { items } }))
}

test.describe('desktop shell', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('top nav reaches every primary destination and marks the current one', async ({ page }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Main' })
    await expect(nav).toHaveCount(1) // the tab bar is hidden at this width
    await expect(nav.getByRole('link')).toHaveText(PRIMARY)
    await expect(nav.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')

    for (const [label, path, heading] of [
      ['Explore', '/explore', 'Browse the catalog'],
      ['Tracks', '/tracks', 'Guided paths across topics'],
      ['Review', '/review', 'Spaced review'],
      ['Library', '/library', 'Your library'],
    ] as const) {
      await nav.getByRole('link', { name: label }).click()
      await expect(page).toHaveURL(path)
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
      await expect(nav.getByRole('link', { name: label })).toHaveAttribute('aria-current', 'page')
    }
    await expect(page.locator('[data-slot="tab-bar"]')).toBeHidden()
  })

  test('review shows a due badge from saved progress', async ({ page }) => {
    await page.addInitScript(seedDueReviews, { count: 4 })
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Main' })
    await expect(nav.getByRole('link', { name: 'Review, 4 due' })).toBeVisible()
  })

  test('profile menu opens from the keyboard and links to profile and settings', async ({ page }) => {
    await page.goto('/')
    const trigger = page.getByRole('button', { name: 'Open profile menu' })
    await trigger.focus()
    await page.keyboard.press('Enter')
    const menu = page.getByRole('menu')
    await expect(menu).toBeVisible()
    await expect(menu.getByRole('menuitemradio', { name: 'System' })).toHaveAttribute('aria-checked', 'true')
    await menu.getByRole('menuitemradio', { name: 'Dark' }).click()
    await expect(page.locator('html')).toHaveClass(/\bdark\b/)
    await menu.getByRole('menuitem', { name: 'Settings' }).click()
    await expect(page).toHaveURL('/settings')
    await expect(page.getByRole('radio', { name: 'Dark' })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByRole('menu')).toBeHidden() // let the close animation finish

    await page.getByRole('button', { name: 'Open profile menu' }).click()
    await page.getByRole('menuitem', { name: 'Profile & stats' }).click()
    await expect(page).toHaveURL('/me')
    await expect(page.getByRole('heading', { level: 1, name: 'Your learning' })).toBeVisible()
  })

  test('skip link is the first tab stop and moves focus to the main content', async ({ page }) => {
    await page.goto('/')
    await page.keyboard.press('Tab')
    const skip = page.getByRole('link', { name: 'Skip to content' })
    await expect(skip).toBeFocused()
    await expect(skip).toBeInViewport()
    await page.keyboard.press('Enter')
    await expect(page.locator('main#main')).toBeFocused()
  })

  test('unknown routes show the designed 404 with a way back', async ({ page }) => {
    const res = await page.goto('/this-page-does-not-exist')
    expect(res?.status()).toBe(404)
    await expect(page.getByRole('heading', { level: 1, name: /isn.t in the course map/ })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
    await expect(page.getByRole('link', { name: /Intro to Statistics/ })).toBeVisible()
    await page.getByRole('link', { name: 'Go home' }).click()
    await expect(page).toHaveURL('/')
  })
})

test.describe('mobile shell', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true })

  test('bottom tab bar replaces the top nav and navigates', async ({ page }) => {
    await page.goto('/')
    const tabs = page.locator('[data-slot="tab-bar"]')
    await expect(tabs).toBeVisible()
    await expect(tabs.getByRole('link')).toHaveText(PRIMARY)
    await expect(page.getByRole('navigation', { name: 'Main' })).toHaveCount(1)
    // Pinned to the bottom of the viewport.
    const box = (await tabs.boundingBox())!
    expect(Math.round(box.y + box.height)).toBe(812)

    await tabs.getByRole('link', { name: 'Library' }).tap()
    await expect(page).toHaveURL('/library')
    await expect(tabs.getByRole('link', { name: 'Library' })).toHaveAttribute('aria-current', 'page')
    // The profile menu stays reachable from the top bar.
    await expect(page.getByRole('button', { name: 'Open profile menu' })).toBeVisible()
  })

  test('the last content is not hidden behind the tab bar', async ({ page }) => {
    await page.goto('/')
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    const footer = (await page.locator('footer').boundingBox())!
    const tabs = (await page.locator('[data-slot="tab-bar"]').boundingBox())!
    expect(footer.y + footer.height).toBeLessThanOrEqual(tabs.y + 1)
  })

  test('toasts stack above the tab bar', async ({ page }) => {
    await page.goto('/design')
    await page.getByRole('button', { name: 'Show toast' }).first().tap()
    const toast = page.locator('[data-sonner-toast]').first()
    await expect(toast).toBeVisible()
    const tabs = (await page.locator('[data-slot="tab-bar"]').boundingBox())!
    // Wait for the slide-in to settle before measuring.
    await expect
      .poll(async () => {
        const t = (await toast.boundingBox())!
        return t.y + t.height
      })
      .toBeLessThanOrEqual(tabs.y)
  })

  test('due badge shows on the Review tab', async ({ page }) => {
    await page.addInitScript(seedDueReviews, { count: 2 })
    await page.goto('/explore')
    await expect(page.locator('[data-slot="tab-bar"]').getByRole('link', { name: 'Review, 2 due' })).toBeVisible()
  })
})
