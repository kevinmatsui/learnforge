# LearnForge — rules for every agent

Read SPEC.md first, and docs/DESIGN.md before any UI work. Work comes from backlog/tasks.yaml (app tasks) and content/catalog.yaml (content batches).
One task or one content batch = one branch = one PR.

## Hard rules
1. If `ops/PAUSE` exists on origin/main, stop immediately.
2. Never push to `main`, never merge, never force-push. Branches: `bot/<task-id>-<slug>` or `bot/content-<first-slug>`.
3. Never call a live AI model or external API from tests or CI. Use the mock tutor provider.
4. Never use `eval`, `new Function` or unsandboxed execution on content. Code blocks run in a sandboxed iframe only.
5. Never read, print or commit secrets (`.env*`). Add new variables to `.env.example`.
6. Never weaken a SPEC security requirement or a test to make CI pass. If blocked, open the PR as draft, label `blocked`, explain.
7. Don't edit `backlog/tasks.yaml`, `ops/autonomy.yaml`, `SPEC.md`, `CLAUDE.md`, `content/catalog.yaml` or
   `content/topics/intro-statistics/` (owner-only). A topic counts as done when its folder exists on main.
8. Every app-task PR adds `backlog/done/<task-id>.md` (summary, files touched, how to test, known gaps).
9. Content is written originally by you from your own knowledge. Never browse or fetch websites (no WebFetch,
   WebSearch, curl or browser): runs are unattended and site access needs approval. If you are unsure of a fact,
   leave it out or flag it in the PR body.
10. Every content PR must pass `node scripts/validate-content.mjs` (and `pnpm validate:content` once A02 lands).

## Commands
- `pnpm i && pnpm dev`
- `pnpm typecheck && pnpm lint && pnpm test && pnpm validate:content && pnpm e2e`
- Before A01 exists: `node scripts/validate-content.mjs`

## Conventions
- Content loaders and schema in `lib/content/`; placement in `lib/placement/`; review queue in `lib/review/`;
  tutor in `lib/ai/`. No business logic in components.
- Block renderers in `components/blocks/<Type>.tsx`, one per block type, each with a unit test.
- Progress state through one hook `useProgress()` backed by localStorage (versioned key `lf:v1`).
