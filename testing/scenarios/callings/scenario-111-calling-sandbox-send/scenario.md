---
name: Send a calling scenario to another bishopric member
scope: ITER-060
part: 2
tags: [callings, full, security]
prerequisites: none
---

## Purpose

Walks sending a copy of a calling sandbox scenario, and its privacy: the send window, the
notification, the "Sent to you" panel, adding the copy as the receiver's own branch, and proof that
changing the copy leaves the sender's original alone. The route and RLS tests prove the boundary; this
proves the flow across two logins and that nothing confidential leaks into a notification.

Covers ITER-060 slice cs4 (plans/calling-sandbox.md Tasks 12–14). The rest of the sandbox is scenario 110.

## Seed Data

| Entity | Detail |
|---|---|
| Ward | Harness Test Ward, no release list (Calling sandbox is released) |
| Bishop | Mark Andersen — `bishop@` |
| 1st Counselor | Dana Whitmore — `counselor1@` (no sandbox saved yet) |
| 2nd Counselor | Owen Pryce — `counselor2@` (no sandbox saved yet) |
| Ward Clerk | Sarah Brooks — `clerk@` (no bishopric calling) |
| Members (12) | The bishopric; Elders Quorum President and Secretary (Jonah Petrie); Relief Society President; Primary First Counselor (no Primary President); five adults with no calling |
| Bishop's saved sandbox | Started. Live scenario **"Spring changes"**, 3 moves: Fay Holden → Primary President; Grace Holt → **Choir Librarian** (a custom calling); Alan Baird → Elders Quorum Secretary |

Every address ends `@harness.wardleadershiptools.test`.
**Password:** the value of `HARNESS_TEST_PASSWORD` in your env file.

## Steps

1. `npm run seed -- callings/scenario-111-calling-sandbox-send`
2. `npm run dev`, then open http://localhost:3000.
3. As the **bishop**, open **Callings**. In the plan box press **Send a copy**. Read the window, then
   press **Send to Dana Whitmore**. Press **Done**.
4. Press **Scenarios**, then **Send a copy** on the live row. Press **Cancel**.
5. Sign out. Sign in as **counselor1**. (The bell is a placeholder until P12, so the notification is
   read from the `notifications` table, not the screen.)
6. Open **Callings**. Read **Sent to you**. Press **Add to my scenarios**.
7. Press **Scenarios** and **Go to this scenario** on the new branch. Make one change in the pools (for
   example, mark Jonah Petrie ok for now), wait for "Saved".
8. Sign out. Sign in as the **bishop** and open **Callings** again.
9. As the bishop, send "Spring changes" to **Owen Pryce** too.
10. Sign out. Sign in as **counselor2**, open **Callings**, press **Dismiss** once, then **Confirm?**.
11. Sign in as **counselor1** again and open **Callings**.

## Verification Checklist

- [ ] Step 3: the window is titled "Send a copy of this scenario", reads "They get their own copy to
      change as they like. Yours stays as it is.", and offers exactly **Dana Whitmore** and **Owen
      Pryce** (never Mark Andersen). After the send it reads "Sent to Dana Whitmore." with **Done**,
      and stays open until Done is pressed.
- [ ] Step 4: every row in Scenarios has a **Send a copy** button; pressing it closes Scenarios and
      opens the send window; Cancel closes only the send window.
- [ ] Step 5: `notifications` holds exactly one `calling_sandbox_scenario_received` row, for Dana only;
      it names Mark Andersen and contains **no** calling title, member name or "Spring changes".
- [ ] Step 6: Sent to you shows "Spring changes" with "From Mark Andersen · <today's date> · 3 moves".
      After Add the row leaves and "Added to your scenarios — open it from Scenarios." shows.
- [ ] Step 7: the branch is named "From Mark: Spring changes", carries a "From Mark Andersen" tag in
      Scenarios, and replays its three moves — Grace Holt into **Choir Librarian** included (the custom
      calling arrived with it and shows under Custom callings).
- [ ] Step 8: the bishop's live "Spring changes" is unchanged — still three moves, and the change made
      in step 7 is not there.
- [ ] Step 10: Dismiss needs a second tap; the row leaves and does not come back on reload.
- [ ] Step 11: counselor1's Sent to you is empty (the copy added in step 6 does not reappear), and the
      branch from step 7 is still there.
- [ ] Database: `calling_sandbox_received` has two rows — Dana's with `added_at` set, Owen's with
      `dismissed_at` set. Reading the table as counselor2 returns only Owen's row, never Dana's.
- [ ] Database: the audit rows `calling_sandbox_scenario_sent`, `calling_sandbox_scenario_added` and
      `calling_sandbox_scenario_dismissed` carry ids and a move count only — no label, title or name.
