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
node scripts/validate-content.mjs            # all topics
node scripts/validate-content.mjs chess-fundamentals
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

## Dev (once A01 lands)

```bash
pnpm i && pnpm dev
pnpm typecheck && pnpm lint && pnpm test && pnpm validate:content && pnpm e2e
```

The tutor runs on a mock provider by default. To try a real model locally: `AI_PROVIDER=anthropic` and
`ANTHROPIC_API_KEY=...` in `.env.local`.
