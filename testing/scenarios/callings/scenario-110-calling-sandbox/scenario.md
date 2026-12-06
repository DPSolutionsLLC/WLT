---
name: Calling sandbox on a seeded ward
scope: ITER-060
part: 1
tags: [callings, full, phone, security]
prerequisites: none
---

## Purpose

Walks the whole calling sandbox on a realistic ward: Step 1, the pools and their ripples, the
multi-calling rule, tenure badges, cutting the timeline, branches, the Scenarios browser, finalize
and the lock, autosave and its 409. The unit, RLS and route tests prove the engine and the boundary;
this proves the prototype's flow survives on the real roster size at phone width. Seeding gives a
60-member ward with vacancies, a many-holder title, a two-calling member and a stale move instantly.

Covers ITER-060 slice cs3 (plans/calling-sandbox.md Tasks 8–11). Sending a copy is scenario 111 (cs4).

## Seed Data

| Entity | Detail |
|---|---|
| Ward | Harness Test Ward, no release list (Calling sandbox is released) |
| Bishop | Mark Andersen — `bishop@` |
| 1st Counselor | Dana Whitmore — `counselor1@` |
| 2nd Counselor | Owen Pryce — `counselor2@` |
| Ward Clerk | Sarah Brooks — `clerk@` (no bishopric calling) |
| Members (58 active) | Full bishopric; Elders Quorum and Relief Society presidencies; Primary with **no President**, two counselors, a secretary and **Primary Teacher × 3** (Quinn Talbot, Rhea Upton, Simon Vance); Young Women and Sunday School presidents; a Music Coordinator; a Ward Mission Leader; 24 adults with no calling; 8 youth |
| Two callings | Paul Nguyen — Ward Clerk **and** Sunday School Teacher |
| Unknown title | Yara Boone — "Ward Bulletin Editor" |
| Short tenure | Gwen Albright — Relief Society Secretary since about 4 months ago |
| Moved out | Ruth Calder (`status = moved_out`) |
| Bishop's saved sandbox | Started. Root: Primary President. Moves: Fay Holden → Primary President; **Ruth Calder → Primary Secretary** (stale). One branch, "Primary President — Grace Holt" |

Every address ends `@harness.wardleadershiptools.test`.
**Password:** the value of `HARNESS_TEST_PASSWORD` in your env file.

## Steps

1. `npm run seed -- callings/scenario-110-calling-sandbox`
2. `npm run dev`, then open http://localhost:3000 at **375px wide**.
3. As the **bishop**, open **Callings** from the dashboard. Read the plan box, then press **Scenarios (2)**.
4. On the stale move into Primary Secretary: **Change this decision** → **Discard what follows**. Primary
   Secretary reopens in Vacant callings as "needs attention"; press its ✓ (**Mark ok for now**), then
   **Finalize scenario**.
5. Click the Fay Holden move. In the lock dialog press **Unlock**. Press **Undo** twice, then **Redo** once.
6. In Vacant callings open **Primary First Counselor** (a women-only calling, so press **show everyone**
   first). Search "Paul" and read his row, then pick **Paul Nguyen**.
7. Press **Sandbox home**. On Step 1 press **Browse all** and read the list.
8. On Step 1: choose **Bishop**, press **(add person)**, pick **Dana Whitmore**. Choose
   **Relief Society President** too. Search a member "Alan" → pick him → **Not sure yet — add without
   a calling**. Press **Start sandbox with 3 starting points**.
9. Open **Relief Society President** in the pool. If the switch still reads "Showing everyone" from step
   6, press it once. Read the candidates. Turn on **show everyone**, then reload the page and open the
   row again.
10. In the Relief Society President picker search "Gwen" and read her badge.
11. In Saved branches, rename a branch and press Enter. Press **Resume this path** on another.
12. Press **Scenarios**, **Go to this scenario** on any branch. Read the tree.
13. Press **Start over** once, wait, then press **Start over** → **Confirm?**. Press **Undo**.
14. Open the page in a second tab. Make a change in the second tab, wait for "Saved", then make a
    change in the first tab.
