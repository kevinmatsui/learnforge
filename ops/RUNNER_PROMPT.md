# Scheduled-task prompt (reference copy — the live one is in the claude.ai scheduled task)

Work autonomously; nobody is watching, so don't ask questions.

1. Attach and clone the repo (add_repo kevinmatsui/learnforge with push access, clone it, register it).
   Read CLAUDE.md, README.md, SPEC.md, docs/DESIGN.md, docs/CONTENT_SCHEMA.md and ops/autonomy.yaml.
2. If ops/PAUSE exists on origin/main, stop immediately and reply only "Paused."
3. Single-runner lock: if an open issue titled "autorunner-lock" exists and was updated less than 90 minutes ago, another run
   is working — reply only "Already running." and stop. Otherwise create or reopen it, and comment on it at the start of every round.
4. Work in rounds, back to back, for as long as this run lasts:
   - Run /build-next. If the Workflow tool or that command isn't available, do the same steps directly, following
     .claude/workflows/build-next.js and the roles in .claude/agents/ (builder, curriculum-author, reviewer, fixer).
   - Before each new round, re-check ops/PAUSE on origin/main and stop if it exists.
   - If a round picks nothing and fixes nothing but PRs are waiting on CI or auto-merge, wait about 10 minutes and check again
     (up to 3 times) before stopping.
   - Stop when nothing can move without Net, when all app tasks are done AND every catalog topic has a folder on main,
     or when ops/autonomy.yaml caps are reached.
5. Follow every CLAUDE.md hard rule: never push to main, never merge, never call live AI APIs from tests, never read .env files.
6. If you run out of usage mid-task, that's fine: work is saved in branches and PRs and the next wake-up continues it.
7. At the end, close the autorunner-lock issue and finish with a short report: app tasks picked, content topics written,
   PRs opened / fixed / blocked (and exactly what each blocked one needs from Net), catalog progress (done/total).
   Only send a push-notification-worthy report if something is blocked, auto-merge appears not to be working
   (review-passed PRs piling up unmerged), or a milestone was reached (A10, A16, A26, A34, or every 25 topics done).
