# LearnForge — Product Spec (prototype)

Owner: Net. Status: prototype. Codename: LearnForge (rename freely).

## 1. What it is

An app where you can learn almost any topic through a **ready-made course**, not a blank chat box.
You pick a topic, take a short placement check, and get a structured path of modules and bite-size
lessons that skips what you already know. Every lesson has interactive practice, and a tutor you can
ask anything — answered in the context of the lesson you're on.

**Core belief:** most people don't know what they don't know, so "ask a chatbot" fails them. A laid-out
path gives them the next step, a sense of progress, and digestible chunks. Chat is the helper, not the product.

## 2. Who it's for (prototype)

Self-directed adult learners (18–40) picking up a skill or subject for work, curiosity or a hobby.
Not K-12 homework help, not exam cram (later wedges).

## 3. What makes it better than ChatGPT study mode / Gemini Guided Learning / Adapt-style apps

1. **Curricula are built once and improved, not regenerated per user.** Every learner on a topic gets the
   same reviewed course, so quality compounds: drop-off and quiz-failure data point at the lessons to fix.
2. **Hand-polished head, generated long tail.** ~40 flagship topics get full, reviewed courses. Hundreds
   more get a full outline, placement check and first module. Anything else can be generated on demand (later).
3. **Placement that changes the path**, per module — not just "beginner / intermediate / advanced".
4. **Practice is the default.** Every lesson ends in a check; missed items go into a spaced-review queue.
5. **Tutor tied to the lesson.** The tutor sees the current lesson, the learner's level and recent mistakes.

## 4. Prototype scope (what the autorunner builds)

Goal: an app that *looks and feels fully fledged* across a large catalog, so Net can judge the product.

In scope:
- Catalog home: categories, search, featured topics, "continue learning".
- Topic page: what you'll learn, outcomes, module map, hours, prerequisites, "Start" / "Take placement check".
- Placement check: adaptive, 6–12 questions, results screen showing per-module mastery and which modules are skipped.
- Learning path view: modules → lessons, status (locked / available / tested-out / in progress / done), progress bar.
- Lesson player: renders lesson blocks (section 6), one block at a time on mobile, with a progress strip.
- End-of-lesson check and module quiz; mastery updates; missed items enter the review queue.
- Review: daily spaced-repetition session across all topics (SM-2-lite).
- Tutor panel: on every lesson; mock provider by default, real model only when the owner sets a key.
- Progress & streaks: local, per device (localStorage). No accounts in the prototype.
- Outline-only lessons render as a clean "Coming soon — outline" card with the lesson objectives, never a broken page.
- Responsive (mobile first), light/dark, accessible (keyboard, ARIA on interactive blocks, contrast AA).

- Onboarding (interests, goal, daily minutes) that personalizes home and recommendations.
- Command palette search across topics, lessons, glossary terms and tracks.
- Curated tracks (`content/tracks.yaml`), e.g. "Become a Data Analyst".
- Library: saved lessons, highlights and notes (exportable).
- Per-topic and global glossary with in-lesson term popovers; hints on questions.
- Tutor modes: ask, explain differently, explain my mistake, quiz me, explain like I'm five.
- Practice hub: flashcard decks, timed challenge, weak-spot drills.
- Gamification: XP, levels, daily goal ring, streaks with a weekly freeze, 15+ achievements, completion certificates.
- Profile & stats, settings, data export/import.
- "Learn anything": when search finds nothing, a course-outline preview (mock template, or real generation when a key is set).
- Landing page with a live mini-lesson, demo mode that seeds a lived-in profile for presentations, installable PWA with offline lessons.
- UI quality bar: `docs/DESIGN.md`. Every UI change is reviewed against it with screenshots.

Out of scope for the prototype: accounts, payments, social features, teacher tools, native apps, audio/video
generation, on-demand generation for topics outside the catalog (designed for, not built — see 9).

## 5. Content model

All course content is static JSON in the repo, validated by `scripts/validate-content.ts` (Zod) in CI.
Schema source of truth: `docs/CONTENT_SCHEMA.md`. Quality bar: `docs/CONTENT_RUBRIC.md`.

