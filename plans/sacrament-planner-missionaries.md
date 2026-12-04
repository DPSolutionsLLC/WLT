# Plan: Missionaries in the Sacrament Planner

**Created:** 2026-12-03
**Type:** feature
**Scope refs:** ITER-064

## Overview

The bishopric records the ward's full-time missionaries in the Sacrament Planner. They can then
pick missionaries for talks and prayers like anyone else, see them on Who's Next, message them on
one shared phone number, and print them as **Elder** or **Sister** on the program.

This is a deliberate, user-requested edit (**H5**) to the Planner's imported code
(`lib/sacramentPlanner/assets/`), the same kind as GROUP-04 (G1–G5) and GROUP-06 (H1–H4).

### The model changed at planning, so the scope's "missionary unit" is NOT built

Decided with the user 2026-12-03, **replacing** the scope's companionship-unit model (fixed unit
numbers, slots whose names are swapped at transfers, unit-level ranking):

| # | Decision |
|---|---|
| D1 | Missionaries are **individuals**, added to a **Missionaries** list on People & bishopric as they arrive. Each has a title (**Elder** or **Sister**) and a name. |
| D2 | When a missionary leaves they are marked **inactive**, never deleted. A missionary who comes back is marked **active again** and is still the same person with the same history. |
| D3 | **Only active missionaries** appear on Who's Next and in every name picker. Inactive ones appear **only on People & bishopric**. Their past talks and prayers stay in History under their name. |
| D4 | Who's Next ranks **each missionary on their own** last talk / last prayer, like any person. Companions are **grouped visually**: they sit next to each other, and picking one offers to add the other. |
| D5 | **One phone number** for all missionaries, stored in the Missionaries section and editable there. Every ask, message and follow-up to any missionary uses it. |
| D6 | Missionaries can be flagged (★) and deferred like anyone else. **Do Not Ask does not apply** to them. |
| D7 | The program prints **"Elder Smith"** / **"Sister Kim"**, never "Brother" / "Sister" from gender and age. |

The scope's "a unit keeps its last-spoke date across a transfer" is **dropped by D1/D4**. A new
missionary starts at "never" and ranks near the top, which is honest: they have never spoken.

### Planning assumptions (stated so they can be corrected at review)

