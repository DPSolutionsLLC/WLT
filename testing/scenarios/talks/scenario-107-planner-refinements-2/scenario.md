---
name: Sacrament Planner refinements, round 2
scope: ITER-066
part: 1
tags: [full, sacrament, planner, phone]
prerequisites: migration 093 applied
---

## Purpose

Proves the four changes of GROUP-06 (ITER-066, ITER-065, ITER-061, ITER-062, plan
`plans/sacrament-planner-refinements-2.md`): Messages readable on a phone and references kept with
their links; a first and last name everywhere with same-name people told apart; Place on Sunday in a
person's window; and one Sunday list with fill summaries. The name and summary rules are unit-tested;
the wiring is not, because the Planner is one HTML document in an iframe no component test renders.

## Seed Data

Dates are computed from the day you seed. The seed prints them. Every name is fake.

| Entity | Detail |
|---|---|
| Ward | Harness Test Ward, every module released |
| Users | `bishop` (Mark Andersen), `counselor` (Dana Whitmore, 1st counselor) |
| Members | James Robert, John Robert and John Alan Smith; Mary Ann Lee (goes by "Mary Ann Lee"); Amy Jo Park; Owen Paul Reed (Do Not Ask); Laura Brooks; Ken Tanaka; Elise Moreau; Lena Varga |
| **S1** | Regular. James accepted with a topic and three references (title + link, link only, title only); John Robert and John Alan penciled in; Mary Ann praying; opening hymn #2; **sent to the executive secretary under the old full-name wording** |
| **S2** | Regular, one open talk, both prayers open |
| **S3** | First Sunday of the next month, no document: Fast & Testimony with no speaking slots |
| **S4** | Stake Conference with default empty slots |
| **P1** | The most recent past Sunday, James accepted |
| Pray About (Mark's) | Amy for a talk on S2; Elise for a talk, any Sunday in S2's month |

**Sign in with:** `bishop@harness.wardleadershiptools.test`
**Password:** the value of `HARNESS_TEST_PASSWORD` in your env file.

## Steps

1. `npm run seed -- talks/scenario-107-planner-refinements-2` and note the dates it prints.
2. `npm run dev`, sign in as the bishop in a 375px-wide window, open the **Sacrament** tile.
3. **Sundays:** read S1's chips, then open S1's **Messages**.
4. **Follow Up:** tick James alone and read the message; tick all three speakers and read it again.
5. Read the names on every tab, including the program. Set James's goes-by to "Jim" on S1 (from here S1's
   executive-secretary chip correctly reads "changed since sent").
6. **Who's Next:** search "james smith", "robert", "jim", "smith, james".
7. Open Amy: try Place on Sunday with "Any Sunday", then S1, S3, and S2; undo; try S2 with unsaved edits
   on the Sundays tab.
8. Open each of the four Sunday pickers: the selection panel, a person's window, and both on a Pray
   About card. Tap a summary, close it, press Escape.
9. Repeat at desktop width, in light and dark.

## Verification Checklist

### Machine-checkable

- [x] All three Messages buttons read in full at 375px
- [x] Each reference's title sits directly above its link, with a blank line between references, for one person and for several
- [x] James reads "James Smith" on every tab and "Brother James Smith" on the program; after "Jim" is saved all read "Jim Smith" without a reload
- [x] The two Johns show initials on every screen and on the program
- [x] "james smith", "robert", "jim" and "smith, james" each find James on Who's Next; "john smith" finds both Johns and "mary lee" finds Mary Ann Lee
- [x] S1's executive-secretary chip still reads "sent" on first load, and `planner_documents` is unchanged by opening the page
- [x] Place on Sunday is greyed with a visible reason on "Any Sunday", and works with a specific Sunday: the window closes, the slot is tentative with the topic, and no `considers` document was created (read back)
- [x] Each refusal shows its reason in the window, in an amber box that stands apart from the grey tip, and writes nothing; one Undo removes a placement
- [x] All four pickers show Regular, Fast Sunday and Stake Conference rows as agreed; month rows have no summary
- [x] Tapping a summary shows slots, topics and conductor; closing returns to the same scroll position; Escape closes one layer at a time
- [x] With unsaved edits on S2 the list and the fill line show the same counts
- [x] A counselor's save while the bishop has the picker open updates the counts without losing scroll, and does not reset the bishop's half-filled person window
- [x] No horizontal overflow at 375px, in light and in dark

### Needs a human eye

- [ ] A copied speaker message pasted into a real text on iPhone and Android reads well (link previews differ)
- [ ] The Sunday list feels right on a real phone