```
content/
  catalog.yaml                    # every topic: slug, title, category, tier (done = folder exists)
  topics/<slug>/topic.json        # outline, outcomes, placement bank, modules, lesson list
  topics/<slug>/lessons/<id>.json # authored lessons (blocks + end check)
```

Tiers:
- **A (flagship):** every lesson authored, module quizzes, ≥12 placement questions.
- **B (catalog):** full outline + placement (≥8 questions) + module 1 fully authored; later lessons are outlines.
- **C (stub):** in catalog.yaml only; topic page shows outline "coming soon". (Default for unprocessed topics.)

Golden example: `content/topics/intro-statistics/` — hand-made. Every generated topic must match its
structure and quality.

## 6. Lesson block types (the app must render all of these)

| type | what it is |
|---|---|
| `text` | Markdown explanation, short (≤150 words per block) |
| `callout` | tip / warning / key idea box |
| `example` | worked example: problem, steps (revealed one at a time), answer |
| `mcq` | single-answer multiple choice with per-option feedback |
| `multi` | select-all-that-apply |
| `fill` | fill in the blank(s); accepted answers list, case-insensitive |
| `order` | put steps/items in the right order (drag or tap) |
| `match` | match left items to right items |
| `flashcards` | flip cards; "got it / again" feeds the review queue |
| `slider` | interactive parameter explorer: a formula/description, a slider, live output computed from a whitelisted expression |
| `diagram` | Mermaid diagram source rendered client-side |
| `code` | JavaScript snippet the learner can edit and run in a sandboxed iframe, with expected output check |
| `recap` | 3–5 bullet summary at lesson end |

Every lesson: 3–8 minutes, 1–3 objectives, at least 2 practice blocks, ends with `recap` and a `check` (2–4 questions).

## 7. Placement algorithm

- Each placement question is tagged with `module` and `difficulty` (1–3).
- Start with a difficulty-2 question from module 1; correct → move to a later module / harder item; wrong →
  probe that module with an easier item. Stop at 12 questions or when every module has an estimate.
- Per-module mastery = Bayesian-lite estimate (prior 0.3, +/− weighted by difficulty), clamped 0–1.
- Module with mastery ≥ 0.8 → "tested out" (still openable). 0.5–0.8 → "review first lesson". < 0.5 → normal.
- Learner can always override ("I want to start from the beginning").
- Pure function in `lib/placement/`, fully unit tested.

## 8. Tutor

- Panel on lesson pages. System prompt built from: topic, lesson objectives, current block, learner mastery,
  last 3 mistakes. Prompts live in `lib/ai/prompts/tutor.v<N>.ts`.
- Provider interface `lib/ai/provider.ts` with `mock` (default, deterministic canned replies that reference
  the lesson) and `anthropic` (used only if `AI_PROVIDER=anthropic` and `ANTHROPIC_API_KEY` set by the owner).
- Server route with per-IP rate limit and max tokens cap. Key never sent to the client.
- Tutor encourages thinking first (asks a guiding question before giving the full answer, unless the learner insists).

## 9. Later (design for, don't build)

On-demand generation for any topic (same pipeline as the content agents, run server-side), accounts + sync,
learner analytics feeding content fixes, paid tier, outcome tracks ("pass Security+ in 6 weeks").

## 10. Tech

Next.js (App Router) + TypeScript + Tailwind; static generation from `content/`; Zod; Vitest; Playwright for
smoke e2e; pnpm; Node 22. No database in the prototype. Mermaid for diagrams. Deployed by the owner (Vercel).

## 11. Security and quality requirements

1. Tests and CI never call a live AI model or external API — mock provider only.
2. `code` blocks run only inside a sandboxed iframe (`sandbox="allow-scripts"`, no same-origin), with a timeout.
3. `slider` expressions are evaluated by a small whitelisted parser — never `eval` / `new Function` on content.
4. Markdown is rendered sanitized (no raw HTML from content).
5. Tutor route: rate limited, input length capped, key server-side only.
6. Content must be factually accurate, neutral, and appropriate for adults; no medical, legal or financial
   *advice* (education about concepts is fine, with a "not advice" note on such topics). No copyrighted text
   copied from sources — write originally.
