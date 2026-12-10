# Task: free workers in the HUD's terms, Transport popup, banner polish (2026-12-10)

Owner comment on the preview ("it says can't train workers no free but I can see there is 1 free in the right menu") and
owner feedback the same morning. FR-1084 to FR-1089. Ids FR-1078 to FR-1083 were taken by a parallel branch
(`claude/project-thread-emw264`) fixing the same comment; this task renumbered.

Cause: the HUD shows free labour points; `freeWorkersOf` (FR-200) frees a worker only when his whole labour is free
(trained 2, expert 4). The rule is unchanged; the refusals, the cost lists and the recipes now show the labour.

| Check | Result |
|---|---|
| New tests `tests/ui/freeWorkerText.test.tsx` | 9 passed |
| Re-recorded | armouryDialog (cost lists end with Labour; "No trained worker"), capitalDialog ("No expert worker"), unitGridSchools (Labour input), transportPopup (figures in the banner) |
