---
name: Missionaries in the Sacrament Planner
scope: ITER-064
part: 1
tags: [full, sacrament, planner, missionaries, phone]
prerequisites: migration 093 applied
---

## Purpose

Proves edit H5 (ITER-064, plan `plans/sacrament-planner-missionaries.md`): the bishopric records
full-time missionaries on People & bishopric, picks active ones for talks and prayers like anyone
else, sees companions together on Who's Next, reaches them on one shared phone number, and prints
them as **Elder** / **Sister** on the program. The companion and name rules are unit-tested; the
wiring is not, because the Planner is one HTML document in an iframe no component test renders.

## Seed Data

Dates are computed from the day you seed. The seed prints them. Every name is fake.

| Entity | Detail |
|---|---|
| Ward | Harness Test Ward, every module released |
| Users | `bishop` (Mark Andersen), `counselor` (Dana Whitmore, 1st counselor) |
| Members | Laura Brooks, Ken Tanaka, Elise Moreau, Lena Varga, Simon Holt, Owen Paul Reed (**Do Not Ask**) |
| Contacts | Music coordinator Laura Brooks, executive secretary Simon Holt, **missionary phone 307-555-0199** |
| Missionaries | **Sister Kim** and **Sister Lee** (active, no area); **Elder Park** (inactive, area "North") |
| Added person | Brandon Farris, 34 |
| **S1** | Regular, two open talks, both prayers open |
| **S2** | Regular, **one** open talk, both prayers open |
| **S3** | A past Sunday (three weeks ago): **Elder Park spoke**, logged |
| **S4** | Upcoming, everyone accepted, ordinary members only, **already sent to the executive secretary** |

**Sign in with:** `bishop@harness.wardleadershiptools.test` (and `counselor@…` in a second browser)
**Password:** the value of `HARNESS_TEST_PASSWORD` in your env file.

## Steps

1. `npm run seed -- talks/scenario-109-planner-missionaries` and note the dates it prints.
2. `npm run dev`, sign in as the bishop in a 375px-wide window, open the **Sacrament** tile. Before
   touching anything, read S4's chips on the Sundays tab.
3. **More → People & bishopric → Missionaries:** read the table. Add "Elder Diaz" (area "South").
   Try to add "Sister Kim". Try to add "Elder Park", then press **Make active**. Change Elder Park's area.
4. **Who's Next:** find Sister Kim and Sister Lee. Search "missionary", "kim", "sister kim", "north".
5. Open Sister Kim, choose a talk on S1, tick **Add Sister Lee as well**, press **Place on Sunday**.
   Press Undo once, then do it again.
6. Open Sister Kim again, choose a talk on S2, tick Sister Lee, **Place on Sunday**.
7. Untick everything; tick only Sister Kim in the list and read the selection panel. Press its button.
8. Open S1's program, its **Messages** (exec sec), and Follow Up with both sisters ticked.
9. **Do Not Ask:** type "Sister Kim" and a future date, press Add to list.
10. **People & bishopric:** press **Save recipients** under Message recipients.
11. With the counselor on Who's Next in the second browser, mark Sister Lee inactive as the bishop.
12. Repeat at desktop width, in light and dark.

## Verification Checklist

### Machine-checkable

- [ ] Sister Kim and Sister Lee appear together on Who's Next with a "Missionary" chip and a "with …" line; Elder Park does not appear anywhere but People & bishopric and History (where his S3 talk is under his name)
- [ ] Searching "missionary", "kim" and "sister kim" finds Sister Kim; "north" finds Elder Park once he is active again
- [ ] Adding "Elder Park" offers **Make active**; accepting brings him back on Who's Next with his past talk counted, and creates no second record (read `planner_documents` back: one `people` row named "Elder Park")
- [ ] With the Area box left empty, Make active keeps his stored area; with an area typed, it replaces it
- [ ] Adding "Sister Kim" again is refused with a sentence and writes nothing
- [ ] From Sister Kim's window, with "Add Sister Lee as well" ticked, **Place on Sunday** on S1 fills both talks in one save; one Undo removes both
- [ ] On S2 (one open slot) Sister Lee is skipped and named in the toast; Sister Kim is placed and the window closes
- [ ] Ticking only Sister Kim in the list shows "Sister Kim serves with Sister Lee." and "Tick Sister Lee too", and the button ticks her
- [ ] S1's program and the exec-sec message read "Sister Kim" and "Sister Lee"; the follow-up greets "Sister Kim and Sister Lee"; the contact cards show 307-555-0199
- [ ] Do Not Ask refuses Sister Kim with "Do Not Ask isn't used for missionaries…" and writes nothing; the person window shows no hold control
- [ ] Saving Message recipients leaves `missionaryPhone` on `settings/contacts` (read it back)
- [ ] S4 still reads "✓ Exec sec sent", not "changed since sent", and opening the page changes no stored document
- [ ] Marking Sister Lee inactive while the counselor has Who's Next open removes her there without a reload, and Sister Kim's "with Sister Lee" line goes with her; she stays dimmed on People & bishopric with **Make active**, and her talk already placed on S1 stays there and still saves
- [ ] There is no **Remove** button on any missionary row
- [ ] No horizontal overflow at 375px, in light and in dark

