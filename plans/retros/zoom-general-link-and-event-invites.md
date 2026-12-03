---
id: zoom-general-link-and-event-invites
type: feature
iter: ITER-067 ITER-071
commits: ["e393291"]
date: 2026-12-03
files:
  - supabase/migrations/109_zoom_general_link.sql
  - lib/zoom/generalLink.ts
  - lib/zoom/generalLinkMessage.ts
  - lib/zoom/generalLinkShareRow.ts
  - lib/zoom/joinLinkQr.ts
  - lib/zoom/zoomView.ts
  - lib/validation/zoom.ts
  - app/api/zoom/general-link/route.ts
  - app/api/zoom/general-link/email/route.ts
  - app/api/zoom/general-link/shares/route.ts
  - app/api/zoom/general-link/shares/[id]/route.ts
  - app/(app)/zoom/GeneralLinkSection.tsx
  - app/(app)/zoom/GeneralLinkHandoff.tsx
  - app/(app)/zoom/GeneralLinkModal.tsx
  - app/(app)/zoom/FixShareRecipientModal.tsx
  - app/(app)/zoom/HandOutModal.tsx
  - app/(app)/zoom/InviteesPanel.tsx
  - app/(app)/zoom/CollapsibleHeading.tsx
  - app/(app)/zoom/QrCodeFigure.tsx
  - app/(app)/zoom/ZoomTabs.tsx
related: [zoom-link-pool-and-invitees, zoom-link-email-and-text, zoom-self-registration]
---

## What was done
Each ward has one **general Zoom link** (Zoom's registration page, made to be passed around). Any
bishopric member saves, changes or turns it off on the Invitees tab, and the other two are notified
(migration 109, versioned rows, `join_url` hidden by a column grant). **Give a Zoom link** now offers
*Their own link / The ward's general link* while a link is saved. The general link goes to a person
or to an **event** (ITER-067, such as the Primary program) with an editable message and a 1024px QR
PNG. Every hand-out is recorded as a share, which is never deleted and whose recipient can be
corrected. Walking scenario 108 added: a correction shows in place, a turned-off link reads as turned
off, and the Invitees sections collapse, with the collapsed state stored on the account.

## Key decisions
- **An event hands out the general link, never a pool link**: a pool link belongs to one registrant.
  An event is the audience of a share, not a kind of invitee, so ITER-067's per-invitee switch was
  not built.
- **Versions, not overwrites**: each share points at the version it sent, so changing the link never
  rewrites history. A share row is created by the first send button pressed, and `methods` records
  the presses, not proof of delivery.
- **Bishopric-only SELECT with no write policy, and one querying file** (`lib/zoom/generalLink.ts`,
  held by `tests/lib/zoomGeneralLinkSites.test.ts`). The clerk and executive secretary see none of it,
  unlike the pool.
- **Found walking scenario 108 (defect 108-D1)**: Show more rows were kept while the first page's ids
  and methods were unchanged, so a correction (which changes neither) stayed stale until a reload. The
  section now overlays corrections locally (`applyShareCorrection()`).