| # | Assumption |
|---|---|
| A1 | **Storage is the existing `people` collection** (Added people), with extra fields: `{name, missionary:true, title, last, first, area, active}`. The server's check on `people` only requires `name` and keeps every other field (`documentSchemas.ts`, loose object), so **no server change, migration, route, RLS or bridge change** is needed, and practice mode works because it already layers `people`. |
| A2 | A missionary's **stored key** is `"${title} ${last}"` (for example `"Sister Kim"`). Missionaries go by their last name, so the key is what is shown and printed. If that key is taken by an *earlier, different* missionary, the form asks for a first name and the key becomes `"${title} ${last} (${first})"`. Only the screens show the part in brackets; the program and messages always print `"${title} ${last}"`. |
| A3 | Adding a title and name that an **inactive** missionary already has offers to make them active again. It never creates a second record (D2). |
| A4 | **Companions:** each missionary has an optional **Area** (free text, for example "North"). Active missionaries with the same area (compared case-insensitively and trimmed) are companions. A blank area counts as one shared group, so a ward with one companionship never has to type an area. |
| A5 | The phone is stored as `missionaryPhone` on the existing `settings/contacts` document. That document already allows any extra field. The Message recipients save currently **rebuilds** the document from its six fields and would delete `missionaryPhone`, so it must spread the current contacts first (Task 3). |
| A6 | A missionary's age is unknown (`null`), so they count as adults in the age filters and are left out of the Youth band, the same as an added person without an age. |
| A7 | **"missionary"** typed into Who's Next search, or into a typing field's suggestion list, finds every active missionary. Their area is searchable too. |
| A8 | Existing **Added people** who are really missionaries, and old history rows that printed "Elder X", are **not converted or matched** by this work. History matching for old rows stays as it is (Name Review). Mention this to the user at review. |
| A9 | The companion offer appears in **two places**: the person form (Who's Next window or inline row), and the selection panel when one missionary is ticked. A name typed straight into a Sunday slot on the Sundays tab gets **no offer**, because that field is a picker and a pop-up there would interrupt typing. |

### Success criteria

- [ ] On People & bishopric, the bishopric adds "Sister Kim" and "Sister Lee" (area blank), sets the missionary phone once, and both appear on Who's Next and in every picker.
- [ ] Marking Sister Lee inactive removes her from Who's Next and the pickers, keeps her on People & bishopric (dimmed, with **Make active**), and keeps her past talks in History.
- [ ] Adding "Sister Lee" again offers to make the inactive one active. Accepting it restores the same record with her history intact.
- [ ] On Who's Next, Sister Kim and Sister Lee sit next to each other, wherever the more overdue of them ranks, with a "Missionary" chip and an "with Sister Lee" line.
- [ ] From Sister Kim's window, ticking "Add Sister Lee as well" and pressing **Place on Sunday** fills two open speaking slots in one save and one Undo. With only one open slot, the usual skip / add-a-slot behaviour applies to the second missionary.
- [ ] The program prints "Sister Kim" and "Sister Lee". Asks and follow-ups greet "Sister Kim", not "Sister", and the contact card shows the missionary phone.
- [ ] Do Not Ask refuses a missionary with a sentence, and the person window shows no hold control for one.
- [ ] Saving Message recipients does not erase the missionary phone.
- [ ] No stored document changes on first load, and no previously sent program reads "changed since sent".
- [ ] Lint, typecheck, harness typecheck, the full suite and the production build pass.

## Relevant Files

- `lib/sacramentPlanner/assets/body.html` — modify. All the work (Tasks 1–8).
- `lib/sacramentPlanner/assets/extra.css` — modify. The Missionaries section, the chip, the companion line and the inactive rows.
- `tests/helpers/plannerSlotRules.ts` — modify. Types and `RULE_NAMES` for the new pure functions.
- `tests/lib/sacramentPlanner/missionaryRules.test.ts` — create. The pure rules.
- `tests/lib/sacramentPlanner/assetEdits.test.ts` — modify. H5 pins. The storage-key count stays **14** (no new keys).
- `testing/scenarios/talks/scenario-109-planner-missionaries/scenario.md` and `seed.ts` — create. Check the number is still free; the highest today is 108.
- `testing/scenarios/manifest.json` — regenerated by `npm run manifest`.
- `CLAUDE.md` — modify. The §9 ITER-045 entry (Task 9).
- `plans/sacrament-planner-adapter.md` — modify. Its later-edits note points here too.

**Not touched (state this in the retro):** `lib/sacramentPlanner/collections.ts`,
`documentSchemas.ts`, `bridge.ts`, every route, every migration, `types/*`. If execution finds any of
these must change, **stop and flag it**. That would mean A1 was wrong, and it changes the deploy
order.

## Dependencies

- No new libraries.
- Reuse, never duplicate:
  - `allPeople()`, `personByName()`, `rebuildNames()` / `nameMap()`, `shownName()` / `printedName()`, `nameHit()`
  - `honor()`, `legacyHonor()`, `fnameOf()`
  - `placeOnSunday()` (the one placement writer), `personForm()` / `draftFor()` / `renderPersonPlace()`
  - `renderBulk()`, `contacts()`, `write()`, `hash()`, `dis()`, `needMe()`, `toast()`
  - the pure slot-rules block and `tests/helpers/plannerSlotRules.ts`

## Known Pitfalls (from retro context)

- **sacrament-planner-adapter: every render runs before data arrives.** The missionary helpers must work with an empty `state.added` and a null `state.contacts`.
- **sacrament-planner-refinements: writing in a loop loses names.** Placing a missionary and a companion is **one** `placeOnSunday([a, b], …)` call: one Sunday document, one write, one Undo.
- **sacrament-planner-refinements-2: a display name is never a key.** Only the stored key goes in `data-*`, documents and the CSV.
- **sacrament-planner-refinements-2 (defect 107-D1): test a search against what a person types.** Test "missionary", "kim", "sister kim" and the area. Do not only test the names the code produces.
- **sacrament-planner-refinements-2, Task 5:** `msgSig` is the printed text. `honor()` gains a missionary branch, so any **earlier** program that named an added person whose record later becomes a missionary would read "changed". This cannot happen under A8 (nothing is converted). Keep `legacyHonor` untouched and pin it.
- **The contacts document is rebuilt on save** (`contactsForm` handler). See A5 and Task 3. This is the one place in the file where an existing save would silently delete the new field.
- **Rule 12 (CLAUDE.md):** the Planner runs only in the browser. Add no date logic. Any new date stamp uses the existing `TODAY`.
- **Windows:** a Python edit must open files with `newline=''` (the repo is LF). Run Vitest from `C:\`, not `c:\`. Stop `npm run dev` before the full suite.
- Line numbers drift; find code by function name.

## Tasks

Two commits: slice **`me1`** (Tasks 1–5: record, names, phone, program, messages) and slice **`me2`**
(Tasks 6–8: Who's Next grouping, the companion offer, Do Not Ask). Then Task 9 (records) goes with `me2`.

### Slice `me1`

#### Task 1: Pure missionary rules
**File:** `lib/sacramentPlanner/assets/body.html` (inside the slot-rules block), `tests/helpers/plannerSlotRules.ts`, `tests/lib/sacramentPlanner/missionaryRules.test.ts` (create)
**Action:** Add pure functions to the existing slot-rules block. They use no `state`, no DOM and no `TODAY`.
**Details:**
- `MISSIONARY_TITLES = ["Elder", "Sister"]` (a const inside the block).
- `missionaryKey(title, last, first)` returns `"${title} ${last}"`, or `"${title} ${last} (${first})"` when `first` is non-blank. Both are trimmed, with internal spaces collapsed.
- `missionaryPrinted(record)` returns `"${record.title} ${record.last}"`. It is what the program and greetings use, and it never has brackets.
- `areaKey(area)` returns `String(area || "").trim().toLowerCase()`.
- `companionsOf(name, missionaries)` takes `missionaries: {name, area, active}[]` and returns the **other active** missionaries with the same `areaKey`, ordered by name. It returns `[]` when `name` is not an active missionary.
- `groupCompanions(names, missionaries)` takes an already-sorted list of names and returns the same names with each missionary's active companions **moved to directly after the first of them to appear**. Non-missionaries keep their positions relative to each other. Companions missing from `names` (filtered out by search, a deferral or the age filter) are **not** added. It is stable and never duplicates a name.
- `findMissionaryClash(title, last, first, records)` takes every missionary record, active or not, and returns one of:
  - `{kind:"none"}`
  - `{kind:"inactive", record}` when an inactive record has the same key (A3)
  - `{kind:"active", record}` when the key is already active
- Add the types and the names to `RULE_NAMES` in `tests/helpers/plannerSlotRules.ts`, the way `refGroups` / `sundaySummary` were added.

#### Task 2: Missionaries become people
**File:** `lib/sacramentPlanner/assets/body.html` (modify)
**Action:** Separate "everyone the Planner has ever known" from "who can be picked now".
**Details:**
- `missionaries()` returns every record in `state.added` with `missionary === true`, as `{name, title, last, first, area, active, docId}`.
- `everyone()` returns the ward, plus added people who are not missionaries, plus **all** missionaries.
  - Each missionary is a person object: `{name, age:null, gender: title === "Sister" ? "F" : "M", phone: missionaryPhone(), phoneVia:"", email:"", added:false, missionary:true, title, last, area, active, docId}`.
  - `missionaryPhone()` returns `contacts().missionaryPhone || ""`.
- `allPeople()` returns `everyone()` without inactive missionaries. **Every existing caller keeps calling `allPeople()`.** That is what keeps inactive missionaries out of Who's Next, `suggestions()`, the `#peopleList` datalist, `personFromInput()`, `savePlan`'s and `doSwap`'s "isn't on the list" checks, and the hold form (D3).
- Change only these to read `everyone()`:
  - `personByName()`, so `honor()`, contact cards and message greetings still recognise an inactive missionary on a **past** Sunday
  - `rebuildNames()`, so History still shows them
  - **Do not** change `savePlan` / `doSwap` / `holdForm`. They call `personByName`, so give them a new `isPickable(n)` = `allPeople().some(p => p.name === n)` instead. Otherwise an inactive missionary could be typed into a new Sunday.
- The existing `allPeople()` loop that adds `state.added` must skip `missionary` records, so they are not listed twice.
- `fnameOf(n)` returns `missionaryPrinted(...)` for a missionary, so a greeting reads "Hi Sister Kim", not "Hi Sister".
- `nameHit(n, q)`: for a missionary, also search `"missionary"` and the area (A7).
- `#peopleList` options: a missionary option gets `label="Missionary${area ? " · " + area : ""}"`, so the browser's suggestion list shows it and matches "missionary" where the browser supports that.

#### Task 3: The Missionaries section on People & bishopric
**File:** `lib/sacramentPlanner/assets/body.html`, `extra.css` (modify)
**Action:** Add a section between **Monthly rotation** and **Added people**.
**Details:**
- Heading `Missionaries`, with the hint "Full-time missionaries serving in the ward. Only active missionaries show on Who's Next and in name pickers."
- **Phone form** (`#missionaryPhoneForm`): one input (`data-mphone`, label "Missionary phone") and Save. Save writes `settings/contacts` as `{...contacts(), missionaryPhone}`. Toast "Missionary phone saved". A blank value is allowed and clears it.
- **Add form** (`#missionaryForm`) with these fields:
  - Title: a select with Elder / Sister
  - Last name (required)
  - First name (optional), with the hint "Only needed to tell two missionaries with the same name apart"
  - Area (optional, with a `<datalist>` of the existing areas)
  - **Add missionary**
- On submit, use `findMissionaryClash`:
  - `active` → toast "Sister Kim is already on the list." Write nothing.
  - `inactive` → an in-page confirm in the form: "Sister Kim served here before. Make her active again?" with **Make active** and **Cancel**. **Make active** writes the existing document with `active:true` and the new area — **only when one was typed; an empty Area box keeps the stored area** (defect 109-D1, decided walking scenario 109). Write nothing else (A3).
  - `none` → the key must also not match any ward or added person (`everyone()`, compared case-insensitively). If it matches, toast "That name is already on the list. Add their first name." Otherwise write `people/hash(key)` = `{name:key, missionary:true, title, last, first, area, active:true}`.
- **Table** (`#missionaryBody`): active missionaries first, then inactive ones, each group A to Z. Columns: Name (★ if flagged, same as `renderPeople`'s row), Area, Talks, Prayers, and actions.
  - Active rows: **Change area** (inline input, Save / Cancel) and **Mark inactive**. Mark inactive writes `{...record, active:false}`. Toast "Sister Lee marked inactive. Her history is kept."
  - Inactive rows: `.dim`, with "Inactive" and **Make active**.
  - **There is no Remove for a missionary** (D2). The existing `data-remove` path must never be offered for one.
- `renderPeople()`'s **Added people** table filters out missionaries.
- **Fix the contacts rebuild (A5):** in the `contactsForm` submit handler, change `const c = {musicCoordinator: …}` to start from `{...contacts(), musicCoordinator: …}`. The `msgContactForm` handler already spreads `contacts()`. Pin both in `assetEdits.test.ts`.
- `renderAll()` already calls `renderPeople()`. Render the section from there. Do not re-render while an input inside it has focus (the `personModal` pattern), or a realtime update wipes what is being typed.
- Undo: `COLL_WORD.people` reads "added people". Make it read "a missionary" when the document is a missionary (`(id, v) => v && v.missionary ? "a missionary" : "added people"`).
- CSS: reuse `.addform`, `.sec` and the table styles. Add `.inactive td{opacity:.6}`. Use theme tokens only, so light and dark both work. At 375px the add form wraps like `#addForm`.

#### Task 4: The program title
**File:** `lib/sacramentPlanner/assets/body.html` (modify)
**Action:** In `honor(name)`, first line: `const p = personByName(name); if (p && p.missionary) return missionaryPrinted(p);`. The rest is unchanged.
**Details:**
- `printedName()` / `nameMap()` need nothing: a key without a comma passes through `plainName()` unchanged. A bracketed key (A2) would print with its brackets, which is why `honor()` must use `missionaryPrinted`.
- Check every other place that prints a name on the **program** or in a **message** to the music coordinator or executive secretary. Find them with `grep -n "printedName(\|honor(" body.html`. Any that bypass `honor()` must also print `missionaryPrinted` for a missionary. List them in the retro.
- `legacyHonor()` is **not** changed (see Pitfalls).

#### Task 5: Contact cards and messages use the missionary phone
**File:** `lib/sacramentPlanner/assets/body.html` (modify)
**Action:** Because `everyone()` gives each missionary `phone: missionaryPhone()`, the existing `personByName(sl.name).phone` reads in the ask and follow-up contact cards and the Calls phone line already show it. Verify each one. Fix only where a "No phone on the ward list" sentence would be wrong.
**Details:**
- For a missionary with no phone saved, the sentence reads "No missionary phone saved. Add it on People & bishopric." in place of "No phone on the ward list".
- Calling or texting uses the existing `openPhoneSheet` path. Nothing new.

### Slice `me2`

#### Task 6: Companions sit together on Who's Next
**File:** `lib/sacramentPlanner/assets/body.html`, `extra.css` (modify)
**Action:** In `renderDue()`, after `.sort(dueSorter(m))`, reorder the list with `groupCompanions(list.map(x => x.p.name), missionaries())` and map the names back to their entries.
**Details:**
- This applies under every sort, including a column sort chip. A pair stays together and sits where its first member ranks. Keep the row numbers (`i+1`) sequential after the reorder.
- The name cell shows a `<span class="chip s-none">Missionary</span>` (where `added` puts its chip). If the missionary has active companions, a `.dim` line beneath reads `with Sister Lee` (with "and" for three).
- The person window (desktop inline row and phone sheet) shows the area, if any, and the companions line under the name.
- The `p.added` chip is not shown for a missionary.

#### Task 7: Picking one offers the companion
**File:** `lib/sacramentPlanner/assets/body.html`, `extra.css` (modify)
**Action:** Two places (A9).
**Details:**
- **Person form** (`personForm(name)`): when `companionsOf(name, missionaries())` is not empty, add a row of checkboxes **before** the buttons, one per companion: `☐ Add Sister Lee as well`. They are **unticked** by default, because picking just one is allowed. Each checkbox has `data-pcompanion="${esc(companion)}"`.
  - The ticks join the draft: `state.personDraft.with = [...]`, so a realtime re-render keeps them (the Task 6 pattern from GROUP-06). `readPersonDraft` reads them. `draftFor`'s default has `with: []`.
  - **Place on Sunday** calls `placeOnSunday([name, ...draft.with], kind, date, topic)`. That is one write and one Undo, and the existing skip and "talksFull" wording covers too few slots. Success closes the window as today **only if the person tapped was placed**. If a companion was skipped, the toast already names them.
  - **Add to Pray About** (`data-consider1`) adds one Pray About card per ticked person, through the handler's existing write for each name. Check whether that handler writes one document per person. If it writes in a loop, group the writes into one Undo group the way the handler already does for several people (search for `curGroup`). Do not add a new writer.
- **Selection panel** (`renderBulk()`): when the ticked set contains an active missionary whose active companions are **not** ticked and are on the current list, show one line above the panel's buttons: `Sister Kim serves with Sister Lee. [Tick Sister Lee too]`. The button adds the companion(s) to `state.selected` and calls `renderDue()`. Show at most one such line (the first missionary found), so the panel stays compact.
- Both controls are disabled when `!state.canWrite`, with `dis()`.

#### Task 8: Do Not Ask does not apply
**File:** `lib/sacramentPlanner/assets/body.html` (modify)
**Action:** Refuse a missionary in the hold form, and offer no hold for one anywhere.
**Details:**
- `holdForm` submit: if `personByName(name)?.missionary`, toast "Do Not Ask isn't used for missionaries. Mark them inactive on People & bishopric instead." Write nothing.
- Any other control that starts a hold (search `holds").doc(` and `data-hold`) does not render for a missionary.
- ★ and deferrals are untouched (D6). They already work by name.
- `#holdName`'s datalist is `#peopleList`, which still lists missionaries. That is acceptable because the submit refuses them with a sentence. Do not build a second datalist.

### Task 9: Records (with `me2`)
**Files:** `CLAUDE.md`, `plans/sacrament-planner-adapter.md` (modify)
**Details:**
- In §9's ITER-045 entry, after the GROUP-06 sentence, add: ITER-064 added H5, listed in `plans/sacrament-planner-missionaries.md`.
  - **A missionary is an Added person with `missionary: true`, keyed `"Elder Smith"`, never deleted, only made inactive.**
  - **`allPeople()` is who can be picked now and `everyone()` is who the Planner has ever known.** A new reader of names for history must use `everyone()`.
  - **The missionary phone lives on `settings/contacts`, and every save of that document spreads the current one first.**
- Update `plans/sacrament-planner-adapter.md`'s later-edits note.
- SPEC.md and FEATURES.md do not describe Planner screens.
- In `.iterate/BACKLOG.md`, the ITER-064 note should record that the unit model was replaced (D1–D7). Do this at `/commit`.

## Testing Strategy

- **`tests/lib/sacramentPlanner/missionaryRules.test.ts`** (create), run over the real block from body.html via `tests/helpers/plannerSlotRules.ts`:
  - `missionaryKey`: with and without a first name; extra spaces.
  - `missionaryPrinted`: never brackets.
  - `companionsOf`:
    - two in one blank area
    - three in "North" and one in "South"
    - an inactive companion excluded
    - case and space differences in the area ("north " = "North")
    - a non-missionary or inactive name returns `[]`
  - `groupCompanions`:
    - a pair split by others is pulled together at the first one's position
    - the order of non-missionaries is unchanged
    - a companion filtered out of `names` is not added
    - no duplicates
    - an empty list
    - two different pairs
  - `findMissionaryClash`: none / inactive / active; a different title is no clash ("Elder Kim" vs "Sister Kim").
- **`assetEdits.test.ts`** (modify), H5 pins:
  - `honor` begins with the missionary branch, and `legacyHonor` contains no `missionary`
  - `personByName` and `rebuildNames` read `everyone()`, and `allPeople` filters `active`
  - the `contactsForm` handler spreads `...contacts()`
  - `#missionaryForm` exists, and `renderPeople`'s Added people filter excludes missionaries
  - `renderDue` calls `groupCompanions(`
  - `personForm` renders `data-pcompanion`
  - the hold form refuses a missionary
  - the storage-key count stays 14
  - **Prove each new pin able to fail** by breaking the source once before believing it.
- The Planner cannot be rendered in a component test, so scenario 109 is the real check of the wiring.

## Test Scenarios (Harness)

### Scenario 109: Missionaries in the Planner
**Tags:** sacrament, planner, missionaries, phone, full
**Purpose:** Active and inactive missionaries with history, a shared phone and a sent program are slow to set up by hand, and nothing renders the Planner in a test. Copy scenario 107's fixture shape and date helpers. Every name is fake.
**Seed data summary:**
- Ward, all modules released; `bishop` and `counselor`; bishopric, rotation and contacts settings as in 107, with `missionaryPhone` set on contacts.
- `people` documents:
  - **Sister Kim** (active, area blank)
  - **Sister Lee** (active, area blank)
  - **Elder Park** (inactive, area "North", with a talk logged on a past Sunday in the last 60 days)
  - one ordinary Added person ("Farris, Brandon")
- Sundays:
  - S1: Regular, two open talks, both prayers open
  - S2: Regular, **one** open talk
  - S3: a past Sunday with Elder Park speaking (logged)
  - S4: an upcoming Sunday with a program already marked sent to the executive secretary (`msgSent.exec.sig` computed with today's code), naming ordinary members only
- Six ward members as in 107, one of them on Do Not Ask.

**Tester action:** At 375px and on desktop, in light and dark:
- Open People & bishopric; add a missionary; try to add "Elder Park"; change an area; mark one inactive.
- On Who's Next, search "missionary".
- Place Sister Kim with Sister Lee on S1, then on S2.
- Open the program and a follow-up for S1.
- Try Do Not Ask on Sister Kim.
- Save Message recipients.

**Verification checklist:**
- [ ] Sister Kim and Sister Lee appear together on Who's Next with a Missionary chip and a "with …" line; Elder Park does not appear anywhere but People & bishopric and History
- [ ] Searching "missionary", "kim" and "sister kim" finds Sister Kim
- [ ] Adding "Elder Park" offers **Make active**; accepting brings him back on Who's Next with his past talk counted, and creates no second record (read `planner_documents` back)
- [ ] Adding "Sister Kim" again is refused with a sentence
- [ ] From Sister Kim's window, with "Add Sister Lee as well" ticked, **Place on Sunday** on S1 fills both talks in one save; one Undo removes both
- [ ] On S2 (one open slot) Sister Lee is skipped and named in the toast; Sister Kim is placed
- [ ] Ticking only Sister Kim in the list shows "Tick Sister Lee too", and the button ticks her
- [ ] S1's program reads "Sister Kim" and "Sister Lee"; the follow-up greets "Sister Kim"; the contact card shows the missionary phone
- [ ] Do Not Ask refuses Sister Kim with a sentence and writes nothing
- [ ] Saving Message recipients leaves the missionary phone in place (read it back)
- [ ] S4 still reads "sent", not "changed since sent", and opening the page changes no stored document
- [ ] Marking Sister Lee inactive while the counselor has Who's Next open removes her there without a reload
- [ ] No horizontal overflow at 375px, in light and in dark

**Needs the user:** a real program printed with missionaries on it, and a text sent to the real missionary phone from a phone.

## Validation Commands

```bash
# Run from C:\ (capital C), with npm run dev stopped
npm run lint
npm run typecheck
npm run harness:typecheck
npx vitest run tests/lib/sacramentPlanner
npm test
npm run build
```

## Integration Notes

- **Deploy order: none to worry about.** No migration, no route and no server change, so the Planner change deploys alone. If execution finds a server change is needed, stop and flag it (see Relevant Files).
- **Practice mode:** missionary records added in practice live in the practice layer of `people`, like any added person, and are cleared by "Clear test changes".
- **Breaking changes:** none to stored data. Existing `people` documents have no `missionary` field and behave exactly as before.
- **Docs:** CLAUDE.md §9 (Task 9) and `plans/sacrament-planner-adapter.md`. No SPEC or FEATURES change.
- **Follow-ups to offer the user at review, not to build:**
  - converting an existing Added person who is really a missionary
  - matching old "Elder X" history rows to a missionary record (A8)
  - a companion offer when typing a name on the Sundays tab (A9)