## Failure Behavior

- [x] Choosing a Sunday after the list's select has gone says "That list changed. Open it again." and changes nothing
- [x] The edits are pinned to `body.html` by `tests/lib/sacramentPlanner/assetEdits.test.ts`

## Walkthrough record

**2026-11-30, driven by Claude** (Playwright, real app on localhost:3000, signed in as the bishop with the
counselor in a second browser; every write read back from `planner_documents` with the service-role
client). **The user has not yet reviewed the screenshots** (`testing/walk-screenshots/107/`).

Seeded: S1 2026-12-13, S2 2026-12-20, S3 2027-01-03, S4 2027-01-10, P1 2026-11-29.

- **DEFECT 107-D1 (FIXED 2026-12-02, below):** Who's Next finds nobody for "james smith" once James goes by Jim, for
  "john smith" (either John), or for "mary lee". "robert", "jim", "smith, james" and "jim smith" work.
  `nameHit` searches the key, full first-middle-last, the shown name and the goes-by, never plain first + last.
- **Opening the Planner:** no `planner_documents` row changed; only the sign-in audit row. S1 read "✓ Exec sec
  sent Nov 28"; after Jim, "⚠ changed since sent" (the printed name really changed).
- **Messages at 375px:** buttons 108/109/109 px wide, 51 px high, nothing clipped.
- **References:** "Alma 32" then its link, blank line, bare link, blank line, title-only; same for three people.
- **Names:** after Jim, Who's Next, Sundays, Follow Up, History, Meetings, People, Calls and the program read
  Jim Smith with no reload; the Johns read John R. / John A. throughout.
- **Place on Sunday:** greyed with "Pick one Sunday under When to place them directly." on both month choices.
  Refusals, each with no write: S3 and S1 "No open speaking slot on Jan 3 / Dec 13. Add one on the Sunday
  first."; "Already on Dec 13."; "Dec 20, 2026 has unsaved edits on the Sundays tab. Save or discard them there
  first." S2 saved Amy tentative with "Tender mercies", window closed, considers unchanged; Undo restored it.
- **Lists:** Dec 13 "Speakers 3/3 · Prayers 1/2 · Music 1/4", Dec 6 "Fast Sunday · Prayers 0/2 · Music 0/3",
  Jan 10 "Stake Conference". All four pickers opened. Unsaved S2 read "Prayers 1/2 · unsaved" in every list; with an
  unsaved speaker, the fill line read "1 of 1 speaking slot filled" and the list "Speakers 1/1 · unsaved".
- **Peek and Escape:** scroll 120 kept after closing by Escape and by Close; Escape closed peek, list, window in turn.
- **Live save:** the counselor put Ken on Jan 17; the bishop's open list went 0/2 to 1/2 with scroll 200 kept,
  the topic, kind and Sunday in the half-filled window kept, and S2 still unsaved.
- **Stale list:** "That list changed. Open it again."; the select kept its value.
- **Overflow:** 0 on all twelve tabs at 375px and 1280px, light and dark. The Sundays list scrolls 29px
  sideways only when a desktop scrollbar takes its width (327 of 327 without one).
- **Observed, not changed:** a Stake Conference Sunday with empty slots accepts a placement; a title-only
  reference shows as a bare comma in a folded Sunday's summary (same code before this work).

**Checklist correction:** step 5 now says the chip changes after "Jim"; the "still reads sent" check is for first load.
**Not walked:** a real phone, and a message pasted into a real text.

**2026-12-02, review by the user, then re-checked by Claude.** The user read the review page and
approved its recommendations, and asked for a refused placement to stand out more than grey text.
- **107-D1 fixed:** `nameHit` now also searches `plainName(key, "")`. Re-checked on the walk's local page
  (real `body.html` and `extra.css` over a stub store, not the hosted app; the change is client-only):
  with James going by Jim, "james smith" → Jim Smith; "john smith" → John A. Smith and John R. Smith;
  "mary lee" → Mary Ann Lee; "jim smith" and "robert" still → Jim Smith; "zzz" → "No one matches."
- **Refusal stands out:** `.placehint.refused` is an amber box with a bold warn-coloured left border and
  bold text (light `rgb(251, 240, 217)`, dark `rgb(53, 42, 18)`), with role "alert"; the "Pick one Sunday"
  tip stays plain grey with no role. Amy on full Dec 13: "No open speaking slot on Dec 13. Add one on the
  Sunday first.", zero writes. Screenshots `26-refusal-standout-light.png`, `27-refusal-standout-dark.png`.
- Both new tests were shown failing with the fix removed before being trusted.