### Needs a human eye

- [ ] A real program printed with missionaries on it reads right
- [ ] A text sent to the real missionary phone from a phone

## Failure Behavior

- [ ] Typing an inactive missionary into a Sunday slot and saving says they are marked inactive and saves nothing
- [ ] With no missionary phone saved, a missionary's window reads "No missionary phone saved. Add it on People & bishopric."
- [ ] The edits are pinned to `body.html` by `tests/lib/sacramentPlanner/assetEdits.test.ts`

## Walkthrough record

**2026-12-03 — driven by Claude (Playwright, bishop + counselor in isolated contexts), not yet reviewed by
the user.** Seeded S1 2026-12-13, S2 2026-12-20, S3 2026-11-15, S4 2026-12-27. Every write read back
from `planner_documents` with the service role (`testing/infrastructure/walkPlanner.ts`). Screenshots in
`testing/walk-screenshots/109/`. No console errors.

- **S4 / opening:** every document's `updated_at` identical before and after opening the Planner; S4 reads
  "✓ Exec sec sent Dec 1".
- **Missionaries table:** Kim, Lee active; Park dimmed with Make active; no Remove on any row. Elder Diaz
  (South) stored as `{title:"Elder", last:"Diaz", area:"South", active:true}`. Re-adding Sister Kim: toast
  "Sister Kim is already on the list.", nothing written. Adding Elder Park: confirm "Elder Park served here
  before. Make him active again?…"; Make active → still ONE `people` row (kd341aae9-10, `active:true`).
  Change area → "North 2" stored.
- **DEFECT 109-D1 (FIXED same day, user's decision):** Make active from the add form wrote the form's Area
  even when blank, so Elder Park's stored "North" became "". Now an empty Area box keeps the stored area and
  a typed one replaces it; pinned in `assetEdits.test.ts` (proved able to fail). Re-walked: blank box kept
  "North 2"; typing "West" stored `area:"West"`, still one record.
- **Who's Next:** Kim and Lee adjacent, each "Missionary" + "with …"; Park shows last talk Nov 15. Search
  "missionary" → Diaz, Park, Kim, Lee; "kim" and "sister kim" → Kim; "north" → Park.
- **Companion placement:** S1 `s0` "Sister Kim", `s1` "Sister Lee", tentative, one save; one Undo → both
  open ("Undid: 2 penciled in on Dec 13"); placed again. S2: toast "1 penciled in on Dec 20 · Skipped:
  Sister Lee (no open speaking slot)…", window closed, `s0` "Sister Kim".
- **Selection panel:** "Sister Kim serves with Sister Lee." + "Tick Sister Lee too" → both ticked.
- **Printing:** S1 program "Speaker Sister Kim / Speaker Sister Lee" (opened through `openProgram()`: a
  tentative Sunday has no date link); S3 program and History "Elder Park"; exec-sec message "Speaker: Sister
  Kim / Speaker: Sister Lee"; follow-up "Hey Sister Kim and Sister Lee!", both contact cards 307-555-0199.
- **Do Not Ask:** "Do Not Ask isn't used for missionaries. Mark them inactive on People & bishopric
  instead."; `holds` still only Owen; person window has no hold control.
- **Save recipients:** `settings/contacts` rewritten (01:59:29) with `missionaryPhone` "307-555-0199" kept.
- **Inactive live:** "Sister Lee marked inactive. Her history is kept."; counselor's Who's Next dropped her
  and Kim's "with" line without a reload. **Checklist corrected:** it said "her talk stays in History", but
  the seed gives her no logged talk — the line now names her S1 placement, which stays and still saves.
- **Failure paths:** typing Sister Lee into S2's opening prayer → "Sister Lee is marked inactive. Make them
  active on People & bishopric first.", S2 unchanged. Blank missionary phone → "No missionary phone saved.
  Add it on People & bishopric." (phone then restored).
- **Layout:** no horizontal overflow at 375 (light, dark) or 1280 (light, dark).
- **Audit:** one `planner.document_saved` row per save, ids only; none for the refused writes.
- **Not walked:** a printed program on paper and a text to a real phone (human-eye items).
