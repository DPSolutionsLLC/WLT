# Plan: Zoom general link, event invites and print-quality QR codes

**Created:** 2026-12-02
**Type:** feature
**Scope refs:** ITER-067 ITER-071
**Structure:** Unified (three slices, three commits: `ga` → `gb` → `gc`)

## Overview

The bishopric gets one **general Zoom link** per ward: Zoom's own registration page, made to be
passed around. Any bishopric member can save, change or turn it off on the Invitees tab, and the
other two are notified. **Give a Zoom link** gains a second path: *share the ward's general link*
with a person, with an **event** (the Primary program), or with nobody named. It uses the same send
options as a personal link: Text it, Share, Email it, Show QR code. Every share is recorded,
including how it was sent, in a **bishopric-only** "General link shared" section on the Invitees tab.

ITER-067's needs are met on top of that:
- every QR code in the Zoom module can be **downloaded as a print-quality PNG**;
- an **event** share shows an **editable ready-made message** with Copy.

### Decisions settled with the user (2026-12-02, at the start of planning)

- **D1 — An event invite hands out the GENERAL link, never a pool link.** A pool link is a personal
  Zoom registrant link. The app's own message says "please don't share it", and Zoom may drop the
  first viewer when a second person uses it. ITER-067's planned fix ("change which link a general
  invite hands out") is therefore applied from the start. **ITER-067's "General invite switch on an
  invitee" is NOT built.** An event is the audience of a general-link share, not a kind of invitee.
  The existing hand-made invitee "General – Primary Program" stays an ordinary invitee holding its
  pool link. Nothing migrates it, and the user can leave it as is.
- **D2 — A share record is never deleted. Any bishopric member may correct who it was for.**
  This follows the "never destroy what somebody wrote" convention. A correction is audited with the
  field names only.
