# Design direction

The app must feel like a polished, funded consumer product on day one. Every UI PR is reviewed against this file
(the "design" review). When in doubt: calmer, clearer, fewer things on screen.

## Personality
Warm, confident, adult. A great teacher, not a game show. Think the clarity of Linear, the delight of Duolingo
(used sparingly), the learn-by-doing feel of Brilliant. Never childish, never corporate-grey.

## Principles
1. **One thing at a time.** Lesson screens show one block, one primary action. No sidebars competing with the lesson.
2. **Always know where you are and what's next.** Progress strip on lessons, path view per topic, "Continue" everywhere.
3. **Instant feedback.** Every answer responds in <100ms with color, icon, short text, and the explanation.
4. **Reward real progress, quietly.** Small celebrations for lesson/module/topic completion and streaks; one bigger
   moment for finishing a topic. Respect reduced-motion.
5. **Content first.** Generous line-height, 65–75 character measure, clear hierarchy. Typography does most of the work.
6. **Mobile first, desktop great.** Thumb-reachable primary buttons on mobile; desktop uses width for the path and the tutor.
7. **No dead ends.** Every empty, loading, error, outline-only and coming-soon state is designed and points somewhere useful.

## Visual system
- **Type:** Inter (UI) + a humanist serif for lesson headings (e.g. Source Serif 4), both via next/font. Scale: 12/14/16/18/22/28/36/48.
- **Color:** neutral base (zinc), one brand accent (indigo-violet), semantic green (correct), red (wrong, used gently — soft
  background, not alarm), amber (hint/review). Each catalog category gets its own hue for covers, chips and icons.
  Light and dark themes both first-class; contrast AA.
- **Shape:** 12–16px radius cards, soft shadows in light mode, subtle borders in dark mode. 4px spacing grid.
- **Icons:** lucide-react. Each category has an icon; each topic may set an `emoji`.
- **Covers:** deterministic generative SVG per topic (category hue + pattern seeded by slug). No stock photos.
- **Motion:** 150–250ms ease-out transitions; spring for card flips and drag; confetti only on topic completion and streak
  milestones. All motion off with prefers-reduced-motion.

## Key screens (must exist and look finished)
Landing (/about), onboarding, home, explore/category, search & command palette (⌘K), topic page, placement check + results,
path view, lesson player, module quiz, completion screens (lesson, module, topic + certificate), review session, tracks,
library (saved lessons, notes, highlights), glossary, profile/stats & achievements, settings, 404.

## Components (shadcn/ui as base, restyled)
Button, IconButton, Card, TopicCard (3 sizes), ProgressRing, ProgressBar, Badge/Chip, Tabs, Sheet/Drawer, Dialog, Toast,
Tooltip, Skeleton, EmptyState, StreakFlame, XPCounter, MasteryBar, CommandPalette, TutorPanel, BlockShell (wraps every lesson block).

## Screenshots
Every UI PR commits Playwright screenshots (light + dark, 375px + 1280px) of the screens it touched to
`docs/screens/<task-id>/` and embeds them in the PR body.
