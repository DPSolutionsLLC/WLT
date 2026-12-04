---
id: sacrament-planner-missionaries
type: feature
iter: [ITER-064]
commits: ["7724bd7"]
date: 2026-12-03
files:
  - lib/sacramentPlanner/assets/body.html
  - lib/sacramentPlanner/assets/extra.css
  - tests/helpers/plannerSlotRules.ts
  - testing/infrastructure/walkPlanner.ts
  - CLAUDE.md
  - plans/sacrament-planner-adapter.md
related: [sacrament-planner-refinements-2, sacrament-planner-refinements, sacrament-planner-adapter]
---

## What was done
Edit H5 to the Planner's imported code: full-time missionaries are people records with
`missionary: true`, keyed "Elder Park" / "Sister Kim". They are added, re-activated, given an area
and marked inactive on a new Missionaries section of People & bishopric, never deleted. Active ones
are picked like anyone else. Companions (same area) sit together on Who's Next and are offered
alongside each other when placing or selecting. One shared missionary phone lives on
`settings/contacts`. The program and messages print "Elder X" / "Sister X". No route, schema or
migration changed.

## Key decisions
- **`everyone()` vs `allPeople()`:** history, the program and greetings read everyone the Planner
  has ever known; pickers and Who's Next read only who can be picked now. An inactive missionary
  already saved on a Sunday still saves there; a newly typed one is refused with a sentence.
- **Every save of `settings/contacts` spreads the current document first.** The existing Message
  recipients form wrote the document wholesale and would have erased the missionary phone (A5).
- **Do Not Ask refuses a missionary** before anything is written; inactive is their equivalent.
- **The walk found 109-D1:** Make active from the add form overwrote the stored area with an empty
  Area box. That matched the plan's wording, but the user decided an empty box keeps the stored area.
  Fixed, pinned and re-walked.
- The walk used a new read-back helper, `testing/infrastructure/walkPlanner.ts` (service role,
  `planner_documents` by collection), which future Planner walks can reuse.
