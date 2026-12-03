---
name: Zoom general link and event invites
scope: ITER-071
part: 1
tags: [zoom, full, security, phone]
prerequisites: none
---

## Purpose

Walks saving, sharing and correcting the ward's **general Zoom link**, an **event invite** with a
print-quality PNG and an editable message, and the clerk's view of nothing. The RLS and route tests
prove the rules; this proves the screens say them at phone width. Seeding helps because the shares
list, a share on an earlier version and a corrected share are slow to build by hand.

Covers ITER-071 and ITER-067 (plans/zoom-general-link-and-event-invites.md, slices ga–gc).

## Seed Data

| Entity | Detail |
|---|---|
| Ward | Harness Test Ward, no release list (Zoom is released) |
| Bishop | Mark Andersen — `bishop@` |
| 1st Counselor | Dana Whitmore — `counselor1@` (saved the current link yesterday) |
| 2nd Counselor | Owen Pryce — `counselor2@` |
| Ward Clerk | Sarah Brooks — `clerk@` |
| Executive Secretary | Paul Nguyen — `execsec@` |
| Member | Rose Tanner — phone 555-301-2244, email rose.tanner@example.org |
| Invitee | Grace Holt, holding pool link "Guest 01" (for the personal Show QR code step) |
| General link | Earlier version (replaced yesterday) and the current one, `https://us06web.zoom.us/webinar/register/WN_scenario108` |
| Shares (12) | 8 people on the current link; "Primary Program" (event: QR · Downloaded · Copied); one with nobody named; Hannah Price (corrected); Ruth Calder on the **earlier** link (oldest) |

Every address ends `@harness.wardleadershiptools.test`.
**Password:** the value of `HARNESS_TEST_PASSWORD` in your env file.

## Steps

1. `npm run seed -- zoom/scenario-108-zoom-general-link`
2. `npm run dev`, then open http://localhost:3000 at **375px wide**.
3. As the **2nd counselor**: Zoom → **Invitees**. Read the **General link** section below the people
   list. Press **Show more**.
4. **Change** → paste `https://us06web.zoom.us/webinar/register/WN_scenario108_changed` → **Save**.
5. **Give a Zoom link** → **The ward's general link** → pick **Rose Tanner** → **Continue** →
   **Text it**. Press **Done**.
6. **Give a Zoom link** → **The ward's general link** → **An event** → "Christmas Program" →
   **Continue** → **Show QR code** → **Download PNG**. Add a sentence to the message, then
   **Copy message**. Press **Done**.
7. On the nobody-named share, **Fix who for** → **A person** → type "Walk Visitor" → **Save**.
8. Tap **Grace Holt** → **Show link** → **Show QR code**.
9. Sign in as the **ward clerk** and open Zoom → **Invitees**.
10. Read the bishopric's notification rows in the database (the bell has no feed until P12, so there is no screen for this yet).
11. As the bishop: **Turn off** the general link, then press **Give a Zoom link**.
12. Tap the **Have a link** and **General link** headings to collapse them, then reload the page.

## Verification Checklist

### Machine-checkable

