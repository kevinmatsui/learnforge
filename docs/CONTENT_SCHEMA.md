# Content schema

The Zod schema in `lib/content/schema.ts` (built in task A02) must match this document exactly; cross-file rules live in
`lib/content/validate.ts`. `pnpm validate:content [slug ...]` runs the Zod validation and then the dependency-free
`scripts/validate-content.mjs`; both must pass. `node scripts/validate-content.mjs` still works without installing anything.
Golden example: `content/topics/intro-statistics/`.

## content/catalog.yaml

```yaml
- slug: intro-statistics        # kebab-case, unique, equals folder name
  title: Intro to Statistics
  category: math-data           # one of the categories listed at the top of catalog.yaml
  tier: A                       # A | B | C  (target tier)
# A topic is done when content/topics/<slug>/topic.json exists on main. Agents never edit catalog.yaml.
```

## content/tracks.yaml

```yaml
- slug: data-analyst                # kebab-case, unique
  title: Become a Data Analyst
  emoji: "📊"                       # optional, one emoji
  description: One sentence.
  topics: [intro-statistics, …]     # ordered steps; ≥1 catalog slugs, no repeats. Owner-only file.
```

## topics/<slug>/topic.json

```jsonc
{
  "slug": "intro-statistics",
  "title": "Intro to Statistics",
  "category": "math-data",
  "emoji": "📊",                       // optional, one emoji shown on cards
  "tier": "A",
  "tagline": "One sentence, ≤ 90 chars",
  "description": "2–4 sentences",
  "estHours": 6,
  "levels": ["beginner", "intermediate"],
  "prerequisites": ["Basic arithmetic"],
  "outcomes": ["3–6 concrete things you'll be able to do"],
  "modules": [
    {
      "id": "m1",                      // m1..mN, N = 4–8
      "title": "…",
      "summary": "1–2 sentences",
      "lessons": [
        { "id": "m1-l1", "title": "…", "minutes": 5,
          "objectives": ["…"],        // 1–3
          "authored": true }          // true => lessons/m1-l1.json must exist
      ],
      "quiz": [ /* optional, 3–6 question objects (mcq|multi|fill) */ ]
    }
  ],
  "glossary": [                        // 5–40 key terms used in the course, plain-language definitions
    { "term": "Median", "definition": "The middle value once the data is sorted." }
  ],
  "placement": [                       // A: ≥12, B: ≥8. Every module covered at least once.
    { "id": "p1", "module": "m1", "difficulty": 1, "type": "mcq",
      "prompt": "…", "options": ["…"], "answer": 0, "explain": "…" }
  ]
}
```

## topics/<slug>/lessons/<lessonId>.json

```jsonc
{
  "id": "m1-l1",
  "title": "…",
  "blocks": [ /* see block types */ ],
  "check": [ /* 2–4 question objects */ ]
}
```

## Block types

All blocks have `"type"`. Question blocks (`mcq`, `multi`, `fill`) are also valid inside `check`, `quiz` and `placement`,
and may carry an optional `hint` (a nudge that doesn't give the answer away). Aim for hints on about half of all questions.

| type | required fields |
|---|---|
| text | `md` |
| callout | `variant` (tip \| warning \| key), `md` |
| example | `problem`, `steps` (string[] ≥2), `answer` |
| mcq | `prompt`, `options` (2–5), `answer` (index), `explain`; optional `feedback` (string[] same length as options) |
| multi | `prompt`, `options` (3–6), `answers` (index[] ≥1), `explain` |
| fill | `prompt` containing `___` once per blank, `blanks` (string[][] accepted answers per blank), `explain` |
| order | `prompt`, `items` (string[] 3–7, listed in the CORRECT order; app shuffles), `explain` |
| match | `prompt`, `pairs` ([left, right][] 3–6), `explain` |
| flashcards | `cards` ([{front, back}] 3–10) |
| slider | `prompt`, `var` {name, min, max, step, initial}, `expr` (whitelisted: numbers, the var, + - * / ^ ( ), sqrt, abs, round, min, max), `outputLabel`, optional `unit` |
| diagram | `mermaid`, `caption` |
| code | `language` ("js"), `starter`, `expectedOutput`, `prompt` |
| recap | `points` (string[] 3–5) |

Lesson rules: 1–3 objectives (in topic.json), ≥2 practice blocks (mcq, multi, fill, order, match, slider, code,
flashcards), last block is `recap`, `check` has 2–4 questions, text blocks ≤150 words.

## Consistency rules (enforced by the validators)

- Objects are strict: a field not listed here is an error (catches typos such as `hints` or `explanation`).
- `emoji` is exactly one emoji (flags and ZWJ sequences count as one). `levels` ⊆ beginner | intermediate | advanced, ≥1.
- Lesson `minutes` is an integer 3–8; modules have ≥2 lessons; lesson files have ≥4 blocks.
- Tier A: every lesson authored. Tier B/C: every module-1 lesson authored. Placement: A ≥12, B/C ≥8.
- Module ids are `m1..mN` in order, lesson ids `<module>-l1..lN` in order; placement ids unique; glossary terms unique
  (case-insensitive).
- `mcq.answer` / `multi.answers` are in range; `multi.answers` don't repeat; `fill` has exactly one `blanks` entry per `___`.
- `slider.var`: `min < max`, `step > 0`, `min ≤ initial ≤ max`; `var.name` is an identifier that isn't a function name.
- topic.json `slug` = folder name, `tier` and `category` = catalog.yaml. `authored: true` ⇔ `lessons/<id>.json` exists,
  and the file's `id` matches its name. No other files in `lessons/`.