- **D3 — A share records HOW it was sent.** The record stores which send buttons were pressed:
  `text`, `share`, `email`, `qr`, `download`, `copy`. The app cannot see whether a text was actually
  sent, so the wording is about buttons pressed ("Texted" means the Text it button opened the
  phone's messages). One share row is made per hand-out, and each later button press is added to it.
- **D4 — Saving, changing or turning off the general link notifies the other two bishopric members**
  in the app. This uses the existing `notifyOtherBishopric()` (trigger `admin_setting_changed`), so
  **no new notification trigger and no trigger-list change** is needed.

### Assumptions made in planning (the user may overrule; none changes the schema)

- **A1** — The shares section shows the **newest first**, the first 10, then **Show more** (10 at a
  time).
- **A2** — The sign-up page's existing **Download QR** (Registration settings) moves to the same
  print-quality raster. This answers ITER-067's first open question with "yes, for consistency", at
  the cost of one constant.
- **A3** — An **event** share leads with **Show QR code**, Download PNG and the editable message.
  Text it, Share and Email it are still offered (ITER-067's second open question).
- **A4** — **A share remembers which version of the link it sent.** Saving a new link inserts a new
  version row and stamps the old one replaced. Each share points at the version it used, so
  "changing the link does not rewrite history" is a database fact.
- **A5** — An **email address typed for a general-link email is not stored.** It is sent to the
  server, used once, and discarded. Only the `email` method is recorded.
- **A6** — The general link must be `https://` on a `zoom.us` host (or a subdomain of it). It is
  **not** passed through `normalizeZoomJoinUrl()`: that rewrite is for pool join links, and a
  registration page must be stored exactly as pasted.

### Success criteria

1. A counselor saves the ward's Zoom registration link on the Invitees tab. The other two bishopric
   members get an in-app notification.
2. On a visit, Give a Zoom link → *The ward's general link* → picks Ann Lee from the roster → Text it
   opens the phone's messages with a greeting, then the link. The "General link shared" section then
   reads "For Ann Lee · Texted · Daniel Peterson · 2 Dec 2026".
3. Give a Zoom link → general link → *An event* "Primary Program" → Show QR code → Download PNG
   saves `primary-program-zoom-qr.png`, which scans when printed at 2–3 cm. The editable message
   reads "Scan to watch the Primary Program on Zoom…" and Copy puts it on the clipboard.
4. Changing the saved link changes what the **next** share sends. Older share rows still point at
   the version they sent.
5. The ward clerk and executive secretary see neither the general-link section nor any share. The
   database refuses them both tables (RLS test), and no signed-in client, the bishop included, can
   select the URL column (42501).
6. With no general link saved, the hand-out window shows no choice at all: it looks and works
   exactly as today.
7. Every Show QR code in the Zoom module, personal links included, has a **Download PNG**.

## Relevant Files

**Slice ga — print-quality QR download (ITER-067)**
- `lib/zoom/joinLinkQr.ts` — modify — add `urlQrPrintDataUri()` (1024px raster, same EC "M", quiet zone 4, black on white) and the pure `qrDownloadFileName()`
- `app/(app)/zoom/QrCodeFigure.tsx` — create — the QR image, its caption and the **Download PNG** link. Shared by the personal and general hand-outs
- `app/(app)/zoom/LinkHandoff.tsx` — modify — render `QrCodeFigure` in place of its inline `<figure>`, with a download named after the invitee
- `app/(app)/zoom/RegistrationSettingsModal.tsx` — modify — the existing Download QR uses the print raster (A2). The on-screen image is unchanged
- `tests/lib/zoomQrDownload.test.ts` — create
- `tests/components/zoom/LinkHandoff.test.tsx` — modify — Download PNG appears beside the QR

**Slice gb — the general link and its record (ITER-071), migration 109**
- `supabase/migrations/109_zoom_general_link.sql` — create
- `types/database.ts` — regenerate (`npm run db:types`), never hand-edit
- `lib/access/releasedModules.ts` — modify — add both new tables to the `zoom` module's `tables`
- `lib/validation/zoom.ts` — modify — `generalLinkUrlSchema`, `setGeneralLinkSchema`, `createGeneralLinkShareSchema`, `updateGeneralLinkShareSchema`, `generalLinkShareIdSchema`, `GENERAL_LINK_SHARE_METHODS`
- `types/domain.ts` — modify — `ZOOM_GENERAL_LINK_SHARE_METHODS` and `ZoomGeneralLinkRecipientKind`, next to the existing Zoom constants
- `lib/zoom/generalLink.ts` — create — the ONLY module that queries `zoom_general_links` / `zoom_general_link_shares`
- `lib/zoom/generalLinkShareRow.ts` — create — pure wording for one share row and the status line
- `app/api/zoom/general-link/route.ts` — create — `GET` (the URL, bishopric only), `PUT` (save or change), `DELETE` (turn off)
- `app/api/zoom/general-link/shares/route.ts` — create — `POST` (record a share and its first method)
- `app/api/zoom/general-link/shares/[id]/route.ts` — create — `PATCH` (add a method, or correct who it was for)
- `app/(app)/zoom/GeneralLinkSection.tsx` — create — the bishopric-only section: status line, Save / Change / Turn off, and the shares list with Show more and "Fix who for"
- `app/(app)/zoom/GeneralLinkModal.tsx` — create — paste or change the link
- `app/(app)/zoom/FixShareRecipientModal.tsx` — create — correct who a share was for
- `app/(app)/zoom/InviteesPanel.tsx` — modify — render `GeneralLinkSection` for `canManage` only
- `app/(app)/zoom/ZoomTabs.tsx` — modify — pass the new `generalLink` prop through to `InviteesPanel`
- `app/(app)/zoom/page.tsx` — modify — read the general-link status and the shares for `canManageInvitees` only
- `tests/rls/zoom-general-link.test.ts` — create
- `tests/routes/zoom-general-link.test.ts` — create
- `tests/lib/zoomGeneralLinkValidation.test.ts` — create
- `tests/lib/zoomGeneralLinkShareRow.test.ts` — create
- `tests/lib/zoomGeneralLinkSites.test.ts` — create — source-reading guard: only `lib/zoom/generalLink.ts` names the two tables
- `testing/infrastructure/seedUtils.ts` — modify — `seedZoomGeneralLink()` and `seedZoomGeneralLinkShare()`, plus both tables in the cleanup list

**Slice gc — sharing it from Give a Zoom link (ITER-071 + ITER-067's message)**
- `lib/zoom/generalLinkMessage.ts` — create — pure, import-free: `buildGeneralLinkGreeting()`, `buildEventInviteMessage()`, `buildGeneralLinkEmail()`
- `app/api/zoom/general-link/email/route.ts` — create — `POST` sends the general link by email and records the `email` method
- `app/(app)/zoom/HandOutModal.tsx` — modify — a first choice *Their own link* / *The ward's general link*, shown only when a general link is saved
- `app/(app)/zoom/GeneralLinkHandoff.tsx` — create — the general path: who it is for, then Text it / Share / Email it / Show QR code (+ Download PNG), and for an event the editable message with Copy. It records each press
- `app/(app)/zoom/InviteesPanel.tsx` — modify — tell `HandOutModal` whether a general link is saved
- `tests/lib/zoomGeneralLinkMessage.test.ts` — create
- `tests/routes/zoom-general-link-email.test.ts` — create
- `tests/components/zoom/GeneralLinkHandoff.test.tsx` — create
- `tests/components/zoom/HandOutModal.test.tsx` — create (none exists): the choice is absent with no general link
- `testing/scenarios/zoom/scenario-108-zoom-general-link/scenario.md` + `seed.ts` — create

**Documentation (in the slice that makes each true)**
- `CLAUDE.md` §9 — modify (gb, extended in gc) — one entry next to the ITER-053/052 Zoom entries
- `plans/prototype/module-map.md` — modify (gb) — the Zoom row and the §6 Zoom navigation row
- `FEATURES.md`, `SPEC.md` — modify (gc) — the Zoom module's general link and shares
- `.iterate/scopes/ITER-067.md` — modify (gb) — record D1: the invitee switch is superseded

## Dependencies

- **No new libraries.** `qrcode` is already installed and the PNG is a data URI.
- **Reuse:**
  - `canManageInvitees()` is the write and URL boundary (`lib/zoom/access.ts`).
  - `notifyOtherBishopric()` handles D4.
  - `writeAuditLog()` writes the audit rows.
  - `respondToRouteError()` and `readJsonBody()` handle route errors and bodies.
  - `assertPickableMember()` checks a roster pick.
  - `SmsHandoff` is the Text it control.
  - `InviteeFields`' roster/typed picker pattern (`MemberPicker`, `wholeWard`) is reused.
  - `getResendClient()` / `emailConfiguration()` come through a general-link sibling of `sendJoinLinkEmail()`; `NO_REPLY_SENTENCE` is reused.
  - `readWardName()` follows the existing route-local pattern.
  - The `Modal`, `Button`, `FormError` and `Card` primitives are reused.
- **Database:** migration 109 on the hosted project (`npm run db:push`), then `npm run db:types`.
- **No environment variable changes.**

## Known Pitfalls (from retro context)

- **zoom-link-pool-and-invitees.** The URL is a capability.
  - Hide `join_url` from `authenticated` with a column grant, and **name columns in every select**: `select("*")` is a 42501.
  - The URL never enters an audit row, a log line or browser storage.
  - An assign or record failure after a successful write must still audit the write that happened. The retro found a skipped audit row exactly there.
- **zoom-self-registration (z3b).** `writeAuditLog()` redacts any detail key containing `note`, `token`, `key` and similar.
  - Do not name an audit key `hasNote` or `tokenCount`. Use `recipientKind`, `method`, `changedFields`, `generalLinkId`.
  - `decline_note`'s fix (migration 098) is the precedent for the column revoke.
- **zoom-self-registration ("What broke").** PostgREST cannot self-embed through a composite `(id, ward_id)` FK.
  - Read the sharer's name through the single-column `shared_by → users` FK embed, as `zoom_invitees` does with `assigned_by` (`assigner:users!…_fkey`).
  - Read the version through a separate query if an embed fails.
- **zoom-self-registration (walk).** A negative test must be refused for the reason under test.
  - The ward-clerk RLS assertions must use a fully valid row, so the only thing refusing it is the policy.
  - The schema tests for a bad URL must pass every other field.
- **zoom-link-email-and-text.**
  - Never shorten or wrap the link.
  - Text it is two messages, the greeting and then the link alone, so the link previews as a card.
  - Email puts the link behind a button, and the plain-text part carries it in full.
  - The browser never sends the URL to the email route; the server reads it.
- **zoom-remote-links.** The Zoom panels render from props and refresh with `router.refresh()`, because the panel remounts from server data on each tab switch. Do not hold the shares list in client state across a write.
- **design-system / 375px.** The Zoom tab row already scrolls at 375px (a zoom-self-registration follow-up).
  - The new section and the hand-out choice must not widen it.
  - Check the hand-out window at 375px: the scenario 095 walk found Give link below the fold.
- **CLAUDE.md §9 (060-D2).** A table with a SELECT policy and **no write policy** is the house shape (`zoom_invitees`, `sunday_music`, `access_requests`). Do not add a write policy "for convenience". The service-role routes behind `canManageInvitees()` are the write boundary.
- **Rule 12.** Every date formatter names its zone. A share's stamp is a "when did this happen" date, so it uses **UTC date-only**, the same `en-GB` format as `inviteeRow.ts`. `tests/lib/explicitTimeZone.test.ts` fails otherwise.

## Tasks

### Slice ga — print-quality QR download (ITER-067)

#### Task ga1: A print raster and a file name
**File:** `lib/zoom/joinLinkQr.ts` (modify)
**Action:** Add a print-sized variant and a pure file-name helper. The existing functions stay unchanged.
**Details:**
- `const PRINT_RASTER_WIDTH = 1024;`
  - Why 1024: printed at 3 cm this is about 870 DPI, so the module edges stay hard. It keeps the same error correction `"M"`, quiet zone 4, and pure black on white as `lib/pdf/qrCode.ts`, whose header explains why. Do not change any of those.
- `export async function urlQrPrintDataUri(url: string): Promise<string>`
  - It goes through the same option builder as `urlQrDataUri` with the larger width.
  - Refactor the options into one private `qrOptions(width)`, so the two cannot drift.
  - Keep the empty-link refusal.
- `export function qrDownloadFileName(label: string | null): string`
  - Lower-case, non-alphanumerics become `-`, runs collapse, ends trimmed, capped at 60 characters, then `-zoom-qr.png`.
  - Blank or null gives `zoom-qr.png`.
  - Examples: `"Primary Program"` → `primary-program-zoom-qr.png`; `"Ann Lee"` → `ann-lee-zoom-qr.png`; `"General – Primary Program"` → `general-primary-program-zoom-qr.png`.
  - Pure and browser-safe. It never takes an id, so the scope's "not a raw id" holds.

#### Task ga2: One QR figure with a download
**File:** `app/(app)/zoom/QrCodeFigure.tsx` (create, `"use client"`)
**Action:** Extract the QR display from `LinkHandoff` and add **Download PNG**.
**Details:**
- Props: `{ url: string; alt: string; caption: string; downloadLabel: string | null; onDownload?: () => void }`.
- On mount, draw **two** data URIs:
  - the existing 320px `urlQrDataUri` for the on-screen image (unchanged look);
  - `urlQrPrintDataUri` for the download.
  Draw them together, and show an error sentence ("Could not draw the QR code. Use Text it instead.") with `console.error` on failure. Never `catch {}`.
- The download is an `<a href={printDataUri} download={qrDownloadFileName(downloadLabel)}>`.
  - Style it exactly like the existing Download QR anchor in `RegistrationSettingsModal.tsx` (lines ~195–205): `min-h-11`, secondary look. Copy those classes; do not invent new ones.
  - Label: **Download PNG**.
  - Its `onClick` calls `onDownload?.()`, which `gc` uses to record the `download` method.
- The comment carries the iPhone note: Safari 13+ honours `download` on a data URI. Older iPhones open the image instead, where a long-press saves it. Either way the person gets the image.

#### Task ga3: The personal hand-out uses it
**File:** `app/(app)/zoom/LinkHandoff.tsx` (modify)
**Action:** Replace the inline `<figure>` (and its QR state) with `<QrCodeFigure url={joinUrl} alt={…} caption="Have them scan this with their phone camera." downloadLabel={displayName} />`.
**Details:**
- `showQr()` now only sets the mode, because the figure draws itself.
- Remove `qrDataUri` state and the `joinLinkQrDataUri` import if unused.
- **Leave `joinLinkQrDataUri` exported** in `joinLinkQr.ts` if anything else imports it (grep first).
- The header comment's URL rules still hold. A downloaded PNG is the leader deliberately saving it, which ITER-067's scope says is fine; add that one sentence.

#### Task ga4: The sign-up QR downloads at print quality (A2)
**File:** `app/(app)/zoom/RegistrationSettingsModal.tsx` (modify)
**Action:** Draw a second, print-raster data URI with `urlQrPrintDataUri(registrationUrl)` and point the existing **Download QR** anchor's `href` at it.
**Details:** The on-screen 200px image keeps the 320px URI. The file name stays `zoom-sign-up-qr.png`. No other change.

### Slice gb — the general link and its record (ITER-071)

#### Task gb1: Migration 109
**File:** `supabase/migrations/109_zoom_general_link.sql` (create)
**Action:** Two tables, grants, policies, and two service-role functions. Write a header comment in the style of 095 that states D1–D4, A4 and the "SELECT policy and no write policy" rule.
**Details:**

```sql
-- 109a. zoom_general_links — versions of the ward's one general link (A4)
create table zoom_general_links (
  id          uuid        primary key default gen_random_uuid(),
  ward_id     uuid        not null references wards (id) on delete cascade,
  join_url    text        not null check (join_url ~ '^https://([^/?#\s]+\.)?zoom\.us(/|$)'
                                          and char_length(join_url) <= 2000),
  created_by  uuid        references users (id) on delete set null,
  created_at  timestamptz not null default now(),
  replaced_at timestamptz,
  replaced_by uuid        references users (id) on delete set null,
  unique (id, ward_id)
);
create unique index zoom_general_links_one_current
  on zoom_general_links (ward_id) where replaced_at is null;

-- 109b. zoom_general_link_shares — one row per hand-out (D2, D3)
create table zoom_general_link_shares (
  id              uuid        primary key default gen_random_uuid(),
  ward_id         uuid        not null references wards (id) on delete cascade,
  general_link_id uuid        not null,
  shared_by       uuid        references users (id) on delete set null,
  shared_at       timestamptz not null default now(),
  recipient_kind  text        not null check (recipient_kind in ('nobody', 'person', 'event')),
  member_id       uuid,
  display_name    text        check (display_name is null or length(btrim(display_name)) between 1 and 120),
  event_name      text        check (event_name is null or length(btrim(event_name)) between 1 and 120),
  methods         text[]      not null default '{}'
                  check (methods <@ array['text','share','email','qr','download','copy']::text[]),
  corrected_by    uuid        references users (id) on delete set null,
  corrected_at    timestamptz,
  constraint zoom_general_link_shares_recipient check (
    (recipient_kind = 'nobody' and member_id is null and display_name is null and event_name is null)
    or (recipient_kind = 'person' and display_name is not null and event_name is null)
    or (recipient_kind = 'event'  and event_name is not null and member_id is null and display_name is null)),
  foreign key (general_link_id, ward_id) references zoom_general_links (id, ward_id),
  foreign key (member_id, ward_id) references members (id, ward_id) on delete set null (member_id)
);
create index zoom_general_link_shares_ward_shared_idx on zoom_general_link_shares (ward_id, shared_at desc);
```

- **`display_name` is a snapshot** kept beside `member_id`, for the same reason as `zoom_invitees`.
- **Policies:** RLS is enabled on both tables.
  - SELECT only, `to authenticated`, `using (ward_id = current_ward_id() and is_bishopric())`. There is **no clerk or executive-secretary arm**; the scope says they must not see it.
  - **No INSERT, UPDATE or DELETE policy** on either table.
  - Add a restrictive `…_module_released` policy on each, copying 095's exactly (`ward_module_released('zoom')`).
- **Column grant on `zoom_general_links`:**
  - `revoke select … from authenticated, anon`;
  - `grant select (id, ward_id, created_by, created_at, replaced_at, replaced_by) … to authenticated`.
  - Comment on the table: "name your columns, never select(\"*\")".
- **`set_zoom_general_link(p_ward_id uuid, p_actor uuid, p_url text) returns uuid`**
  - `security definer`, `set search_path = public, pg_temp`.
  - In one statement block: stamp the current row `replaced_at = now(), replaced_by = p_actor`, then insert the new one and return its id. The partial unique index makes two concurrent saves fail one rather than leave two current links; the loser gets a sentence from the route.
  - If the current row already holds exactly `p_url`, return its id unchanged (a no-op save).
- **`clear_zoom_general_link(p_ward_id uuid, p_actor uuid) returns boolean`** — stamps the current row. `found` gives true if there was one.
- **Grants on both functions:** `revoke all … from public, anon, authenticated`, then `grant execute … to service_role` (095's exact four lines).
- **No `HELD_BACK_UNTIL_DEPLOYED` entry is needed.** Nothing deployed selects a column this drops.

#### Task gb2: Types and the release catalog
**Files:** `types/database.ts` (regenerate), `types/domain.ts`, `lib/access/releasedModules.ts` (modify)
**Details:**
- After `npm run db:push`, run `npm run db:types`. Never hand-edit `types/database.ts`.
- `types/domain.ts`:
  - `export const ZOOM_GENERAL_LINK_SHARE_METHODS = ["text", "share", "email", "qr", "download", "copy"] as const;` with its type;
  - `export const ZOOM_GENERAL_LINK_RECIPIENT_KINDS = ["nobody", "person", "event"] as const;` with its type.
  - Both must match migration 109's CHECKs (rule 9).
- `releasedModules.ts`: append `"zoom_general_links"` and `"zoom_general_link_shares"` to the `zoom` entry's `tables`. `tests/db/module-release-policies.test.ts` then demands the restrictive policies gb1 created.

#### Task gb3: Validation
**File:** `lib/validation/zoom.ts` (modify)
**Details:** Reuse `inviteeDisplayName`, `inviteePhone` is not needed, and `inviteeEmail` (for gc's email route).
- `generalLinkUrlSchema`: trimmed string, `.max(2000)`, refined by `new URL()` parsing.
  - `protocol === "https:"`, and the hostname is `zoom.us` or ends with `.zoom.us`.
  - Message: "Paste the Zoom registration link — it starts with https:// and is on zoom.us."
  - Not normalized (A6).
- `setGeneralLinkSchema = z.object({ url: generalLinkUrlSchema }).strict()`.
- `generalLinkRecipientSchema`, a discriminated union on `kind`:
  - `{ kind: "nobody" }`
  - `{ kind: "person", memberId: uuid | null, displayName: inviteeDisplayName }`
  - `{ kind: "event", eventName }`, where `eventName` is trimmed, 1–120 characters, with the message "Enter the event's name."
- `createGeneralLinkShareSchema = z.object({ recipient: generalLinkRecipientSchema, method: z.enum(ZOOM_GENERAL_LINK_SHARE_METHODS), generalLinkId: z.uuid() }).strict()`.
  - `generalLinkId` is the version the client was shown (A4).
- `updateGeneralLinkShareSchema`: a union of `{ addMethod: method }` OR `{ recipient: generalLinkRecipientSchema }`, `.strict()` each, so a single PATCH never does both.
- `generalLinkShareIdSchema = z.uuid("That share is not one this page knows about.")`.

#### Task gb4: The one library
**File:** `lib/zoom/generalLink.ts` (create)
**Action:** The **only** module that names either table. Its header states that, and gb's source-reading test holds it.
**Details:** `type Client = SupabaseClient<Database>`. Every service-role call filters `ward_id` (rule 1). Every error is logged with ids only (never the URL) and rethrown with a sentence.
- `export type GeneralLinkStatus = { id: string; savedByName: string | null; savedAt: string } | null`
- `readGeneralLinkStatus(supabase: Client): Promise<GeneralLinkStatus>`
  - Uses the **caller's** client (the bishopric's RLS).
  - Names its columns: `id, created_at, saver:users!zoom_general_links_created_by_fkey (first_name, last_name)`, with `.is("replaced_at", null)` and `.maybeSingle()`.
  - Check the generated FK constraint name in `types/database.ts` before relying on it.
- `readCurrentGeneralLinkUrl(wardId, service): Promise<{ id: string; url: string } | null>`
  - Service role. The only read of `join_url`.
- `setGeneralLink({ wardId, actorUserId, url }, service): Promise<{ id: string; changed: boolean }>`
  - Calls the `set_zoom_general_link` RPC.
  - A unique violation (23505) from a concurrent save becomes an `InvalidInputError` that says "Someone else changed the link at the same moment. Refresh and try again."
  - `changed` is false when the returned id equals the current id read beforehand.
- `clearGeneralLink({ wardId, actorUserId }, service): Promise<boolean>`
- `export type GeneralLinkShare = { id; generalLinkId; isCurrentLink: boolean; sharedByName; sharedAt; recipientKind; memberId; displayName; eventName; methods: ShareMethod[]; correctedAt }`
- `listGeneralLinkShares(supabase: Client, { limit, offset }): Promise<{ shares: GeneralLinkShare[]; hasMore: boolean }>`
  - Uses the caller's client, ordered by `shared_at desc`, and fetches `limit + 1` to know `hasMore`.
  - `isCurrentLink` comes from comparing with the status id (passed in, or read once).
- `recordGeneralLinkShare({ wardId, actorUserId, generalLinkId, recipient, method }, service): Promise<string>`
  - First checks that `generalLinkId` is a version **in this ward** (service read by `id` + `ward_id`). A missing version raises `InvalidInputError` ("That link has been changed since you opened this window. Close it and start again.").
  - **A replaced version is still accepted:** the leader really did send what they were shown, and A4 records exactly that.
  - Then it inserts the row with `methods: [method]` and returns its id.
- `addShareMethod({ wardId, shareId, method }, service): Promise<boolean>`
  - Reads the row's `methods`. If the method is already there, returns true (idempotent). Otherwise updates to the array with the method appended.
  - Read-then-write is acceptable here: the only race is one leader's own two quick taps, and gc serializes those client-side.
  - Returns false when the share does not exist, which the route maps to 404.
- `correctShareRecipient({ wardId, shareId, actorUserId, recipient }, service): Promise<{ changedFields: string[] } | null>`
  - Writes `recipient_kind`, `member_id`, `display_name` and `event_name` together, so the CHECK holds, and stamps `corrected_by`/`corrected_at`.
  - `changedFields` lists only the field **names** that changed (`recipientKind`, `memberId`, `displayName`, `eventName`), as `changedInviteeFields()` does.
  - Returns null when not found.

#### Task gb5: Row wording
**File:** `lib/zoom/generalLinkShareRow.ts` (create; pure, imports types only)
**Details:**
- `describeGeneralLinkStatus(status)`: "Saved by Dana Reyes · 2 Dec 2026", or "No general link saved yet."
- `describeGeneralLinkShare(share)` returns `{ forLine, methodsLine, byLine, isOlderLink }`.
  - `forLine`: "For Ann Lee", "For Primary Program (event)", or "Nobody named".
  - `methodsLine` uses the fixed order text, share, email, qr, download, copy, worded "Texted", "Shared", "Emailed", "Showed QR code", "Downloaded QR", "Copied message", joined by " · ".
    - An empty list (it cannot happen through the routes, but the column allows it) reads "No send button pressed".
  - `byLine`: "Daniel Peterson · 2 Dec 2026", plus " · corrected" when `correctedAt` is set.
  - `isOlderLink` drives a small "Earlier link" chip when the share's version is no longer current.
- Use the **UTC date-only** formatter exactly as `inviteeRow.ts` does (rule 12).

#### Task gb6: The routes
**Files:** `app/api/zoom/general-link/route.ts`, `…/shares/route.ts`, `…/shares/[id]/route.ts` (create)
**Pattern:** Copy `app/api/zoom/invitees/route.ts`:
- `requireSessionUser()`;
- `resolveRoleAccess(supabase, user.wardId, user.orgType)`;
- `if (!canManageInvitees(user, roleAccess)) throw new ForbiddenError("zoom.manage_invitees")`;
- parse with Zod via `readJsonBody`;
- write with `createServiceSupabaseClient()`;
- audit with `writeAuditLog(…, supabase)`;
- handle errors with `respondToRouteError(error, { route, fallbackMessage, detail: { wardId, userId } })`.
- `params` is a Promise (Next 16).

Routes:
- **`GET /api/zoom/general-link`** → `{ id, url }` or **404** "No general link is saved yet."
  - No audit, because a read is not a mutation.
  - The response carries `Cache-Control: no-store`.
- **`PUT /api/zoom/general-link`** → `setGeneralLink`.
  - Audit `zoom_general_link_saved` with detail `{ generalLinkId, replacedPrevious: boolean }`. **Never the URL.**
  - When `changed`, call `notifyOtherBishopric({ wardId, actingUserId: user.id, title: "Zoom general link changed", description: "<Name> saved a new general Zoom link for the ward." })` (D4). It must not fail the request; the helper already logs and swallows its own errors by design.
  - Responds `{ status: describeGeneralLinkStatus-shaped data }`.
- **`DELETE /api/zoom/general-link`** → `clearGeneralLink`.
  - **404** when nothing was saved.
  - Audit `zoom_general_link_turned_off` with `{}`, then notify "…turned off the general Zoom link."
- **`POST /api/zoom/general-link/shares`** → `assertPickableMember()` when `recipient.memberId` is set, then `recordGeneralLinkShare`.
  - Audit `zoom_general_link_shared` with `{ shareId, generalLinkId, recipientKind, memberId, method }`.
  - Responds **201** `{ shareId }`.
- **`PATCH /api/zoom/general-link/shares/[id]`**:
  - `{ addMethod }` → `addShareMethod`. Audit `zoom_general_link_share_method_added` with `{ shareId, method }`. 404 if missing.
  - `{ recipient }` → `assertPickableMember` if needed, then `correctShareRecipient`. Audit `zoom_general_link_share_corrected` with `{ shareId, changedFields }` (D2: names only, never values). 404 if missing.
  - No notification for either.
- **There is no DELETE on shares** (D2).

#### Task gb7: The section on the Invitees tab
**Files:** `app/(app)/zoom/GeneralLinkSection.tsx`, `GeneralLinkModal.tsx`, `FixShareRecipientModal.tsx` (create); `InviteesPanel.tsx`, `ZoomTabs.tsx`, `page.tsx` (modify)
**Details:**
- **`page.tsx`:** when `managesInvitees`, add to the `Promise.all`:
  - `readGeneralLinkStatus(supabase)`;
  - `listGeneralLinkShares(supabase, { limit: 10, offset: 0 })`.
  Pass `generalLink: { status, shares, hasMore } | null` through `ZoomTabs` to `InviteesPanel`. Keep the existing comment style: no URL can reach this page.
- **`InviteesPanel`** renders `<GeneralLinkSection …>` **only when `canManage`**, below the people list, under its own `<h2>` **"General link"**. It is a separate section, so it never mixes with the people holding personal links (scope note).
- **`GeneralLinkSection`** contains:
  - the status line, then buttons: **Save the general link** when none is saved; **Change** and **Turn off** when one is (Turn off asks for an in-page confirm: "Turn off the general link? Give a Zoom link will only offer personal links until a new one is saved.");
  - a subheading **"General link shared"** and a compact list (memory: compact UI). Each row shows `forLine`, `methodsLine` and `byLine`, the "Earlier link" chip when relevant, and a small **Fix who for** button opening `FixShareRecipientModal`;
  - **Show more**, which fetches the next 10 from `GET /api/zoom/general-link/shares?offset=N`.
    - Add this `GET` to `shares/route.ts`. It is behind `canManageInvitees`, reads through the **caller's** client, and returns no URL.
    - The rows fetched by Show more are appended in local state. `router.refresh()` after any write resets the list to the first 10, which is fine.
  - When there are no shares: "Nobody has been sent the general link yet."
- **`GeneralLinkModal`:**
  - One `Input` labelled "Zoom registration link", with the hint "The link from Zoom that lets a person register themselves. Anyone with it can sign up to watch."
  - Save calls `PUT`; errors show through `FormError`; on success it calls `router.refresh()` and closes.
  - It **never pre-fills the current URL.** The page does not have it, and fetching it just to edit is unnecessary: Change means paste a new one.
- **`FixShareRecipientModal`:** the same Nobody / A person / An event chooser as gc's (build the chooser as a small shared component, `ShareRecipientFields.tsx`, in this slice so gc reuses it). Save calls `PATCH { recipient }`.

#### Task gb8: Record ITER-067's change of course
**File:** `.iterate/scopes/ITER-067.md` (modify)
**Action:** Under Scope Notes, add "**Superseded in planning 2026-12-02 (D1):** an event invite shares the ward's general link (ITER-071); the invitee switch is not built." Leave Status alone.

### Slice gc — sharing it from Give a Zoom link

#### Task gc1: The words
**File:** `lib/zoom/generalLinkMessage.ts` (create; pure, import-free like `joinLinkMessage.ts`)
**Details:** Reuse `firstNameOf` and `meetingName` by importing them from `joinLinkMessage.ts`. That file is also import-free, so this is safe for the client bundle.
- `buildGeneralLinkGreeting({ displayName: string | null, wardName })`:
  - "Hi Ann — here is the link to watch Buffalo Ward sacrament meeting on Zoom. Zoom will ask for your name and email the first time. You're welcome to share it with anyone who'd like to come."
  - With no name, it starts "Hi —".
  - **It never says "just for you"**; that sentence belongs to personal links only.
- `buildEventInviteMessage({ eventName, wardName })`:
  - "Scan to watch the {eventName} on Zoom. Please share this with anyone who would like to come closer to the Savior."
  - The default text sits in the editable box. The ward name may be added ("…the Buffalo Ward {eventName}…") when known.
- `buildGeneralLinkEmail({ displayName | null, eventName | null, wardName, url })` → `{ subject, html, text }`, in the same structure as `buildJoinLinkEmail`:
  - a button labelled "Watch on Zoom" over the link;
  - the full link in the plain-text part;
  - the `NO_REPLY_SENTENCE`;
  - `escapeHtml` on every interpolated value. Copy the helper or export it from `joinLinkMessage.ts`; exporting is the smaller change, and it is allowed.
  - Subject: "The link to watch {event or meeting} on Zoom".

#### Task gc2: The email route
**File:** `app/api/zoom/general-link/email/route.ts` (create)
**Details:**
- Guarded by `canManageInvitees`.
- Body (`.strict()`): `{ generalLinkId, to: inviteeEmail (non-null), recipient, shareId?: uuid }`.
- Steps:
  1. Read the URL **of `generalLinkId`** with the service role, scoped to the ward. This is a version read, not "current": the person gets the version the window showed (A4). Add `readGeneralLinkUrlById()` to `generalLink.ts`.
  2. Send through a general-link sibling of `sendJoinLinkEmail()`. Generalise `lib/zoom/joinLinkEmail.ts`'s function to take a log id label rather than copying it: change `inviteeId` to `logContext: Record<string, string>` and update its one caller.
  3. **Only after a send succeeds:** with a `shareId`, call `addShareMethod(…, "email")`; otherwise `recordGeneralLinkShare(…, method "email")`.
  4. Audit `zoom_general_link_emailed` with `{ shareId, generalLinkId }`. **Never the address** (A5), never the URL.
  5. Respond `{ shareId }`.
- `not_configured` → **409** `JOIN_LINK_EMAIL_NOT_CONFIGURED`; `failed` → **502**, with the same sentences as the personal route.
- A record failure after a successful send is logged and still answers 200 with `{ shareId: null, warning: "The email was sent, but it could not be recorded." }`. The person got the email, and saying otherwise would be untrue.

#### Task gc3: The general hand-out component
**File:** `app/(app)/zoom/GeneralLinkHandoff.tsx` (create, `"use client"`)
**Details:**
- Props: `{ user: SessionUser; wardName: string | null; onRecorded: () => void }`.
- **Step 1, who it is for**, using `ShareRecipientFields` from gb7:
  - The chooser is Nobody / A person / An event.
  - *A person* has a roster picker or a typed name, plus optional phone and email. Picking a member fills both from their record when the boxes are empty, as `InviteeFields` does with the phone.
  - *An event* asks for the event name.
  - A **Continue** button fetches `GET /api/zoom/general-link` and keeps `{ id, url }` in component state only.
  - **Nothing is recorded yet.** Opening the window is not a share.
- **Step 2, send.** The same buttons as `LinkHandoff`: Text it / Share / Show QR code, then Email it.
  - For an event (A3), **Show QR code opens first** and the message box shows below it:
    - a `<textarea>` pre-filled with `buildEventInviteMessage()`, editable;
    - a **Copy message** button (`navigator.clipboard.writeText`), with a sentence on failure.
  - **Text it:** two `SmsHandoff`s, the greeting then the URL alone, when there is a phone. Without one, a single `SmsHandoff` with greeting + URL.
  - **Share:** `navigator.share({ text: greeting or event message, url })`.
  - **Show QR code:** `<QrCodeFigure url={url} downloadLabel={eventName ?? displayName} onDownload={() => record("download")} caption=… />`.
  - **Email it:** enabled when an address is present. It calls the gc2 route with the recipient and the current `shareId`, and sets `shareId` from the answer.
- **Recording (D3).** One `record(method)` function:
  - The first press POSTs `/api/zoom/general-link/shares` and stores the returned `shareId`. Later presses PATCH `{ addMethod }`.
  - **Calls are serialized** through a `useRef` promise chain, so two quick taps cannot make two rows.
  - Text it records `text` when its button is pressed; Share records `share` only after `navigator.share` resolves (an `AbortError` records nothing); Show QR code records `qr`; Download records `download`; Copy message records `copy` after the clipboard write succeeds.
  - A record failure shows a quiet `FormError`: "Sent, but this share could not be recorded." It never blocks the send.
  - After the first successful record, call `onRecorded()` so the parent refreshes on close.
- **The URL** lives only in props and state. It is never logged, never put in `localStorage`, and never in a query string. Write the `LinkHandoff`-style header comment saying so.
- Wrap long URLs (`break-all`) and keep all buttons `min-h-11`. Check the layout at 375px.

#### Task gc4: The choice in Give a Zoom link
**Files:** `app/(app)/zoom/HandOutModal.tsx`, `InviteesPanel.tsx` (modify)
**Details:**
- `HandOutModal` gains a prop `hasGeneralLink: boolean`. `InviteesPanel` passes `generalLink?.status !== null`.
- When `hasGeneralLink` is true, the form opens with a two-option segmented choice (`role="radiogroup"`): **Their own link** (default) and **The ward's general link**.
  - Their own link renders today's form, unchanged.
  - The general link renders `<GeneralLinkHandoff …>`.
  - Follow the house segmented-control pattern; grep `role="radiogroup"` in `app/(app)/zoom/` and `components/` and copy what exists rather than inventing one.
- When false, **no choice renders at all** (success criterion 6).
- `close()` resets the choice too.
- When the general path recorded anything, closing calls `onSaved()` (which is `router.refresh()`), so the new row appears in the section.
- Mind defect 100-D1 (CLAUDE.md §9 bv3): a window swapping content must not let a late native `close` event shut the next one. This is one Modal with swapped content, not two Modals, so keep it that way.

#### Task gc5: Documentation
**Files:** `CLAUDE.md` §9, `plans/prototype/module-map.md`, `FEATURES.md`, `SPEC.md`
**Details:**
- **CLAUDE.md §9:** add an entry after the ITER-052 Zoom entry: "**THE WARD'S GENERAL ZOOM LINK IS SHARED, NEVER POOLED — DECIDED 2026-12-02 (ITER-071 + ITER-067, migration 109, plans/zoom-general-link-and-event-invites.md).**" Keep it to what a later reader must not break:
  - D1 (an event uses the general link; there is no invitee switch);
  - versions with `replaced_at`, and a share pointing at the version it sent;
  - `join_url` column revoke, so `select("*")` is a 42501;
  - SELECT bishopric-only with no write policy, and `lib/zoom/generalLink.ts` as the only file naming the tables;
  - D2 (never deleted; who-for correctable, audited by field name);
  - D3 (methods are buttons pressed, not proof of sending);
  - D4 via `notifyOtherBishopric`;
  - A5 (a typed email address is never stored).
- **module-map.md:**
  - Zoom row: append "Slice 4 (ITER-071 + ITER-067, migration 109, 2026-12-…): the ward's general link…".
  - §6 Zoom navigation row: the Invitees tab gains a bishopric-only **General link** section below the people list, and Give a Zoom link opens on *Their own link / The ward's general link* when one is saved.
- **FEATURES.md / SPEC.md:** the Zoom module's general link, the share record, both tables, and the routes.

## Testing Strategy

The RLS and route suites run against the hosted project. Seed with `seedFixtures(handles)` and call `fixtures.cleanup()` in `afterAll`, as the existing Zoom suites do. Read `tests/helpers/routeClient.ts`'s header before the first route test.

- **`tests/lib/zoomQrDownload.test.ts`** (ga):
  - `qrDownloadFileName` for an event, a name, a dash-laden name, blank, null, and a 200-character label (capped).
  - `urlQrPrintDataUri` returns a `data:image/png` URI and refuses blank.
- **`tests/components/zoom/LinkHandoff.test.tsx`** (ga): after Show QR code, a **Download PNG** link exists with `download="ann-lee-zoom-qr.png"`.
- **`tests/rls/zoom-general-link.test.ts`** (gb):
  - The bishop and a counselor read both tables in their ward. The ward clerk and executive secretary read **zero rows** from both. They use valid fixtures, so the policy is the only refusal.
  - A bishop in ward B reads nothing of ward A.
  - **`select("*")` and `select("join_url")` on `zoom_general_links` raise 42501 for the bishop.**
  - INSERT by the bishop through their own client raises for both tables. UPDATE and DELETE are zero-row successes: **re-read with the service client** to prove nothing moved (CLAUDE.md §8).
  - The partial unique index refuses a second current link for one ward.
  - The recipient CHECK refuses `event` with a `display_name`, and `nobody` with an `event_name`. Each test row must pass every other check.
  - `set_zoom_general_link` stamps the old row and inserts a new one, returns the same id for an identical URL, and is not executable by `authenticated` (it raises).
  - The `methods` CHECK refuses an unknown method.
- **`tests/routes/zoom-general-link.test.ts`** (gb), using `actAs`:
  - The bishop can PUT, GET, DELETE.
  - The ward clerk gets **403** on each of them and on POST/PATCH shares. Check the clerk's real permissions in `lib/auth/permissions.ts` first: `canManageInvitees` needs a bishopric calling.
  - PUT with a non-zoom.us URL gives 400 with the sentence.
  - PUT records an audit row whose detail has **no key holding the URL**. Assert that the serialized detail does not contain `zoom.us`.
  - PUT notifies the other two: notification rows exist for the counselors and not for the actor.
  - POST share with `recipient.kind: "person"` and a member from another ward gives 400 (`assertPickableMember`).
  - PATCH `addMethod` twice with the same method stores it once.
  - PATCH `recipient` stores the change and audits `changedFields` names only.
  - DELETE on a share route does not exist (405).
  - GET shares `?offset=10` pages.
- **`tests/lib/zoomGeneralLinkValidation.test.ts`** (gb):
  - Accepts `https://us06web.zoom.us/webinar/register/WN_abc`.
  - Refuses `http://…zoom.us…`, `https://zoom.us.evil.com/…` and `https://example.com`. The `zoom.us.evil.com` case is the one a naive `includes("zoom.us")` would let through.
  - The recipient union refuses an event with a blank name.
  - The PATCH union refuses a body carrying both `addMethod` and `recipient`.
- **`tests/lib/zoomGeneralLinkShareRow.test.ts`** (gb): every `forLine` kind, the method order and wording, the "corrected" suffix, the "Earlier link" flag, and the empty-methods sentence.
- **`tests/lib/zoomGeneralLinkSites.test.ts`** (gb): reads `app/` and `lib/` source and fails if any file other than `lib/zoom/generalLink.ts` contains `zoom_general_link`. Model it on `tests/lib/remoteLinkRetireSites.test.ts`. Prove it able to fail before believing it.
- **`tests/lib/zoomGeneralLinkMessage.test.ts`** (gc):
  - The greeting with and without a name, and **never containing "just for you"**.
  - The event message holds the event name.
  - The email HTML escapes a name like `<b>Ann</b>`, and its text part carries the full URL.
- **`tests/routes/zoom-general-link-email.test.ts`** (gc):
  - Mock only Resend's client module, the way `zoom-invitee-email.test.ts` does (read it first).
  - A send records `email` on a new share, or on the given `shareId`.
  - A failed send records nothing and answers 502.
  - The audit detail contains neither the address nor the URL.
  - The clerk gets 403.
- **`tests/components/zoom/GeneralLinkHandoff.test.tsx`** (gc):
  - Continue fetches the URL. No record call happens before a send button is pressed.
  - Two quick Show QR / Download clicks produce **one POST then one PATCH**, not two POSTs.
  - An event shows the editable message, and Copy records `copy`.
  - A Share `AbortError` records nothing.
- **`tests/components/zoom/HandOutModal.test.tsx`** (gc): with `hasGeneralLink={false}` there is no radiogroup and the form matches today's; with `true` the choice defaults to Their own link.
- **Already holding the line, expected to stay green:** `tests/lib/explicitTimeZone.test.ts`, `tests/db/module-release-policies.test.ts`, `tests/rls/ward-isolation.test.ts` (both tables carry `ward_id`) and `tests/db/migrations.test.ts`.

## Test Scenarios (Harness)

### Scenario 108: Zoom general link and event invites
**Tags:** zoom, full, security, phone
**Purpose:** Walk saving, sharing and correcting the ward's general link, an event invite with a PNG and message, and the clerk's view of nothing. Seeding helps because the shares list, an earlier-version share and a corrected share are slow to build by hand.
**Seed data summary:**
- `zoom_general_links` — 2 rows: one replaced (older), one current (`https://us06web.zoom.us/webinar/register/WN_scenario108`)
- `zoom_general_link_shares` — 12 rows, so Show more is reachable:
  - 1 on the older version ("Earlier link");
  - 1 event ("Primary Program", methods `qr`, `download`, `copy`);
  - 1 nobody-named;
  - 1 corrected;
  - the rest people with assorted methods.
- Existing fixtures: the bishop, counselors 1 and 2, the ward clerk, the executive secretary, and one active member with a phone and an email.

**Tester action:**
1. As counselor 2, open Zoom → Invitees and read the General link section.
2. Change the link.
3. Give a Zoom link → general link → the member → Text it.
4. Give a Zoom link → general link → event "Christmas Program" → Show QR code → Download PNG → edit and Copy the message.
5. Fix who for on a nobody-named share.
6. As the ward clerk, open the Invitees tab.
7. As the bishop, check notifications.

**Verification checklist:**
- [ ] The section shows "Saved by … · <date>" and 10 shares, newest first, then Show more reveals the remaining 2
- [ ] The older-version share carries the "Earlier link" chip
- [ ] After Change, the bishop and counselor 1 each have an "Zoom general link changed" notification; counselor 2 does not
- [ ] The Text it share appears at the top: "For <member> · Texted · <counselor 2> · <today>"
- [ ] The event share's row reads "For Christmas Program (event) · Showed QR code · Downloaded QR · Copied message"
- [ ] The downloaded file is named `christmas-program-zoom-qr.png` and scans from a phone when printed about 3 cm wide **(human)**
- [ ] The copied message contains "Christmas Program" and the edit made before Copy
- [ ] The corrected share reads "… · corrected"; the audit row's detail lists field names only
- [ ] The ward clerk sees the people list and **no** General link section, and no Give a Zoom link button
- [ ] With the general link turned off, Give a Zoom link opens straight on today's form with no choice
- [ ] At 375px the hand-out window's choice, buttons and message box fit with no sideways scroll **(human, real phone)**
- [ ] A personal link's Show QR code also offers Download PNG

## Validation Commands

Run from `C:\` casing (memory: an uppercase drive letter; a lowercase `c:\` makes every test file fail at line one).

```bash
# Migration (gb only), then regenerate types
npm run db:push
npm run db:types

# Linting
npm run lint

# Type checking
npm run typecheck
npm run harness:typecheck

# Tests: the new files first, then everything
npx vitest run tests/lib/zoomQrDownload.test.ts tests/lib/zoomGeneralLink tests/rls/zoom-general-link.test.ts tests/routes/zoom-general-link tests/components/zoom
npm test

# Production build
npm run build
```

## Integration Notes

- **Order:** ga → gb → gc, one commit each (the user commits).
  - ga is independent and can ship first.
  - gb's migration must be applied before gb's code deploys: the page reads the new tables for the bishopric, and a missing table is a 500 on the Zoom page.
  - **Apply 109 before deploying gb.** It only adds tables and functions, so applying it early is harmless to the running build.
- **Nothing existing changes behaviour** except:
  - every QR gains a download;
  - the sign-up QR downloads at a larger raster;
  - Give a Zoom link gains a choice, **only once a general link is saved**.
- **`lib/zoom/joinLinkEmail.ts`'s signature changes** (gc2: `inviteeId` → `logContext`). Update its one existing caller, `app/api/zoom/invitees/[id]/email/route.ts`, in the same change, and keep `zoom-invitee-email.test.ts` green.
- **ITER-054 (attendance):** a person who registers through the general link registers with Zoom directly, so their attendance cannot attach to an app invitee. Note this in ITER-054's scope when gc ships. An event share is not an invitee either, so it never appears in attendance (this replaces ITER-067's "how a general invite reads in attendance").
- **The existing "General – Primary Program" invitee** is left untouched (D1). The user may keep using it or ignore it.
- **No new notification trigger.** D4 reuses `admin_setting_changed`, so the four trigger copies and their backfill do not move.
- **Module release:** both tables join the `zoom` module, so a ward without Zoom released reads nothing from them, as with the rest of the module.
