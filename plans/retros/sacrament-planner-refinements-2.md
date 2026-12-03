---
id: sacrament-planner-refinements-2
type: feature
iter: [ITER-066, ITER-065, ITER-061, ITER-062]
commits: ["ccc83ca", "7acb162", "e043785", "50f62c8"]
date: 2026-12-02
files:
  - lib/sacramentPlanner/assets/body.html
  - lib/sacramentPlanner/assets/extra.css
  - tests/helpers/plannerSlotRules.ts
  - CLAUDE.md
  - plans/sacrament-planner-adapter.md
related: [sacrament-planner-refinements, sacrament-planner-adapter]
---

## What was done
GROUP-06, edits H1–H4 to the Planner's imported code. H1: the Messages buttons wrap evenly on a
phone, and each reference's title stays directly above its link in a follow-up. H2: a person's
stored key stays the ward-list name, and `shownName()` / `printedName()` alone decide what is
displayed (first + last name, goes-by, initials for same-name people). H3: a person can be placed on a
Sunday from their own window. H4: one Planner-made Sunday list, with fill counts drawn from
`slotsNow()`, replaces all four Sunday selects. Nothing server-side changed.

## Key decisions
- A display name is never a key. Typing fields and the CSV keep the ward-list name, so no stored
  record is rewritten. A program sent before this release is compared under the old honorific, so it
  is not flagged as changed.
- The list, the fill line and the people window all read `slotsNow(date)`, so unsaved edits show the
  same counts everywhere.
- The walk (scenario 107) found defect 107-D1: the search never tried plain first + last, so
  "james smith" missed someone who goes by Jim, and "john smith" missed both Johns. The naming rules
  were tested and the search was not. `nameHit` now includes `plainName(key, "")`. Lesson: test a
  search against what a person types, not only against the names the code produces.
- At the user's review, a refused placement became an amber box (`.placehint.refused`) distinct from
  the grey hint.

## Still open
- The user has not yet tested hands-on; scenario 107 was walked by Claude.
- Not yet decided: a full-width When button in the selection panel on a phone, and initials for the
  two Johns in a follow-up greeting and headings.
- Seen during the walk, not changed: a Stake Conference Sunday with empty slots accepts a placement;
  a reference with a title but no link shows as a bare comma in a folded Sunday's summary (this code
  predates the work).
