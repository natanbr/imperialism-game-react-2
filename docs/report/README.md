# Progress page

`index.html` renders `roadmap.json` (schema 4, since 2026-12-03). Published as the roadmap artifact; republish both files
together after each change, with `differences.json` and the pictures in `shots/`.

`shots.mjs` takes the marked pictures of our game for the Differences tab again: start the app, then
`node docs/report/shots.mjs http://localhost:3000`, or with group names for some of them. Look at each new picture: some marks are
fixed positions and move when a screen changes.

- `screens[]`: one per game screen; `built[]` lists finished features with the estimated hours they took.
- `groups[]`: execution order A, B, C… Tasks inside one letter run in parallel worktrees.
- `tasks[]`: `id` (A1, A2…), `labels` (feature, sub-feature), `title` (short), `screen`, `status`
  (todo, doing, done, blocked = waiting on the owner, parked), `currently`, `expected`, `changes[]`, `notes`, optional
  `decision` (a `decisions[].id`), `bugs[]`, and either `hours` or `subtasks[]` (`id`, `title`, `hours`, `status`).
- `decisions[]`: owner questions with `screen`, `now`, `expected`, `options[]` (`label`, `text`, `pros`, `cons`),
  `suggestion` (starts with the recommended option's label), `objection`, `task`.
- `bugs[]`: `source` user (owner play-tests) or ai, `status` open or fixed, `hours`, `fixWhen`, optional `task`.

Since 2026-12-25: `phase` (1, 2 or "later") on tasks and screens; `checks` holds the two counted figures from
`phase1-evaluation-2026-12-25.md` (update them when a check changes); status `off` means built but off in new games.

Work time is the third figure: built hours / (built + hours left). An open bug linked to a task counts inside the task's
estimate. When a task lands, set it (or its subtasks) to `done`; the page moves the hours into "built".

The schema-3 page (audit findings, history, Q-cards Q1 to Q148) is in `archive/`.
