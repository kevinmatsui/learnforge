#!/usr/bin/env node
// Capture PR screenshots (docs/DESIGN.md): every route in light + dark at 375px and 1280px, full page.
// Usage: pnpm build && pnpm start --port 3100 &   then
//        pnpm screens <task-id> / /learn/intro-statistics ...
// Output: docs/screens/<task-id>/<route>-<theme>-<width>.png. BASE_URL overrides http://127.0.0.1:3100.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const [taskId, ...routes] = process.argv.slice(2)
if (!taskId || routes.length === 0) {
  console.error('usage: node scripts/screens.mjs <task-id> <route> [route ...]')
  process.exit(1)
}
const base = process.env.BASE_URL ?? 'http://127.0.0.1:3100'
const outDir = join(new URL('..', import.meta.url).pathname, 'docs/screens', taskId)
mkdirSync(outDir, { recursive: true })

const name = (route) => route.replace(/^\/+|\/+$/g, '').replace(/[^a-z0-9]+/gi, '-') || 'home'

const browser = await chromium.launch()
try {
  for (const colorScheme of ['light', 'dark']) {
    for (const width of [375, 1280]) {
      const context = await browser.newContext({
        colorScheme,
        reducedMotion: 'reduce',
        viewport: { width, height: width < 640 ? 812 : 800 },
        deviceScaleFactor: width < 640 ? 2 : 1,
      })
      const page = await context.newPage()
      for (const route of routes) {
        await page.goto(base + route, { waitUntil: 'networkidle' })
        const file = join(outDir, `${name(route)}-${colorScheme}-${width}.png`)
        await page.screenshot({ path: file, fullPage: true })
        console.log(file)
      }
      await context.close()
    }
  }
} finally {
  await browser.close()
}