15. Sign in as the **ward clerk**. Look for the Callings tile, then open `/calling-sandbox` directly.

## Verification Checklist

### Machine-checkable

- [ ] The Callings tile is on the bishop's dashboard and absent from the clerk's; `/calling-sandbox` as the clerk shows "The calling sandbox is for the bishop and his counselors."
- [ ] The saved sandbox reopens started, with "Scenarios (2)" in the header and the branch nested under the LIVE scenario in the browser
- [ ] The stale move reads "Ruth Calder → Primary Secretary", struck through, with "No longer on the ward list" (a moved-out member is kept by name only, decided walking this scenario); Finalize is disabled with "1 move names someone or a calling no longer on the ward list — change or cut it first."
- [ ] Assigning Fay Holden released Nora Quill and Olive Reyes into Members without a calling as "ok for now" with "released — Primary President changed", and opened their seats with "opened — Primary President changed"
- [ ] After cutting the stale move, Primary Secretary reopens as "needs attention" (Change this decision reopens the cut calling); once it is marked ok for now Finalize is enabled; once finalized the note reads "Saved as a draft plan. Only you can see it." and clicking a move opens "This scenario is locked"
- [ ] Undo and Redo step back and forward one action each; Undo is disabled with nothing to undo
- [ ] Step 1 Browse all lists callings under organization headings; Primary President shows *Vacant*; "Ward Bulletin Editor" sits under **Other**, Primary Teacher under **Primary** and Sunday School Teacher under **Sunday School** (a title starting with an organization's name files there, decided walking this scenario); each Primary Teacher row names its holder
- [ ] Bishop + (add person) + Dana Whitmore gives an Already decided chip "Dana Whitmore → Bishop"; the button reads "Start sandbox with 3 starting points"
- [ ] When the Bishop scenario is parked by resuming a branch, its name begins "Dana Whitmore → Bishop + …": a parked or cut scenario is named for its decided pairs first, then its open callings (decided walking this scenario)
- [ ] Calling Dana as Bishop vacates his own seat as "holding — awaiting a proposal from the Bishop", releases Owen's seat as "opened — Bishop changed", and puts Mark Andersen in Members without a calling as "needs attention"
- [ ] The Relief Society President picker lists only women until **show everyone** is on, and the switch is still on after a reload (stored in the `calling_sandbox` page view)
- [ ] Paul Nguyen's picker row reads "Also holds: Ward Clerk, Sunday School Teacher", and after assigning him he still holds both (in another picker his row reads "Also holds:" with all three)
- [ ] Gwen Albright shows a gold "4 mo in calling" badge with a warning mark
- [ ] A picker with more than 50 matches ends "Showing 50 of N — type to narrow"
- [ ] A branch rename is one undo step; Resume parks the live scenario under its own id, and its children stay nested in the browser
- [ ] Start over needs a second tap reading "Confirm?", and Undo brings everything back
- [ ] After a reload everything is still there; the header shows "Saved" after each change
- [ ] The second-tab-then-first-tab save shows "This sandbox changed in another window. Reload to see the latest." with a **Reload** button, and the first tab stops saving
- [ ] Each save writes one `calling_sandbox_saved` audit row whose detail is `{ version }` only
- [ ] No row in `members`, `ward_role_assignments` or `users` changed during the walk (compare counts and `updated_at` before and after)
- [ ] No horizontal overflow at 375px; every button is at least 44×44; no raw member id on screen

### Needs a human eye

- [ ] The landing reads clearly at 375px with real-size lists, and the organization headings make Browse all scannable
- [ ] The pools' "needs attention" and "ok for now" rows are easy to tell apart, in light and dark
- [ ] The point menu's wording makes clear what a cut keeps and what it discards
- [ ] It feels like the prototype's sandbox to work in

## Failure Behavior

- A save that fails for any reason other than a stale version shows "Could not save your sandbox.
  Your changes are still on this screen — try again." with **Try again**; nothing on screen is lost.
- The clerk calling `GET` or `PUT /api/calling-sandbox/workspace` directly gets a 403.
- Nothing in the sandbox changes a real calling, the roster or a login.

## Walkthrough record

**2026-12-04, driven by Claude** (Playwright against `npm run dev` at 375px, signed in by a session
cookie minted server-side; every write read back with the service role). The human-eye items await
the user's review of the screenshots in `testing/walk-screenshots/110/`.

Observed:
- Step 3: the bishop's dashboard has the Callings tile. The sandbox reopened started, header
  "Scenarios (2)", status "Saved". Vacant callings "2 in play · 0 need a decision" (Primary First and
  Second Counselor, "opened — Primary President changed", ok for now); Members without a calling Nora
  Quill and Olive Reyes, "released — Primary President changed", ok for now. The browser showed the
  LIVE "Primary President" (2 moves) with "Primary President — Grace Holt" (1 move) nested at 14px.
- The stale move rendered "Someone no longer on the ward list → Primary Secretary", struck through,
  then "No longer on the ward list"; the note read "1 move names someone or a calling no longer on the
  ward list — change or cut it first."; Finalize disabled.
- Step 4: the point menu read "Nothing else in the scenario is connected to this move — a clean cut."
  After Discard what follows, Primary Secretary reopened as needs attention ("1 item still needs a
  decision."). Marking it ok gave "Every ripple is placed or accepted."; Finalize → "Plan (finalized)",
  "Adaptable — click any move to reconsider it", "Saved as a draft plan. Only you can see it." Stored:
  v3, `finalized: true`, history 2 (Fay's move + the toggle). Two audit rows, `calling_sandbox_saved`
  `{"version":2}` and `{"version":3}` (the debounce merged two quick actions into one save).
- Step 5: clicking the Fay move opened "This scenario is locked" and no point menu. Unlock, Undo
  (finalized again), Undo (unfinalized), Redo (finalized) each moved exactly one step.
- Step 6: with eligible only, Paul was not offered (Primary First Counselor is women-only). With show
  everyone his row read "Paul Nguyen / Also holds: Ward Clerk, Sunday School Teacher". The stored event
  has `fromCallingId: null`; the plan shows no "(was …)". The switch was saved to the bishop's
  `users.settings.page_views.calling_sandbox` as `{"eligibleOnly":false}`.
- Step 7: Sandbox home kept "Scenarios (2)". Browse all: 35 rows under BISHOPRIC, ELDERS QUORUM, RELIEF
  SOCIETY, PRIMARY, YOUNG WOMEN, SUNDAY SCHOOL, MUSIC, OTHER. "Primary President | Primary | Vacant";
  "Ward Bulletin Editor | Other | Yara Boone"; three "Primary Teacher | Other | <holder>" rows (Quinn
  Talbot, Rhea Upton, Simon Vance).
- Step 8: Already decided "Dana Whitmore → Bishop"; "3 selected"; "Start sandbox with 3 starting
  points"; overflow 0. Started: Bishopric First Counselor "holding — awaiting a proposal from the
  Bishop", Bishopric Second Counselor "opened — Bishop changed", Alan Baird "No calling before" (needs
  attention), Mark Andersen "Previously Bishop" (needs attention), Owen Pryce "released — Bishop
  changed"; plan "Dana Whitmore → Bishop (was Bishopric First Counselor)", "3 items still need a decision."
- Step 9: eligible only → 25 candidates, all women (every active woman but Hannah, who holds it). Show
  everyone → "Showing 50 of 57 — type to narrow". After a reload the switch still read "Showing
  everyone".
- Step 10: Gwen Albright "Currently: Relief Society Secretary", badge "4 mo in calling", gold
  (`bg-gold-soft text-gold`) with the warning icon.
- Step 11: renaming the Grace branch to "Grace as Primary President" + Enter; one Undo restored the old
  name and one Redo re-applied it. Resuming the parked branch: Paul's row then read "Also holds: Ward
  Clerk, Sunday School Teacher, Primary First Counselor". The Bishop scenario was parked as "Relief
  Society President — parked here".
- Step 12: Go to this scenario closed the browser; after it the parked `scenario-110-live` kept its id
  and the Grace branch (now LIVE) nested under it at 14px.
- Step 13: first tap → "Confirm?", back to "Start over" after 4.5 s; two taps → Step 1 landing with
  "Scenarios"; one Undo → "Scenarios (3)" and the started view.
- Step 14: after a reload everything was there. Second tab toggled and saved (v14); the first tab's
  change got one 409 and showed "This sandbox changed in another window. Reload to see the latest."
  with Reload; a further change in the first tab saved nothing (still v14 three seconds later), and the
  stored document is the second tab's.
- Step 15: the clerk has no Callings tile; `/calling-sandbox` shows "Not permitted — The calling sandbox
  is for the bishop and his counselors…"; direct GET and PUT on `/api/calling-sandbox/workspace` both
  answered 403.
- Real data: `members` (59) and `ward_role_assignments` (4) are byte-identical to the pre-walk
  fingerprint. `users` changed; the only write the walk made there is the remembered page view in
  `settings`. A fingerprint of `users` without `settings` was not taken before the walk, so that is
  inferred from what was written, not proved by a diff.
- Every audit row carries `{ version }` only. Every button and field measured at least 44×44 except
  the defect below; overflow 0 on every screen walked.

**DEFECT 110-D1: a saved branch's name field collapses to 26px at 375px.** In Saved branches the name
input sits in a flex row beside Resume and Delete and shrinks to 26px wide (measured), so the name is
invisible and "1 move" is clipped to "move". Reproduce: open the seeded sandbox at 375px and look at
Saved branches (`01-reopened-375.png`, `13-pools-light-375.png`).

**DEFECT 110-D2: a long Step 1 chip wraps its ✕ onto a second line.** "Relief Society President (add
person)" fills the line, so the remove button drops below inside a tall oval (`07-step-one-375.png`).

**Checklist corrections:**
- "After cutting the Ruth move, Finalize is enabled" could not happen: Change this decision reopens the
  cut calling (prototype bug 10's fix) as needs attention. Step 4 and the line now say to mark it ok.
- "Calling Dana as Bishop releases both counselors' seats" was wrong: Dana was the 1st Counselor, so his
  own seat reads "holding — awaiting a proposal from the Bishop"; only Owen's reads "opened".
- Step 6 picked Paul for a women-only calling with eligible only on; it now says to press show
  everyone. Step 9 now allows for the switch carried over from step 6.
- "The Ruth Calder move is struck through" assumed her name shows; a moved-out member is not in the
  baseline, so the move reads "Someone no longer on the ward list". The line now says so.
- The Paul check said "Currently line … lists three"; with several callings the row reads "Also holds:".

**Not walked:** the failure path for a non-409 save error (needs the network cut mid-save), and the
picker's 50-row cap on a ward larger than this one beyond the single "Showing 50 of 57" seen.

**Follow-up, 2026-12-05 (driven by Claude, after the user's review of the walk page).**
- **110-D1 fixed:** on a phone the branch name sits on its own line above Resume and Delete. Measured
  246px wide at 375px (was 26px), "1 move" in full (`16-d1-fixed-375.png`).
- **110-D2 fixed:** the ✕ sits outside the chip's wrapping area, so a long chip becomes a rounded box
  with the ✕ on its first line (measured 1px from the chip's top-right; `15-d2-fixed-375.png`).
- **Decided by the user:** (1) a moved-out member is kept by name — after a re-seed the stale move read
  "Ruth Calder → Primary Secretary", struck through, "No longer on the ward list"
  (`17-moved-out-named-375.png`); (2) a title starting with an organization's name files under it —
  Browse all showed Primary Teacher ×3 under Primary, Sunday School Teacher under Sunday School, Ward
  Bulletin Editor and Ward Mission Leader under Other (`18-org-filing-375.png`); (3) a parked or cut
  scenario's name lists its decided pairs first — proved by unit test (`callingSandboxActions.test.ts`),
  not re-walked in the browser; (4) the pool states and wrapping are acceptable; (5) Step 1 is right.
  The checklist lines for (1)–(3) were updated to match.
