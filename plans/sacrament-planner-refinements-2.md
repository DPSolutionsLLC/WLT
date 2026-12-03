# Plan: Sacrament Planner refinements, round 2 (GROUP-06)

**Created:** 2026-11-29
**Type:** feature
**Scope refs:** ITER-066 ITER-065 ITER-061 ITER-062
**Structure:** Unified — one plan, **four commits** (slices `qa` → `qd`). Every item edits the same
imported file, `lib/sacramentPlanner/assets/body.html`, and `qc` and `qd` use what `qb` builds.

## Overview

Four changes the bishopric asked for while using the Sacrament Planner on a phone. They are edits
**H1–H4** to the Planner's own imported code, which CLAUDE.md §9 (ITER-045) says is edited only for
listed, user-requested reasons. This plan is that list. Nothing server-side changes: no migration,
route, RLS, type or bridge change, and **no stored record is rewritten**.

| Slice | Commit | Item | Edit | What the bishopric gets |
|---|---|---|---|---|
| `qa` | 1 | ITER-066 | H1 | Messages buttons readable on a phone; each reference's title and link kept together |
| `qb` | 2 | ITER-065 | H2 | First + last name everywhere, goes-by everywhere, same-name people told apart |
| `qc` | 3 | ITER-061 | H3 | **Place on Sunday** in the person window on Who's Next |
| `qd` | 4 | ITER-062 | H4 | A Planner-made Sunday list with fill summaries and a window showing who is on a Sunday |

ITER-064 (missionaries) is **not** in this plan. H2 leaves one place, `honor()`, where its
"Elder" / "Sister" title will go.

### Decisions

Settled with the user 2026-11-29:

| # | Decision |
|---|---|
| D1 | After Place on Sunday works from the person window, the window **closes**. A refusal keeps it open with the reason shown in it. |
| D2 | In the Sunday list, a Sunday with no speaking slots shows its **meeting type in place of the speaker count**, and any other count with no slots is left out. A Fast Sunday that was given a speaking slot shows both. |
| D3 | The Sunday window lists **every slot with who is in it, each talk's topic beneath its speaker, and the conductor in the heading**. |
| D4 | Two people who would both show as "John Smith": the program prints the **middle initial automatically** ("Brother John R. Smith") until a goes-by is set. |