- [ ] The section shows "Saved by Dana Whitmore · <yesterday>" and 10 shares, newest first; Show more reveals the remaining 2
- [ ] The Ruth Calder share (on the earlier version) carries the "Earlier link" chip
- [ ] After Change, the bishop and counselor 1 each have a "Zoom general link changed" notification; counselor 2 does not
- [ ] The Text it share appears at the top: "For Rose Tanner · Texted · Owen Pryce · <today>", and the second text is the changed link alone
- [ ] The event share's row reads "For Christmas Program (event) · Showed QR code · Downloaded QR · Copied message"
- [ ] The downloaded file is named `christmas-program-zoom-qr.png` and is 1024px wide
- [ ] The copied message contains "Christmas Program" and the sentence added before Copy
- [ ] The corrected share reads "For Walk Visitor … · corrected"; the audit row's detail is `{ shareId, changedFields: [...] }` with field names only
- [ ] The corrected row reads "For Walk Visitor" the moment the window closes, with no reload, even though it came from Show more (defect 108-D1)
- [ ] The ward clerk sees the people list and **no** General link section, and no Give a Zoom link button
- [ ] With the general link turned off, the section reads "The general link is turned off." and no row carries "Earlier link"
- [ ] With the general link turned off, Give a Zoom link opens straight on today's form with no choice
- [ ] A collapsed section shows only its heading (with a count for the people sections); after a reload it is still collapsed
- [ ] Typing in the invitee search shows matches even inside a collapsed section
- [ ] A personal link's Show QR code also offers Download PNG, named after the person
- [ ] No audit row and no page's HTML contains `zoom.us/webinar` except inside an open hand-out window
- [ ] No horizontal overflow at 375px; every button is at least 44×44

### Needs a human eye

- [ ] The downloaded PNG scans from a phone when printed about 3 cm wide **(real printer)**
- [ ] At 375px the hand-out window's choice, buttons and message box fit with no sideways scroll **(real phone)**
- [ ] The general greeting reads warmly and makes clear the link can be shared
- [ ] The event message reads well enough to print under the QR code
- [ ] The shares list is easy to scan, and the "Earlier link" chip is understandable
- [ ] Legible in light and dark

## Failure Behavior

- Saving `https://zoom.us.evil.com/…` or any non-zoom.us link answers 400 "Paste the Zoom
  registration link — it starts with https:// and is on zoom.us." and saves nothing.
- The clerk calling `GET|PUT|DELETE /api/zoom/general-link`, `GET|POST /api/zoom/general-link/shares`
  or `PATCH /api/zoom/general-link/shares/[id]` directly gets a 403.
- There is no way to delete a share.

## Walkthrough record

**2026-12-03, driven by Claude** (Playwright against `npm run dev` at 375px, signed in by session
cookie; every write read back with the service role). The human-eye items await the user's review
of the screenshots in `testing/walk-screenshots/108/`.

Observed:
- Step 3: "Saved by Dana Whitmore · 2 Dec 2026"; 10 rows newest first (Leo Jensen … Nobody named);
  Show more added Hannah Price ("Owen Pryce · 3 Dec 2026 · corrected") and Ruth Calder with the
  **Earlier link** chip ("Mark Andersen · 13 Nov 2026"), then disappeared.
- Failure path: `https://zoom.us.evil.com/…` showed "Paste the Zoom registration link — it starts
  with https:// and is on zoom.us." and saved nothing (still 2 versions).
- Step 4: the old version got `replaced_at`, and a new current row was created by Owen. Audit
  `zoom_general_link_saved {generalLinkId, replacedPrevious: true}`. Two notifications, "Zoom general
  link changed", went to the bishop and Dana and none to Owen. The status line read "Saved by Owen
  Pryce · 3 Dec 2026".
- Step 5: Rose's phone and email filled in from the roster. The greeting was "Hi Rose — here is the
  link to watch Harness Test Ward sacrament meeting on Zoom. …", and the second text was the changed
  link alone. One share row, `person`, Rose's member id, `methods: [text]`, on the new version. The
  top row read "For Rose Tanner · Texted · Owen Pryce · 3 Dec 2026" after the refresh, which took
  2–4 seconds on the dev server.
- Step 6: the buttons were ordered Show QR code, Text it, Share, Email it. The download was
  `christmas-program-zoom-qr.png` at 1024×1024. The clipboard held the default message plus " Doors
  open at 6:30.". There was one share row with `methods: [qr, download, copy]`, and the row read "For
  Christmas Program (event) · Showed QR code · Downloaded QR · Copied message".
