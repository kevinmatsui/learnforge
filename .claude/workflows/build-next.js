export const meta = {
  name: 'build-next',
  description: 'LearnForge autorunner round: fix PRs that need fixes, build ready app tasks and the next content batches in parallel, run two independent reviews per PR, label results',
  phases: ['Gate', 'Fix', 'Pick', 'Build', 'Review', 'Label'],
}

// Run: /build-next
//      /build-next {"max_parallel_app": 1, "max_parallel_content": 3}

phase('Gate')
const gate = await agent(
  `git fetch origin main. Read ops/autonomy.yaml from origin/main and check whether ops/PAUSE exists on origin/main.
List open PRs labeled bot: gh pr list --label bot --state open --json number,title,labels,isDraft.
Return paused, the caps from autonomy.yaml, the count of open bot PRs, and PR numbers labeled needs-fix (not blocked).`,
  {
    label: 'gate',
    schema: {
      type: 'object',
      required: ['paused', 'open_bot_prs', 'max_open_bot_prs', 'needs_fix', 'max_parallel_app_tasks', 'max_parallel_content_batches', 'content_batch_size_tier_a', 'content_batch_size_tier_b'],
      properties: {
        paused: { type: 'boolean' },
        open_bot_prs: { type: 'integer' },
        max_open_bot_prs: { type: 'integer' },
        needs_fix: { type: 'array', items: { type: 'integer' } },
        max_parallel_app_tasks: { type: 'integer' },
        max_parallel_content_batches: { type: 'integer' },
        content_batch_size_tier_a: { type: 'integer' },
        content_batch_size_tier_b: { type: 'integer' },
      },
    },
  },
)
if (gate.paused) return { status: 'paused' }

const maxApp = (args && args.max_parallel_app) ?? gate.max_parallel_app_tasks
const maxContent = (args && args.max_parallel_content) ?? gate.max_parallel_content_batches

const reviewSchema = {
  type: 'object',
  required: ['verdict', 'score', 'blocking'],
  properties: {
    verdict: { type: 'string', enum: ['pass', 'fail'] },
    score: { type: 'number' },
    blocking: { type: 'array', items: { type: 'object' } },
    nits: { type: 'array', items: { type: 'string' } },
    criteria_unmet: { type: 'array', items: { type: 'string' } },
    rubric: { type: 'object' },
  },
}

// App PRs: security + correctness, plus design when the PR is labeled ui. Content PRs: accuracy + pedagogy.
const reviewSet = async (pr, kind) => {
  let focuses = kind === 'content' ? ['accuracy', 'pedagogy'] : ['security', 'correctness']
  if (kind === 'app') {
    const l = await agent(`Run: gh pr view ${pr} --json labels. Return whether it has the label ui.`, {
      label: `labels:#${pr}`,
      schema: { type: 'object', required: ['ui'], properties: { ui: { type: 'boolean' } } },
    })
    if (l.ui) focuses = [...focuses, 'design']
  }
  return parallel(
    focuses.map(f => () =>
      agent(`Act as the reviewer in .claude/agents/reviewer.md. This is a ${kind} PR. Focus: ${f}. Review PR #${pr}.`, { label: `review-${f}:#${pr}`, schema: reviewSchema }),
    ),
  )
}

// 1) Fix first so the queue doesn't pile up.
phase('Fix')
const fixed = await pipeline(gate.needs_fix, pr =>
  agent(`Act as the fixer in .claude/agents/fixer.md for PR #${pr}. Return whether it is an app or content PR (content PRs have the label content).`, {
    label: `fix:#${pr}`,
    schema: { type: 'object', required: ['status', 'pr', 'kind'], properties: { status: { type: 'string' }, pr: { type: 'integer' }, kind: { type: 'string', enum: ['app', 'content'] }, notes: { type: 'string' } } },
  }),
)
const refixed = fixed.filter(f => f && f.status === 'fixed').map(f => ({ pr: f.pr, kind: f.kind }))

// 2) Pick app tasks and content batches if there's room.
phase('Pick')
let room = Math.max(0, gate.max_open_bot_prs - gate.open_bot_prs)
const appRoom = Math.min(maxApp, room)
const contentRoom = Math.min(maxContent, Math.max(0, room - appRoom))

