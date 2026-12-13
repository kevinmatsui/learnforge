# LearnForge

Learn almost anything through ready-made, adaptive courses: a placement check, a structured path, interactive
lessons, spaced review, and a tutor that knows which lesson you're on. Product spec: [SPEC.md](SPEC.md).

This repo is built by a Claude autorunner. Two tracks run in parallel:

| Track | Source of work | Output |
|---|---|---|
| App | `backlog/tasks.yaml` (A01–A34) | the Next.js app, one PR per task |
| Content | `content/catalog.yaml` (197 topics, 14 categories) | courses as JSON, one PR per batch of topics |

Every PR gets independent AI reviews (app: security + correctness, plus design against `docs/DESIGN.md` for UI;
content: accuracy + pedagogy against `docs/CONTENT_RUBRIC.md`), then merges itself when both pass and CI is green (`ops/autonomy.yaml` level 2).

## The quality bar

`content/topics/intro-statistics/` is hand-made and owner-only. Every generated course must match its structure
and quality. Rules: `docs/CONTENT_SCHEMA.md`. Check content any time with:

```bash
pnpm validate:content                        # all topics: Zod schema + scripts/validate-content.mjs
pnpm validate:content chess-fundamentals
node scripts/validate-content.mjs            # dependency-free subset, no install needed
```

## Owner controls

- **Pause everything:** add a file `ops/PAUSE` to `main`. Runs exit and auto-merge stops. Delete it to resume.
- **Stop for good:** turn off the "LearnForge autorunner" scheduled task in claude.ai.
- **Change speed / batch sizes:** edit `ops/autonomy.yaml`.
- **Change what gets taught:** edit `content/catalog.yaml` (add topics, change tiers, reorder — top of each tier goes first).
- **Change the app plan:** edit `backlog/tasks.yaml`.

## One-time setup (owner)

1. Repo secret `AUTOMERGE_TOKEN`: a fine-grained GitHub token for this repo with Contents + Pull requests read/write
   (Settings → Secrets and variables → Actions). Without it nothing auto-merges and PRs wait for you.
   You can reuse the same kind of token you made for `distribush`, if it covers this repo.

## Dev

Requires Node 22 (`.nvmrc`) and pnpm 10 (`corepack enable` picks the version from `package.json`).

```bash
pnpm i
cp .env.example .env.local   # optional; AI_PROVIDER=mock is the default
pnpm dev                     # http://localhost:3000
```

| Command | What it does |
|---|---|
| `pnpm dev` | Next.js dev server |
| `pnpm build` / `pnpm start` | Production build (statically generated from `content/`) / serve it |
| `pnpm typecheck` | `tsc --noEmit` (strict) |
| `pnpm lint` | ESLint (next core-web-vitals + typescript) |
| `pnpm test` | Vitest unit tests (`**/*.test.ts(x)`; component tests opt into jsdom with `// @vitest-environment jsdom`) |
| `pnpm e2e` | Playwright smoke tests in `e2e/` (builds, then serves on port 3100; first run: `pnpm exec playwright install chromium`) |
| `pnpm validate:content [slug ...]` | Validates `content/` with the Zod schema (`lib/content/schema.ts`) and `scripts/validate-content.mjs` |
| `pnpm screens <task-id> <route...>` | Light/dark x 375/1280 screenshots into `docs/screens/<task-id>/` (needs `pnpm start --port 3100` running) |

Run everything CI runs:

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm validate:content && pnpm e2e
```

Content is read with `node:fs` at build time (`lib/content/`), so every topic page is pre-rendered; adding a topic
folder needs a rebuild. UI primitives follow shadcn/ui (`components.json`, `components/ui/`, `cn` in `lib/utils.ts`):
add more with `pnpm dlx shadcn@latest add <component>`.

The tutor runs on a mock provider by default. To try a real model locally: `AI_PROVIDER=anthropic` and
`ANTHROPIC_API_KEY=...` in `.env.local`. Tests and CI always use the mock.