- Step 7: the database row became `person` "Walk Visitor" with `corrected_by` Owen. Audit
  `zoom_general_link_share_corrected {shareId, changedFields: [recipientKind, displayName]}`.
  **DEFECT 108-D1:** the row on screen kept reading "Nobody named" until a reload. See below.
- Step 8: Grace Holt → Show link → Show QR code offers Download PNG, `grace-holt-zoom-qr.png`, 1024px.
- Step 9: the clerk sees "1 person" and Grace Holt only, with no General link section and no Give a
  Zoom link. A direct GET, PUT or DELETE on `/general-link`, a GET or POST on `/shares`, and a PATCH
  on `/shares/[id]` each answered **403**. A DELETE on `/shares/[id]` answered **405** because no
  such route exists. Nothing changed.
- Step 11: the confirm read "Turn off the general link? Give a Zoom link will only offer personal
  links until a new one is saved." After turning off, 0 versions were current, the audit was
  `zoom_general_link_turned_off {}`, and Dana and Owen were notified. The section read "No general
  link saved yet." Give a Zoom link opened on the personal form with no choice.
- No audit row in the ward contains `zoom.us/webinar`. Page HTML contained it only while a hand-out
  window was open. At 375px the overflow was 0 on the tab and the hand-out window, and no control was
  under 44×44. Dark theme was applied on reload (`15-section-dark-375.png`, `16-event-dark-375.png`).

**DEFECT 108-D1: a share corrected from the Show-more page keeps its old text on screen.**
`GeneralLinkSection` keeps the Show-more rows while the first page's ids and methods are unchanged,
and a correction changes neither. Reproduce: Show more → Fix who for on "Nobody named" → A person →
"Walk Visitor" → Save. The database is right, but the row reads "Nobody named" until a reload.
Rows on the first page are unaffected.

**Checklist corrections:**
- Step 8 asked to open "any invitee with a link (or give one)", but the seed had no pool links, so
  no personal link existed and the pool was empty. The seed now adds Grace Holt holding "Guest 01".
  Rows were inserted by hand for this walk, and a fresh seed was then run to prove it.
- Step 10 asked to open notifications as the bishop, but the bell is a placeholder until P12. The
  step now reads the rows, which the walk did after steps 4 and 11.

**Not walked:** the real phone's sms: links and share sheet (the desktop browser has no messaging
app, so the walk copied both texts instead), Email it (no email address on the event, and Resend in
dev), and printing the PNG.

**User review, 2026-12-03:**
- **Judged good:** the general greeting, the event message, the shares list and dark mode.
- **Decided:** fix D1 by updating the corrected row in place (option 1). After a link is turned off,
  the section reads "The general link is turned off." and no row carries "Earlier link".
- **Asked for:** the Invitees tab's sections (Waiting for a link, Have a link, General link) must
  collapse.
- **Deferred:** the printed-PNG scan and the real-phone fit are the user's to test on real hardware
  later.

**Fixes, re-walked by Claude the same day on a fresh seed at 375px:**
- **D1.** Show more → Fix who for on "Nobody named" → "Walk Visitor" → Save. The row read "For Walk
  Visitor · … · corrected" the moment the window closed, 3.9s after Save on the dev server, with no
  reload (`18-d1-fixed-375.png`). `tests/components/zoom/GeneralLinkSection.test.tsx` was proved
  able to fail with the in-place update disabled.
- **Turned off.** The bishop's Turn off showed "The general link is turned off.", with 0 "Earlier
  link" chips and overflow 0 (`19-turned-off-soft-375.png`).
- **Collapse.** Collapsing Have a link and General link showed "Have a link (1)" and "General link",
  each `aria-expanded=false`, and Change was hidden. After a reload the Invitees tab reopened with
  both still collapsed, stored on the account in the `zoom` page view (`17-collapsed-375.png`).
- **Not walked:** searching while a section is collapsed. The search box appears only above 10
  invitees and the seed has one. The rule is in `InviteesPanel` (a typed search opens every section)
  and is not covered by a test.
