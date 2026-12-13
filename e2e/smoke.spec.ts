import { expect, test } from '@playwright/test'

test('home lists the golden course and opens its statically generated page', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle(/LearnForge/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

  const course = page.getByRole('link', { name: /Intro to Statistics/ })
  await expect(course).toBeVisible()
  await course.click()

  await expect(page).toHaveURL(/\/learn\/intro-statistics$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Intro to Statistics' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Modules' })).toBeVisible()
  await expect(page.getByText('Describing data')).toBeVisible()
})

test('unknown topics return 404', async ({ page }) => {
  const res = await page.goto('/learn/not-a-real-topic')
  expect(res?.status()).toBe(404)
})
