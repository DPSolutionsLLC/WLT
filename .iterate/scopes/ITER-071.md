# ITER-071: Share the ward's general Zoom link from the Invitees tab

**Type:** Modification
**Status:** Completed
**Completed:** 2026-12-03
**Commit:** e393291
**Plan:** plans/zoom-general-link-and-event-invites.md
**Created:** 2026-12-02

## Summary
Let the bishopric save one **general Zoom link** for the ward (Zoom's own registration page, which a
person uses to register with Zoom themselves) and share it from the **Give a Zoom link** window, with
the same send options as a personal link. Each share is recorded, and the record is shown to the
bishopric in its own short section on the Invitees tab.

## Context
Raised by the user (2nd counselor) on 2026-12-02. Not everyone needs a personal link from the pool:
sometimes the bishopric just wants to hand somebody the ward's general registration link and let Zoom
do the rest, without going through the app's pool or its public sign-up page. The link changes from
time to time, so it must be editable in the app rather than hardcoded. It is used by the bishop and
his counselors.

## Current Behavior
- **Give a Zoom link** (Invitees tab, bishopric only) is one path: name the person (roster member or
  typed name), save them as an invitee, and take the next free **personal** link from the Link pool.
  It is then handed over with Text it / Share / Email it / Show QR code. An empty pool saves the
  person as waiting, with a to-do.
- The app stores no ward-wide Zoom link of any kind. Every join link is a personal registrant link in
  the pool.
- The Invitees tab is readable by the bishopric, the ward clerk and the executive secretary. Only the
  bishopric's routes ever return a URL.

## Desired Outcome
- **One saved general link per ward.** Any bishopric member can save it and change it from inside the
  app. Nothing is hardcoded.
- **A second option in the Give a Zoom link window:** share the general link instead of giving a
  personal one. The existing personal-link flow is unchanged.
  - **Hidden when no general link is saved.**
- **The same send options as a personal link:** Text it, Share, Email it, Show QR code. Email needs an
  address for the person: a roster member's email on file, or one typed in.
- **Who it was for is optional:** a roster member, a typed name, or nothing at all.
- **Every share is recorded**, even with no name: which bishopric member shared it, when, and who it
  was for when given.
- **A separate short section on the Invitees tab** ("General link shared" or similar) lists those
  shares. It is **bishopric only**: the ward clerk and executive secretary do not see it.
- **Done looks like:** a counselor saves the ward's Zoom registration link, opens Give a Zoom link on a
  visit, chooses the general link, optionally picks the person from the roster, texts it to them, and
  then sees "shared by [counselor], [date], for [person]" in the new section. Changing the saved link
  later changes what the next share sends.

## Scope Notes
- **Not a pool link and not an invitee.** A general-link share takes nothing from the pool, creates no
  invitee row, and puts no "Give ___ a Zoom link" to-do anywhere. It must not appear in the Invitees
  list of people holding personal links.
- **ITER-053's link rules should carry over:** the general URL reaches a browser only for the
  bishopric, never enters an audit row, and is not stored in the browser. Whether the general link
  needs that much protection (it is meant to be passed around) is a planning question, but the
  ward clerk and executive secretary should not see it, since they do not see the share history.
- **Changing the link does not rewrite history.** Past shares keep their record; planning decides
  whether a share remembers which version of the link it sent.
- **Related to ITER-067** (general invites with a ready-made message and a PNG QR download). ITER-067
  makes a pool link serve many viewers and notes that if Zoom allows a personal link on only one
  device, "the planned fix is to change which link a general invite hands out". **This item's general
  link may be that fix.** Plan the two together, or decide which link ITER-067's general invite uses.
- **ITER-054 (attendance):** a person who registers through the general link registers with Zoom
  directly, so attendance cannot attach to an app invitee for them.
- Not in scope: Zoom API, the public sign-up page, the Link pool, personal links.

## Open Questions
- Can a share record be removed or edited (a wrong name, a mistaken share), or is it permanent?
- How many shares does the section show, and in what order (newest first, last N with "show more")?
- Should a share record the method (text, share, email, QR), or only that it was shared?
- Does saving or changing the general link notify the other bishopric members (CLAUDE.md §7: any admin
  change notifies the other two)?
- Should ITER-067's general invite use this link instead of a pool link?
