// Zod content validator (lib/content/schema.ts + lib/content/validate.ts).
// Usage: tsx scripts/validate-content.ts [slug ...]   (no args = every topic folder)
// `pnpm validate:content [slug ...]` runs this, then the dependency-free scripts/validate-content.mjs with the same
// arguments; both must pass.
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

import { validateContent } from '../lib/content/validate'

const root = fileURLToPath(new URL('../content', import.meta.url))
const args = process.argv.slice(2)
const { errors, checked, catalogSize, doneCount } = validateContent(root, args)

if (errors.length) console.error(`✗ zod: ${errors.length} content error(s):\n` + errors.map((e) => '  - ' + e).join('\n'))
else console.log(`✓ zod: content valid — ${checked.length} topic(s) checked, ${doneCount}/${catalogSize} catalog topics done`)

// Always run the legacy validator too, so one run reports everything.
const legacy = spawnSync(process.execPath, [fileURLToPath(new URL('./validate-content.mjs', import.meta.url)), ...args], {
  stdio: 'inherit',
})
process.exit(errors.length || legacy.status !== 0 ? 1 : 0)