- [ ] As the **clerk**, `POST /api/calling-sandbox/sent` answers 403.

## Failure Behavior

- If saving the copy into the receiver's sandbox fails, the row stays in Sent to you with "Could not
  save the copy into your sandbox, so it is still here. Try again." and it is **not** marked added.
- If the copy saved but marking it added failed, a second **Add to my scenarios** marks it without
  making a second branch.
- Sending to yourself or to somebody outside the bishopric answers "Choose one of the other bishopric
  members."; the clerk sending gets a 403.

## Walkthrough record

**2026-12-06, driven by Claude** (Playwright against `npm run dev` at 375px, dark theme, signed in by
session cookies minted server-side; every write read back with the service role). The human-eye items
await the user's review of the screenshots in `.walk111/`.

Defects found and fixed during the walk:
- **111-D1 (app):** React "two children with the same key, `0`" on every load — the send window's
  `key={sendWindowKey}` and the main panel's `key={uiEpoch}` were siblings and both started at 0. Now
  `key={`send-${sendWindowKey}`}`; the error is gone on reload.
- **111-D2 (seed):** the seed never called `seedNotificationTriggers()`, so the harness ward had no
  setting for the trigger and the first send stored **no** notification (emitNotification logged
  "Unknown notification trigger" and returned — its designed behaviour). Seed fixed, re-seeded, walk
  restarted from step 3.

Checklist corrections: step 5 asked to open the notification bell; `NotificationBell` is a placeholder
until P12, so the step and its check now read the `notifications` row instead.

Observed:
- Step 3: window "Send a copy of this scenario" / "They get their own copy to change as they like.
  Yours stays as it is." / "Spring changes", buttons exactly Send to Dana Whitmore and Send to Owen
  Pryce (343×56), Cancel 80×44, no overflow at 375. After the send: "Sent to Dana Whitmore." + Done,
  still open 2.5 s later. Stored row: payload keys `scenario,customCallings`, 3 moves, custom
  ["Choir Librarian"], `receivedFrom` null. Audit `calling_sandbox_scenario_sent`
  `{"eventCount":3,"receivedId":…,"recipientUserId":…}`.
- Step 4: Scenarios listed one row ("Spring changes", LIVE, 3 moves, Send a copy); Send a copy closed
  Scenarios and opened only the send window; Cancel left zero dialogs open.
- Step 5: one notification, Dana's: "A calling scenario was sent to you" / "Mark Andersen sent you a
  scenario in the Calling sandbox."
- Step 6: "From Mark Andersen · Dec 6, 2026 · 3 moves" (sent 08:38 UTC = 01:38 Denver, Dec 6). Add sent
  `PUT /api/calling-sandbox/workspace` then `PATCH /api/calling-sandbox/received/<id>`, in that order;
  "Added to your scenarios — open it from Scenarios." Audit `calling_sandbox_created {"version":1}`
  then `calling_sandbox_scenario_added {"receivedId":…}`; `added_at` stamped. Browse all 30 → 31.
- Step 7: branch "From Mark: Spring changes", `parentId: null`, tag "From Mark Andersen", `receivedFrom`
  {name, userId, receivedId, sentAt}; the custom calling kept its id (no clash). Go to this scenario
  replayed Fay → Primary President, Grace → Choir Librarian, Alan → Elders Quorum Secretary. Dana's
  empty, never-started "Scenario" was dropped rather than parked (cs3's existing rule). Marking Jonah ok
  → stored v3, history 4 (3 assigns + the toggle).
- Step 8: the bishop's workspace stayed v1, three moves; on screen Jonah still "needs attention"; no
  Sent to you card for him.
- Step 10: first tap made no request and showed "Confirm?"; the second sent one PATCH; the row left and
  stayed gone after a reload, and the card disappeared with it.
- Step 11: counselor1 has no Sent to you card; Scenarios shows "From Mark: Spring changes" LIVE with its
  tag.
- Database: Dana's row `added_at` 08:40:52, Owen's `dismissed_at` 08:43:46. Counselor2's own client
  reads exactly one row — Owen's. Six cs4/cs-save audit rows carry ids, versions and a move count only.
- Clerk: `POST /api/calling-sandbox/sent` → 403, `PATCH /api/calling-sandbox/received/<id>` → 403, both
  "You do not have permission to do that."

Not proved: real data unchanged. The members / ward_role_assignments fingerprint was taken before the
re-seed (which regenerated every id), so it cannot be compared; no sandbox file can write those tables
(`tests/lib/callingSandboxSites.test.ts`).