Planning assumptions (stated so they can be corrected; each follows the scope's suggested default):

| # | Assumption |
|---|---|
| A1 | The **Printed** column on History and Name Review keeps the old paper's exact wording. A row logged from the Sundays tab has no old paper, so its Printed value is the new printed name. |
| A2 | Typing fields (Sundays, History fix, Meetings, swap) and their suggestion lists keep the **full ward-list name**: they are name pickers, and the field's value is the stored identity that `readCard()` reads. On a phone the Sunday row's one-line summary shows the short name. |
| A3 | The CSV export, `data-*` attributes and every stored document keep the ward-list name. |
| A4 | The **goes-by editor stays where it is** (Sundays). Adding it to the person window is not in scope; offer it to the user at review. |
| A5 | Sorting by name stays **by last name** (it sorts on the ward-list name), although the first name now shows first. |
| A6 | A program already sent to the executive secretary must **not** turn into "changed since sent" only because middle names were dropped (Task 5). |
| A7 | **Music** in the summary counts the four hymn roles only. A musical number is listed in the Sunday window but is not a hymn needed. A hymn counts as chosen with a number **or** a title. |
| A8 | **Stake Conference** and **General Conference** show their type plus only counts that have something in them. **Primary Program** shows its type, and speakers only when a speaking slot has something in it; prayers and music still count. Other non-Regular types show their type, then every count that has slots. Reason: a type change other than Fast & Testimony leaves two empty speaking slots behind (GROUP-04 D7), so "has slots" alone would report "Speakers 0/2" for a stake conference. |
| A9 | Goes-by rule unchanged: one word → goes-by + last name; with a space → exactly as typed. |

### Success criteria

- [ ] At 375px all three Messages buttons read in full.
- [ ] A copied speaker message shows each title directly above its own link, no bullets or indent, with a blank line between references, for one person and for several.
- [ ] "Smith, James Robert" reads "James Smith" on Who's Next, Pray About, Calls, Follow Up, Meetings, History, Topics, To Decide and the phone Sunday summary, and "Brother James Smith" on the program. After goes-by "Jim", all of them read "Jim Smith".
- [ ] Two "John Smith"s are distinguishable on every screen and on the program. A search for "james smith", "robert", "jim" or "smith, james" finds James.
- [ ] No stored document changes when the new code first loads, and no previously sent program is marked changed.
- [ ] From a person's window: talk + specific Sunday + Place on Sunday pencils them in with the topic, creates no Pray About card, and closes the window. Every refusal names its reason inside the window. Undo removes the placement.
- [ ] All four Sunday pickers open the Planner's own list with summaries. Tapping a summary opens who is on that Sunday; closing returns to the same scroll position; tapping the Sunday selects it.
- [ ] The list and the Pray About fill line never show different counts, including while a Sunday has unsaved edits.
- [ ] Lint, typecheck, harness typecheck, full suite and production build pass.

## Relevant Files

- `lib/sacramentPlanner/assets/body.html` — modify — every slice.
- `lib/sacramentPlanner/assets/extra.css` — modify — `qa` (Messages buttons), `qb` (full-name line), `qc` (hint line), `qd` (list and window).
- `tests/helpers/plannerSlotRules.ts` — modify — types and `RULE_NAMES` for the new pure functions.
- `tests/lib/sacramentPlanner/slotRules.test.ts` — modify — `callMatches` new argument, `sundaySummary`, `refGroups`.
- `tests/lib/sacramentPlanner/nameRules.test.ts` — create — the name rules.
- `tests/lib/sacramentPlanner/assetEdits.test.ts` — modify — pins for H1–H4. The storage-key count stays **14** (no new keys).
- `testing/scenarios/talks/scenario-107-planner-refinements-2/scenario.md` + `seed.ts` — create (check the number is still free; the highest today is 106).
- `testing/scenarios/manifest.json` — regenerated by `npm run manifest`.
- `CLAUDE.md` — modify — §9 ITER-045 entry (Task 11).
- `plans/sacrament-planner-adapter.md` — modify — its later-edits note points here too.

## Dependencies

- No new libraries. Native `<dialog>` for the Sunday list and window: it gives the top layer (above
  `.overlay` z-index 30 and `.pmodal-bg` 25), focus containment and Escape.
- Reuse, never duplicate: `placeIntoSlots()`, `placeMany()`, `slotFill()`, `isEmptyWork()`,
  `fuSource()` (unsaved edits win), `blankSunday()`, `whenOptions()`, `hymnText()`,
  `conductLabel()`, `unsavedSunday()`, `holdState()`, `write()`, `dis()`, `closePersonModal()`,
  `goesBy()`, the pure-rules block and `tests/helpers/plannerSlotRules.ts`.

## Known Pitfalls (from retro context)

- **sacrament-planner-adapter — "Placeholders change behaviour."** Every render runs before data
  arrives. The name map and the summaries must work with empty `state.sundays`, `goesBy` and `ward`.
- **sacrament-planner-refinements — writing in a loop loses names.** One Sunday document, one write.
  Task 7 keeps the batch function as the only writer.
- **sacrament-planner-refinements — assets are pinned by `assetEdits.test.ts`.** Update deliberately.
- **sacrament-planner-refinements — known cosmetic defect "Open Open":** `peopleLines()` prints "Open"
  and an "Open" chip. Task 10's window must not repeat it; do not change `peopleLines()` beyond names.
- **bishopric-visits (defect 100-D1):** a window's late native `close` event must not shut another
  window. Each `<dialog>` here closes only itself, and nothing listens for another's `close`.
- **Escape:** the document keydown handler (around line 2557) closes the person window / overlay on
  Escape. With a `<dialog>` open it must do nothing, or one press closes two layers.
- **Windows:** a Python edit must open files with `newline=''` (the repo is LF). Run Vitest from
  `C:\`, not `c:\` (every file fails at line one otherwise). Stop `npm run dev` before the full suite.
- Line numbers are as of 2026-11-29 and drift as slices land; find by function name.

## Tasks

### ITER-066 Tasks (slice `qa`, H1)

#### Task 1: References grouped with their links
**File:** `lib/sacramentPlanner/assets/body.html`, `tests/helpers/plannerSlotRules.ts`, `tests/lib/sacramentPlanner/slotRules.test.ts` (modify)
**Action:** Replace the bulleted, indented layout in `followMessage()`.
**Details:**
- Add pure `refGroups(refs)` inside the slot-rules block. For each ref with a `url` or `label`:
  - label and a different url → `` `${label}\n${url}` ``
  - label only, url only, or label equal to url → that one line
  - trim both; skip empties; cope with `refs` undefined. Returns `string[]`.
- In `followMessage()` delete `refLines` and use `refGroups(sl.refs)`:
  - **one person:** `intro + "\n\n" + groups.join("\n\n")`
  - **several people**, inside each block: `"Reference:"` / `"References:"` on its own line, then
    `groups.join("\n\n")` on the next line. Blocks stay separated by `\n\n— — —\n\n`.
- Nothing else in the message changes (greetings, wording, the topic-is-a-suggestion paragraph).
- `claudeFollow()` prompt: replace "then their references as bullets (label, with the link on the next
  line)" with "then their references, each as its title on one line and its link alone on the line
  directly below, with a blank line between references and no bullets or indents", and replace
  "list any references with their links exactly as given" with the same wording, so a message to one
  person gets it too. **Reword** calls `followMessage()`, so it needs nothing.

#### Task 2: Messages buttons that fit
**File:** `lib/sacramentPlanner/assets/extra.css` (modify)
**Action:** Inside `@media (max-width:760px)`, scoped to **`#msgKind` only** (not `.seg`, which other screens share):
```css
#msgKind{display:flex;width:100%}
#msgKind button{flex:1 1 0;min-width:0;box-sizing:border-box;min-height:44px;padding:6px;font-size:12px;line-height:1.25;display:flex;align-items:center;justify-content:center;text-align:center;white-space:normal}
```
Labels are unchanged. It must come after the existing `.seg button{padding:10px 14px}` phone rule.

### ITER-065 Tasks (slice `qb`, H2)

#### Task 3: Pure name rules
**File:** `lib/sacramentPlanner/assets/body.html` (modify), `tests/helpers/plannerSlotRules.ts` (modify), `tests/lib/sacramentPlanner/nameRules.test.ts` (create)
**Action:** Add to the existing slot-rules block (same markers; no `state`, DOM or `TODAY`).
**Details:**
- `turnedName(key)` → "First Middle Last" (what `firstLast` does; `firstLast` itself sits outside the
  block and stays). `callMatches` should use it instead of its private `turned`.
- `plainName(key, goesBy)`:
  - goes-by with a space → the goes-by
  - one-word goes-by → `goesBy + " " + last` (last = text before the comma; no comma → goes-by alone)
  - no goes-by, no comma → the key as typed (an added person, or imported text)
  - no goes-by → first word of the given names + " " + last
- `middleInitial(key)` → initial of the first given name after the first word, skipping
  `/^(jr|sr|ii|iii|iv)\.?$/i`; "" when there is none.
- `nameMap(people)` with `people: {name, goesBy}[]` → `{[key]: {shown, printed}}`:
  1. Start with `plainName` for both.
  2. Group case-insensitively by that value. In a group of two or more:
     - **without** a goes-by: use `First M. Last` when there is a middle initial. If two members
       still match, use `turnedName` for them. With no middle name, leave the plain name.
     - **with** a goes-by: `printed` stays as the bishopric set it.
  3. Any `shown` values still equal: append `` ` (${turnedName})` `` to each, or the key itself when
     that is also equal, so screens are always distinguishable. `printed` never gets a parenthesis.
- Use `Object.create(null)` or a `Map` so a typed name can never hit a prototype key.
- Never key on the shown name anywhere; it is display text only.

#### Task 4: One name source for every screen
**File:** `lib/sacramentPlanner/assets/body.html`, `extra.css` (modify)
**Action:** Build the map once per render and read it through helpers beside `goesBy`.
**Details:**
- `names:{}` in the initial state. In `renderAll()`, **before** `C = computed()`:
  `state.names = nameMap(allPeople().map(p => ({name: p.name, goesBy: goesBy(p.name)})));`
- `shownName(n)` → `state.names[n]?.shown ?? plainName(n, goesBy(n))`; `printedName(n)` the same with
  `printed`. Both return "" for an empty name.
- Delete `callName`. `honor()` uses `printedName` (title logic otherwise untouched; add nothing for
  missionaries).
- `nameHit(n, q)` → true when `q` (already lower-cased) is empty or is contained in any of: the key,
  `firstLast(n)`, `shownName(n)`, `goesBy(n)`, each lower-cased. **Required, not a nicety:** Who's Next
  searches the ward-list key today, so "james smith", the name now on screen, would find nobody.
- After a goes-by save, the `gbysave` handler sets `state.goesBy` locally and the realtime snapshot then
  fires `renderAll()`, which rebuilds the map. Also rebuild the map in that handler and call
  `fillSummaries($("planList"))`, so kept (dirty) cards are right at once.
- Replace **displayed** names. Find them with
  `grep -n 'firstLast(\|esc(p\.name)\|esc(c\.name)\|esc(d\.name)\|esc(h\.name)\|esc(f\.person)\|\${n} \|\${c\.name}\|x\.counted'`:

| Where | Change |
|---|---|
| `renderDue` name cell, aria-labels, pending-deferral text; `personModal` header and aria-label | `shownName` |
| `renderPray` card name and aria, `renderMonthView` title, `peopleLines`, `nearHtml` | `shownName` |
| Toasts and write messages that name a person (add, place, defer, hold, flag, release, swap, accept, `placeMany` skip text, `saveGoesBy`, `COLL_WORD.deferrals`) | `shownName` |
| `rowSummary` (phone Sunday row) | `shownName` |
| `slotRow` and `renderCalls` decline / taken-off lines, `pastLine`, `callRecords`, `readOnlyCallRow`, the Calls row name, the "Swap ___ out" heading | `shownName` |
| `renderFollow`, `renderAsk`: the row name, `contactCard`, the "isn't marked accepted" line | `shownName`; **drop** the "(goes by …)" suffix, which the name now carries |
| `renderTopics` speakers | `shownName` |
| `renderDecide`, `renderHolds` | `shownName` |
| `renderHistory` person cell, `renderReview` auto and counted cells, `renderMeetings` names, `meetEditor` "Was / Program had", `openProgram` person | `shownName`. Vacant rows can hold printed text rather than a key; `plainName` returns text without a comma unchanged, so this is safe |
| `renderPeople` both tables | `shownName`, with the ward-list name beneath in `.dim` **when it differs** (`.fullname` in extra.css), so a missing goes-by is easy to spot |
| `computed()` `printed:` for logged rows | `printedName(e.person)` (A1) |

- **Keep unchanged:** `#peopleList` options, every `<input>` value, `suggestions` buttons, `swapPanel`
  option buttons (pickers, A2); `data-*`; `hash()` ids; `lookupPerson()` (it must keep matching full
  names); `saveGoesBy`'s comparison with the first word; `gbyForm`'s placeholder; `fnameOf`;
  `conductLabel`; the CSV export; the `.contact .name` → `openPhoneSheet` path (text without a comma
  passes through `firstLast` unchanged).
- Searches switch to `nameHit`: Who's Next, History (`f.person` half), Name Review (`x.counted` half),
  Meetings (add `shownName` and `firstLast` of each person to the searched text), and Calls' past view.
  For the last, `callMatches(slot, query, also)` gains an optional `also: (name) => string[]` (default
  `() => []`) whose strings are searched too; pass `n => [shownName(n), goesBy(n)]`.

#### Task 5: A sent program is not "changed" by this release
**File:** `lib/sacramentPlanner/assets/body.html` (modify)
**Action:** `msgSig("exec", s)` is the printed text, so dropping middle names would mark every sent program "⚠ changed since sent".
**Details:**
- `programLines(s, titled = honor)` takes the naming function.
- `legacyHonor(name)` = the old rule exactly: the old `callName` with the Brother/Sister logic. Put it
  above `msgSig` with a comment saying **why** it exists (signatures stored before 2026-11-29).
- `msgSig(kind, s, titled)` passes it through. In `msgState`:
  `changed: sent.sig !== msgSig(kind, s) && sent.sig !== msgSig(kind, s, legacyHonor)`.
  For `kind === "music"` the two are identical, so behaviour is unchanged.
- `markMsgSent` always stores the new signature. Do not pass `programLines` directly to `map`, which
  would hand it an index as `titled`.

### ITER-061 Tasks (slice `qc`, H3)

#### Task 6: Remember what is typed in the person window
**File:** `lib/sacramentPlanner/assets/body.html` (modify)
**Action:** `renderDue()` rebuilds the window on every realtime update. Only a focused input protects it today, so after a choice made from a button (Task 10) an update would reset the Sunday, kind and topic.
**Details:**
- `state.personDraft = null | {name, kind, when, topic, note}`. In `renderDue`, for the open person use
  the draft when `draft.name === p.name`, else `{kind:"talk", when: defaultWhen(), topic:"", note:""}`.
- The form renders from it: `selected` on the kind option, `whenOptions(draft.when)`,
  `value="${esc(draft.topic)}"`.
- In the document `input` / `change` handlers, a `[data-pkind]`, `[data-pwhen]` or `[data-ptopic]` change
  updates the draft and clears `note`. Update the Place button and hint in place with
  `renderPersonPlace(box)` rather than re-rendering.
- Reset to null in `closePersonModal()`, when another person is opened or the inline row is closed, and
  after a successful add or place.

#### Task 7: One placement writer
**File:** `lib/sacramentPlanner/assets/body.html` (modify)
**Action:** Split `placeMany` so the person window can use it without touching the tick-box panel.
**Details:**
- `async function placeOnSunday(names, kind, date, topic)` holds the current body up to and including the
  write. It returns `{placed, skipped, why}`: `placed: []` with `why` set for a whole-batch refusal
  (unsaved edits, agenda history), and after a failed write `placed: []` with
  `why: "Couldn't save. Try again."`. It keeps showing today's toasts.
- `placeMany` calls it, then does what it does today: clear placed names from `state.selected`, clear
  `bulkTopic` when nothing was skipped, `renderDue()`. **The person window must not clear `bulkTopic` or
  untick anybody.**
- `assetEdits.test.ts` pins `placeIntoSlots(` and `"warn"` inside `placeMany`; move those pins to
  `placeOnSunday`, and pin that `placeMany` calls `placeOnSunday(`.

#### Task 8: The button
**File:** `lib/sacramentPlanner/assets/body.html`, `extra.css` (modify)
**Action:** Add **Place on Sunday** to `prayForm` in `renderDue`, directly after Add to Pray About.
**Details:**
- `<button class="btn small" data-placeperson="${esc(p.name)}">Place on Sunday</button>`, disabled when
  `!state.canWrite` or `when` is not `d:…`.
- A visible hint line, `<p class="note placehint">`, shown only while it is disabled for that reason:
  **"Pick one Sunday under When to place them directly."** A phone never shows a tooltip. When the draft
  has a `note`, the line shows that instead, with `role="alert"`.
- On a phone the two buttons share one row: wrap them in `<span class="placebtns">`
  (`display:flex;gap:8px`, each button `flex:1 1 0;min-height:44px`). The `.dact > *` phone rules make the
  wrapper, not each button, full width. Record and Defer then move down by the hint line at most.
- Handlers read the form with `t.closest(".dact")`; keep both buttons and the hint inside it.
- Click: `needMe()`, then `const r = await placeOnSunday([n], kind, date, topic)`.
  - `r.placed.length` → clear the draft and close exactly as `data-consider1` does (person window or
    inline row). (D1)
  - otherwise → `draft.note = r.why ||` the skip reason as a sentence ("Already on Jan 10.", "Both prayers
    are filled on Jan 10.", "No open speaking slot on Jan 10. Add one on the Sunday first.", "On the
    do-not-ask list."), update the hint in place, and leave the window open.
- A person on the do-not-ask list has no form at all today (`prayForm` is ""), and stays so.

### ITER-062 Tasks (slice `qd`, H4)

#### Task 9: Pure summary rule
**File:** `lib/sacramentPlanner/assets/body.html`, `tests/helpers/plannerSlotRules.ts`, `slotRules.test.ts` (modify)
**Action:** Add `sundaySummary(type, slots)` to the rules block, returning `{label, counts}`: `label` is the type text or "", `counts` an ordered array of `{what, filled, total}`.
**Details:**
- Speakers and prayers come from `slotFill` (the fill line's own rule). Music counts hymn roles
  (`/ Hymn$/.test(role)`; the block may not use `HYMN_ROLES`), filled when `number` or `title` is
  non-blank.
- Type label: "" for Regular, "Fast Sunday" for "Fast & Testimony", otherwise the type itself.
- Which counts appear (A8):

| Type | Speakers | Prayers | Music |
|---|---|---|---|
| Regular, Fast, Musical / Christmas, Ward Conference, Special | total > 0 | total > 0 | total > 0 |
| Primary Program | some talk slot is not `isEmptyWork` | total > 0 | total > 0 |
| Stake Conference, General Conference | some talk slot is not `isEmptyWork` | filled > 0 | filled > 0 |

- A Regular Sunday with no speaking slots gets the label "No speakers", so its row is never unexplained.
- `summaryText(summary)` joins with " · ": the label, then `Speakers 2/3`, `Prayers 1/2`, `Music 0/4`.

#### Task 10: The list, the window, and wiring four pickers
**File:** `lib/sacramentPlanner/assets/body.html`, `extra.css` (modify)
**Action:** Replace the phone's built-in list without replacing how values are read.
**Details:**
- **Keep the four `<select>`s as the value holders, hidden.** Every existing `.value` read and `change`
  handler keeps working. Beside each, a button:
  `<button type="button" class="btn whenbtn" data-whenpick="${selector}" aria-haspopup="dialog">label ▾</button>`,
  where `label` is the selected option's text.
  - `#bulkWhen` (markup near line 56). Refresh its button label in `renderBulk()`. The surrounding
    `<label class="field">` must become a `<div class="field">`, or a tap on the label re-triggers the button.
  - `[data-pwhen]` in the person window, selector `#p-due [data-pwhen], #personModal [data-pwhen]`.
  - `[data-cwhen]` and `[data-placedate]`, scoped by `[data-cid="…"]`.
  - The button is disabled when the select has no options. Read-only viewers may open the list.
- Two `<dialog>`s in the static HTML beside `#overlay`: `#whenDlg` and `#sunDlg`, each with
  `aria-labelledby`.
- `openWhenPick(selector)` builds rows **from the select's own optgroups and options**, so all four use
  one renderer:
  - group heading = optgroup label ("January 2027 · Mark Andersen"). `[data-placedate]` has no optgroup
    and gets one heading, its month.
  - an `m:` option → one full-width button, no summary.
  - a `d:YYYY-MM-DD` or bare date → a row of **two sibling buttons** (never nested): the date
    (`data-whenset`, `aria-pressed` on the current one) and the summary (`data-sunpeek="date"`,
    `aria-label="Who is on Jan 10: Speakers 2 of 3, Prayers 1 of 2, Music 0 of 4"`). Both 44px high; the
    summary is 12.5px `.dim` and may wrap to two lines at 375px rather than overflow.
  - a `DATA.meetings` date shows "In the agenda history" instead of a summary.
- **Slots come from `slotsNow(date)`** = `fuSource(date) || blankSunday(date)`: unsaved edits on the
  Sundays tab win. **`fillWords()` and `openSlotPeople()` must use it too**, or the list and the fill line
  disagree while a card is dirty. `renderMonthView` already refuses a dirty Sunday; leave it. A dirty
  Sunday's row adds "unsaved" in `.dim`. Pray About's fill line must refresh when a card becomes dirty or
  is discarded: it re-renders on tab open, so call `renderPray()` in `openTab("pray")`.
- Choosing: look the select up again by selector (the page may have re-rendered). Missing → toast
  "That list changed. Open it again." and close. Found → set `.value`, dispatch
  `new Event("change", {bubbles:true})`, refresh the button label, close, focus the button. A
  `[data-cwhen]` change is still saved only by **Save changes**, as today.
- `openSunPeek(date)` fills `#sunDlg` and opens it on top with `showModal()`: heading `Jan 10, 2027`; a
  second line `${conductLabel(s.conducting || ownerOf(date))} conducting · ${type}` (omit the conductor
  when there is none); then one row per slot in the Sunday's own order, skipping markers. People:
  `shownName` + status chip, or "Open" with **no second "Open" chip**; topic beneath the speaker. Hymns:
  `hymnText(sl)` or "Open". Musical number: performer and title. One button: **Close**. Read-only.
- Closing `#sunDlg` leaves `#whenDlg` untouched, so its scroll position is kept. Both close on Escape
  (native), on a backdrop click, and by their own Close button, and each closes only itself.
- `renderAll()` ends with `refreshWhenPick()`: if `#whenDlg` is open, rebuild its rows keeping `scrollTop`
  **and focus** (remember the focused row's date and kind); if `#sunDlg` is open, refill it.
- Escape: first line of the document keydown handler,
  `if (e.key === "Escape" && document.querySelector("dialog[open]")) return;`
- A toast raised while a dialog is open would sit under the top layer, so close the dialog before toasting.
- CSS: `dialog.whenpop` max-height 80dvh, its list `overflow:auto;overscroll-behavior:contain`;
  bottom-sheet styling under 760px like `.modal`; `::backdrop` like `.overlay`. Theme tokens only, so light
  and dark both work. `body:has(dialog[open]){overflow:hidden}`.

### Task 11: Records
**Files:** `CLAUDE.md`, `plans/sacrament-planner-adapter.md` (modify)
**Details:** In §9's ITER-045 entry, after the GROUP-04 sentence: H1–H4 are listed in this plan;
**a person's stored key is the ward-list name, and only `shownName()` / `printedName()` decide what is
displayed**; and **a Sunday picker is a hidden select plus the one list in `openWhenPick()`, whose counts
come from `slotsNow()` like the fill line's**. SPEC.md and FEATURES.md do not describe Planner screens.

## Testing Strategy

- `tests/lib/sacramentPlanner/nameRules.test.ts` (create), over the real block from body.html:
  - middle dropped; no comma unchanged; one-word goes-by; goes-by with a space; goes-by on a name with no comma
  - two John Smiths → initials; same initial → full middle names; one with no middle name keeps the plain name and the other gets an initial; suffix "Jr." never read as a middle initial
  - a goes-by that collides: `printed` untouched, `shown` distinguishable
  - every `shown` unique over a list that includes every kind of collision; case-insensitive grouping; empty list
  - a goes-by on one of the two removes the initial from the other
- `slotRules.test.ts`: `refGroups` (label+url, label only, url only, equal, blank, whitespace, undefined);
  `sundaySummary` for every type in Task 9's table, a Fast Sunday with a slot added, a Regular with none,
  a hymn with only a title, a musical number not counted; `callMatches` with `also`, and without it unchanged.
- `assetEdits.test.ts`: H1 (`followMessage` calls `refGroups(`; `#msgKind button` in extra.css);
  H2 (`renderAll` sets `state.names` before `C = computed()`; `honor` uses `printedName`; no `callName`;
  `msgState` mentions `legacyHonor`); H3 (`placeOnSunday` pins, `data-placeperson`, `state.personDraft`);
  H4 (`fillWords` uses `slotsNow(`; the Escape guard precedes the person-window check; `id="whenDlg"`;
  all four selects have a `data-whenpick` button).
  **Prove each new pin able to fail** by breaking the source once before believing it.
- The Planner cannot be rendered in a component test, so the walk is the real check of the wiring.

## Test Scenarios (Harness)

### Scenario 107: Planner refinements, round 2
**Tags:** sacrament, planner, phone, full
**Purpose:** Same-name people, a goes-by, a partly filled Sunday, references and an already sent program are
all slow to make by hand, and no component test renders the Planner. Copy scenario 096's date helpers and
fixture shape; every name fake.
**Seed data summary:**
- Ward, all modules released; `bishop` and `counselor`; bishopric and rotation settings as in 096
- Members — "Smith, James Robert" (adult man with a phone), "Smith, John Robert", "Smith, John Alan" (both adult), "Lee, Mary Ann" with goes-by "Mary Ann Lee", "Park, Amy Jo", four others; "Reed, Owen Paul" on Do Not Ask
- S1 (Regular) — James on a talk, accepted, topic, three references (label + link, link only, label only); John Robert and John Alan on talks; one prayer filled; one hymn with a number
- S2 (Regular) — one open talk, both prayers open
- S3 — Fast & Testimony, no speaking slots; S4 — Stake Conference with default empty slots
- S1's `msgSent.exec.sig` computed with the **old** naming (middle names), so it must read "sent", not "changed"
- A Pray About talk card for Amy on S2 and a month card; a logged past Sunday in the last 60 days with James
**Tester action:** At 375px and desktop, light and dark: open Messages; write follow-ups to one and to three
people; read names on every tab; set "Jim"; search; place Amy from her window (specific Sunday, month, already
there, unsaved S2, full Sunday); open all four pickers; peek at Sundays; edit S2 unsaved and compare.
**Verification checklist:**
- [ ] All three Messages buttons read in full at 375px
- [ ] Each reference's title sits directly above its link, with a blank line between references, for one person and for several
- [ ] James reads "James Smith" on every tab and "Brother James Smith" on the program; after "Jim" is saved all read "Jim Smith" without a reload
- [ ] The two Johns show initials on every screen and on the program
- [ ] "james smith", "robert", "jim" and "smith, james" each find James on Who's Next
- [ ] S1's executive-secretary chip still reads "sent" on first load, and `planner_documents` is unchanged by opening the page
- [ ] Place on Sunday is greyed with a visible reason on "Any Sunday", and works with a specific Sunday: the window closes, the slot is tentative with the topic, and no `considers` document was created (read back)
- [ ] Each refusal shows its reason in the window and writes nothing; one Undo removes a placement
- [ ] All four pickers show Regular, Fast Sunday and Stake Conference rows as agreed; month rows have no summary
- [ ] Tapping a summary shows slots, topics and conductor; closing returns to the same scroll position; Escape closes one layer at a time
- [ ] With unsaved edits on S2 the list and the fill line show the same counts
- [ ] A counselor's save while the bishop has the picker open updates the counts without losing scroll, and does not reset the bishop's half-filled person window
- [ ] No horizontal overflow at 375px, in light and in dark

**Needs the user:** paste a copied speaker message into a real text on iPhone and Android (link previews
differ), and use the new Sunday list on a real phone.

## Validation Commands

```bash
# Linting
npm run lint

# Type checking
npm run typecheck
npm run harness:typecheck

# Tests (from C:\Claude\WardLeadershipTools, no dev server running)
npx vitest run tests/lib/sacramentPlanner
npm test

# Production build
npm run build

# Scenario manifest
npm run manifest
```

## Integration Notes

- Display only: no stored document is rewritten, and the goes-by collection is read as it is.
- A new person on the ward list can give an existing person an initial ("John R. Smith"). If that Sunday's
  program was already sent, it will correctly read "changed since sent".
- The Planner still has no pipelines: nothing here reaches To Do, music, the programme or speaking history.
- ITER-064 puts "Elder" / "Sister" in `honor()` and units in `nameMap`'s input. ITER-068 (clear buttons) will
  touch the same inputs; nothing here blocks it.
- Rule 12: all of this renders only in the browser.
- Commit order `qa`, `qb`, `qc`, `qd`; each is shippable alone. The user commits.