const picked = await agent(
  `Pick work for this round. Use origin/main.
APP TASKS (up to ${appRoom}): read backlog/tasks.yaml. Done = backlog/done/<id>.md exists on origin/main. In progress = an open PR
title starts with "<id>:" OR a remote branch bot/<id>-* exists with commits not on main (resume those first; include them).
Return tasks not done, not in an open PR, whose deps are all done, in backlog order. Prefer tasks touching different areas.
CONTENT BATCHES (up to ${contentRoom}): read content/catalog.yaml. Done = content/topics/<slug>/topic.json exists on origin/main.
In progress = slug appears in the title of an open PR labeled content, or a remote branch bot/content-<slug> exists (resume those
batches first, with the same slugs). Otherwise choose not-done topics so the catalog fills out evenly and shows the app's range:
all tier A topics before any tier B, and within a tier go ROUND-ROBIN across categories (the category with the fewest done
topics goes next; ties broken by catalog order; within a category take catalog order). Batch size ${gate.content_batch_size_tier_a}
for tier A and ${gate.content_batch_size_tier_b} for tier B; never mix tiers in a batch; one category per batch; parallel batches
in different categories. Content batches don't depend on app tasks.`,
  {
    label: 'pick',
    schema: {
      type: 'object',
      required: ['tasks', 'batches'],
      properties: {
        tasks: { type: 'array', items: { type: 'object', required: ['id', 'title'], properties: { id: { type: 'string' }, title: { type: 'string' } } } },
        batches: { type: 'array', items: { type: 'object', required: ['slugs'], properties: { slugs: { type: 'array', items: { type: 'string' } } } } },
      },
    },
  },
)

phase('Build')
const work = [
  ...picked.tasks.slice(0, appRoom).map(t => ({ kind: 'app', t })),
  ...picked.batches.slice(0, contentRoom).map(b => ({ kind: 'content', b })),
]
const built = await pipeline(work, w =>
  w.kind === 'app'
    ? agent(`Act as the builder in .claude/agents/builder.md. Task ${w.t.id}: ${w.t.title}. Read its accept criteria in backlog/tasks.yaml.`, {
        label: `build:${w.t.id}`,
        schema: { type: 'object', required: ['status'], properties: { status: { type: 'string' }, pr: { type: 'integer' } } },
      })
    : agent(`Act as the curriculum-author in .claude/agents/curriculum-author.md. Your batch: ${w.b.slugs.join(', ')}.`, {
        label: `content:${w.b.slugs[0]}`,
        schema: { type: 'object', required: ['status'], properties: { status: { type: 'string' }, pr: { type: 'integer' } } },
      }),
)
const newPrs = built
  .map((b, i) => (b && b.pr && b.status === 'opened' ? { pr: b.pr, kind: work[i].kind } : null))
  .filter(Boolean)

phase('Review')
const toReview = [...refixed, ...newPrs]
const reviews = await pipeline(toReview, x => reviewSet(x.pr, x.kind))

phase('Label')
const labeled = await pipeline(
  toReview.map((x, i) => ({ ...x, pair: reviews.at(i) })),
  ({ pr, pair }) =>
    agent(
      `PR #${pr} got these independent reviews: ${JSON.stringify(pair)}.
Post them as one PR comment, formatted as readable markdown (include the rubric table for content PRs).
If every verdict is "pass": remove label needs-fix if present, add label review-passed.
Otherwise: remove review-passed if present, add label needs-fix. If this PR has already been through 3 fix rounds (count prior
reviewer comments), instead add label blocked and comment what a human needs to decide.
Return what you did.`,
      { label: `label:#${pr}`, schema: { type: 'object', required: ['action'], properties: { action: { type: 'string' } } } },
    ),
)

return {
  fixed: refixed.map(x => x.pr),
  opened: newPrs.map(x => x.pr),
  picked_tasks: picked.tasks.map(t => t.id),
  picked_batches: picked.batches.map(b => b.slugs),
  labeled,
}
