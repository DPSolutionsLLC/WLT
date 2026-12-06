# Plan: Calling sandbox on the real roster

**Created:** 2026-12-03
**Type:** feature
**Scope refs:** ITER-060

## Overview

Port the prototype's **Calling sandbox** (`prototype/WLT.jsx`, `CallingsPage`, lines 1104–2376)
into the app. It should look and work as the user built it, but start from the **real ward**:
every active member, with the callings LCR had at the **last roster paste** (`members.callings`).

It is a planning tool only. **Nothing in it changes a real calling, a permission, the roster or
another module.** It writes only its own two tables.

**Key requirements**
- **Bishopric only.** The bishop and both counselors can use it, enforced by RLS. Nobody else can
  open it or read its data, the super admin included unless they hold a bishopric calling.
- **Each bishopric member has their own sandbox**, which is private to them.
- **Send a scenario.** A member can send a **copy** of a scenario to one of the other two. The
  receiver adds it to their own sandbox as a branch they own; the sender's original is untouched.
- The prototype's **engine and flow**: Step 1 starting points, the scenario as an event log
  replayed over the baseline, ripples, undo/redo, Sandbox home, Start over, branches with
  parent/child lineage, the Scenarios browser, per-card scenario counts, and finalize/lock.
- **Persistence.** Unlike the prototype, the sandbox survives a reload. Undo/redo history does not,
  and that is fine.
- **Phone-usable** with the real roster of about 357 members.

**Decisions settled with the user on 2026-12-03 (at the start of planning)**
- **D1 — Send gives the receiver their own copy.** The receiver can change it freely, and it is
  marked as sent by the sender. It is never a shared, co-edited scenario. The prototype has no
  send feature at all, so this is new design.
- **D2 — Keep the scenario and flag the move.** A move that names someone who has since moved out,
  or a calling seat that no longer exists after a later paste, stays in the scenario. On replay it
  is **skipped** and shown as "No longer on the ward list". Nothing the user wrote is lost.
- **D3 — The callings offered are the ward list plus a standard list.** Every calling title on the
  ward list, plus a fixed list of standard ward callings so vacant ones still show as open. A title
  the app does not recognise still appears, under the organization its title starts with
  ("Primary Teacher" under Primary), otherwise under **"Other"** (decided walking scenario 110).
- **D4 — Eligibility rules for known callings.** The standard list carries gender and adult-only
  rules where they matter, read against the roster's `gender` and `category`. Unknown titles allow
  anyone. The prototype's "show everyone" switch overrides the rules.

**Decisions made in this plan (the executor should not reopen them)**
- **P1 — The prototype's "From the Agenda" queue and `AddToAgendaModal` are NOT built**, as the
  scope says. With the queue gone, its "(n)" count badges move onto the **Step 1 chips** (calling
  roots, person roots and "Already decided" pairs). That keeps the scope's "per-card counts of
  scenarios involving a person or calling" reachable, along with the count popover and the
  filtered Scenarios browser.
- **P2 — One saved document per person, written with a version check.** The workspace (live
  scenario, branches, custom callings) is one JSON document per (ward, user). It is saved by a
  debounced `PUT` carrying the version it was based on. A stale version answers **409** with a
  sentence: "This sandbox changed in another window. Reload to see the latest." That stops two
  tabs silently overwriting each other.
- **P3 — Sent copies live in their own table, never written into the receiver's document.** The
  receiver's open page autosaves its document, so a server-side write into it would race and be
  lost. The receiver presses **Add to my scenarios**, which copies the scenario in their own
  browser and saves it through their own `PUT`.
- **P4 — Both tables have a SELECT policy and NO write policy.** `lib/callings/sandbox/store.ts`,
  using the service role behind `canUseCallingSandbox()`, is the only file that queries them. A
  source-reading test holds that. This is the shape of migrations 094, 103 and 109, and it lets
  the route validate the whole document with Zod before it is stored.
- **P5 — Each calling seat needs its own stable id**, because LCR has titles held by many people
  (Primary Teacher × 6) and the prototype's engine has one occupant per calling.
  - A standard **single-seat** calling (Bishop, Relief Society President…) uses its title as its id.
  - Every other held seat uses `title|memberId`, the person who held it at the last paste.
  - A vacant standard single-seat calling uses its title as its id.
  - To add another seat to a many-holder title, use **Add a custom calling** (the prototype's own
    control). No new mechanism is added for it.
- **P6 — The route and permission are `calling_sandbox`, not `callings`.** `app/api/callings/` is
  already ITER-058's admin calling routes, and the `callings.` prefix would collide. The page is
  `/calling-sandbox`, the permission is `calling_sandbox.use` (non-overridable), and the released
  module key is `calling_sandbox`. The tile reads **"Callings"**, as in the prototype.
- **P7 — Start over asks once, in the page.** In the prototype it wipes everything with no
  confirmation. Here branches are saved work, so it uses the two-click `ConfirmDeleteButton`
  ("Confirm?") pattern. This follows "never destroy what somebody wrote".
- **P8 — The finalize text must be true.** The prototype says "Saved as a draft plan — still only
  visible to you until exposed at a meeting", but exposing is not built. It reads: **"Saved as a
  draft plan. Only you can see it."**
- **P9 — The candidate list is capped at 50 rows.** A picker over 357 members renders at most 50
  matches, with "Showing 50 of N — type to narrow". This is a phone-performance departure from the
  prototype, which renders every match.
- **P10 — Tenure is shown only when LCR gave a date.** `parseLcrCallings` already strips a trailing
  "(12 Jan 2025)". A sibling parser keeps that date and turns it into months. If no date is
  present, there is no badge. Months are computed from date-only values in UTC (rule 12: a `date`
  is UTC).
- **P11 — Ten prototype bugs are fixed, not ported.** The list is in Task 6; each fix is small.

**Success criteria**
- A bishopric member opens **Callings** and sees the real ward, can play out the upcoming calling
  changes with ripples, branches, undo, the browser and finalize, and still has them after a
  reload.
- A second bishopric member receives a sent scenario, adds it to their own sandbox and changes it
  without affecting the sender's original.
- No other role and no other ward can read a row (RLS tests).
- The code writes nothing outside the two new tables (source-reading tests).

**Slices, one commit each, in order:**

| Slice | Contents |
|---|---|
| `cs1` | Schema, access, store, workspace routes, tile and an empty page |
| `cs2` | Pure baseline and engine, plus unit tests |
| `cs3` | The screens: Step 1, pools, plan, branches, browser, counts and lock |
| `cs4` | Send a copy, Sent to you, and the notification |

## Relevant Files

**Create**
- `supabase/migrations/110_calling_sandbox.sql` — the two tables, SELECT policies, restrictive
  release policies, the notification-trigger backfill and comments.
- `lib/callings/sandbox/types.ts` — `SandboxCalling`, `SandboxMember`, `SandboxEvent`,
  `SandboxScenario`, `SandboxWorkspace`, `PoolEntry`, `ReplayResult`.
- `lib/callings/sandbox/standardCallings.ts` — the fixed catalog of standard ward callings.
- `lib/callings/sandbox/baseline.ts` — pure: roster rows → `{ callings, members }`.
- `lib/callings/sandbox/engine.ts` — pure: `applyEvent`, `replay`, `traceChain`,
  `matchingScenarios`, `rootsSummary`, `isEligible`, `vacancyDefault`, `subordinatesOf`.
- `lib/callings/sandbox/workspaceActions.ts` — pure reducers for every prototype action
  (`startSandbox`, `resolveCalling`, `resolveMultiple`, `cutAt`, `resumeBranch`,
  `goToSandboxHome`, `reset`, `addReceivedScenario`, …), so the screen holds no engine logic.
- `lib/callings/sandbox/access.ts` — `canUseCallingSandbox()`.
- `lib/callings/sandbox/store.ts` — the ONLY querying file for both tables (reads and service-role
  writes).
- `lib/callings/sandbox/loadBaseline.ts` — server: reads active members for the ward → `baseline.ts`.
- `lib/callings/sandbox/sandboxView.ts` — page-view schema (`{ eligibleOnly: boolean }`).
- `lib/validation/callingSandbox.ts` — Zod schemas: workspace document, `PUT` body, send body,
  received `PATCH` body.
- `app/(app)/calling-sandbox/page.tsx` — the server page.
- `app/(app)/calling-sandbox/CallingSandboxScreen.tsx` — the client root (state, autosave,
  undo/redo).
- `app/(app)/calling-sandbox/StepOnePanel.tsx`, `PoolsPanel.tsx`, `PlanPanel.tsx`,
  `BranchesPanel.tsx`, `CustomCallingsPanel.tsx`, `ScenariosBrowser.tsx`, `CountPopover.tsx`,
  `LockDialog.tsx`, `CallingListPicker.tsx`, `TenureBadge.tsx`, `SendScenarioWindow.tsx`,
  `ReceivedScenariosPanel.tsx` — one component per prototype box or window.
- `app/api/calling-sandbox/workspace/route.ts` — `GET` and `PUT`.
- `app/api/calling-sandbox/sent/route.ts` — `POST` (send a copy).
- `app/api/calling-sandbox/received/[id]/route.ts` — `PATCH` (`{ action: "added" | "dismissed" }`).
- `tests/lib/callingSandboxEngine.test.ts`, `tests/lib/callingSandboxBaseline.test.ts`,
  `tests/lib/callingSandboxActions.test.ts`, `tests/lib/callingSandboxSites.test.ts`,
  `tests/rls/calling-sandbox.test.ts`, `tests/routes/calling-sandbox.test.ts`,
  `tests/components/callingSandbox/StepOnePanel.test.tsx`,
  `tests/components/callingSandbox/PlanPanel.test.tsx`.
- `testing/scenarios/callings/scenario-110-calling-sandbox/{scenario.md,seed.ts}` and
  `testing/scenarios/callings/scenario-111-calling-sandbox-send/{scenario.md,seed.ts}`.

**Modify**
- `lib/callings/lcrCallingMap.ts` — add `parseLcrCallingsWithDates()`. `parseLcrCallings` is
  re-expressed through it with an unchanged result. The map itself is untouched.
- `lib/callings/loadCallingReview.ts` — comment only. Lines 27–29 say `members.callings` is read
  "here and NOWHERE ELSE for a calling". Narrow it to "for an **app** calling". The sandbox reads it
  for planning and grants nothing.
- `lib/auth/permissions.ts` — add `calling_sandbox.use`, its non-overridable reason and clause.
- `tests/lib/permissions.test.ts` — assert `calling_sandbox.use` is non-overridable.
- `types/domain.ts` — add `"calling_sandbox"` to `RELEASED_MODULE_KEYS`.
- `lib/access/releasedModules.ts` — the catalog entry.
- `lib/access/accessModules.ts` — update the comment at lines 175–200 that names `callings` as
  deliberately absent, so it names `calling_sandbox`.
- `lib/auth/navigation.tsx` — the **Callings** tile (`section: "people"`).
- `lib/validation/pageView.ts` — register `{ page: "calling_sandbox", view: callingSandboxViewSchema }`.
- `supabase/seed/notification_triggers.sql`, `lib/notifications/triggerDefaults.ts`,
  `testing/infrastructure/seedUtils.ts` (`NOTIFICATION_TRIGGERS`), and `SPEC.md` §Trigger Keys —
  add `calling_sandbox_scenario_received`. These are all four copies (cs4).
- `types/database.ts` — regenerate with `npm run db:types` (cs1).
- `SPEC.md` — the two tables under the schema section and the three routes under the API section.
- `FEATURES.md` — a short "Callings (sandbox)" section.
- `plans/prototype/module-map.md` — the Callings row's verdict note, and a §6 navigation entry for
  the sandbox (two modes, single-open pools, single-open move rows, modal browser).
- `plans/P9-sandboxes-and-requests.md` — point the Callings section at this plan and record P1.
- `CLAUDE.md` — one short §9 entry for the decisions (written in `/execute`'s retro step, as with
  every module).
- `testing/scenarios/manifest.json` — regenerate with `npm run manifest`.

## Dependencies

- **No new libraries.** Icons come from `lucide-react`, imported per icon: `GitBranch`, `Undo2`,
  `Redo2`, `Home`, `RotateCcw`, `Check`, `ChevronUp`, `ChevronDown`, `Plus`, `X`, `Lock`, `Play`,
  `Scissors`, `CircleAlert`, `Send`, `Users`.

**Existing pieces to reuse**
- **Session and access:**
  - `requireSessionUser()` (`lib/auth/session.ts`), called **outside** `try`.
  - `resolveRoleAccess(supabase, user.wardId, user.orgType)`, resolved once per request.
  - `can()`; `ForbiddenError`, `InvalidInputError`, `respondToRouteError`, `readJsonBody`
    (`lib/auth/routeErrors.ts`).
- **Data access:**
  - `createServerSupabaseClient()`; `createServiceSupabaseClient()` (`lib/supabase/service.ts`).
  - `writeAuditLog()`. Its detail carries ids, counts and booleans only. Never use a key
    containing "note".
- **Recipients:**
  - `listBishopricUsers(wardId, client)` (`lib/calendar/queries.ts:2464`).
  - `assertAssignableBishopricMember(wardId, userId, client)` (`lib/visits/assignmentChecks.ts:32`),
    for the recipient id. It is a subject column (CLAUDE.md §7).
- **Notifications:** `emitNotification({ wardId, triggerKey, title, body, recipientUserIds }, client)`.
- **Page state:** `readPageView` / `writePageView` and `PUT /api/session/page-view`. These hold the
  view only, never scenarios (4 KB ceiling).
- **UI:**
  - Primitives: `Modal`, `Button`, `Card`, `SearchBox`, `SectionHeader`, `Pill`, `Chip`,
    `ConfirmDeleteButton`, `NotPermitted`, `FormError` (`components/ui/`).
  - Shape to mirror: `app/(app)/zoom/page.tsx` and `ZoomTabs.tsx`.
- **LCR parsing:** `parseLcrCallings` and `normalizeTitle` (`lib/callings/lcrCallingMap.ts`). This
  is the one LCR parser (CLAUDE.md §7: "ITER-060 must import it, not copy it").

**Configuration**
- Buffalo Ward's released-modules list must have **Calling sandbox** ticked before the tile shows
  there. That is a super admin action on Stakes & Wards, and it goes in the hand-off.
- The migration must be pushed (`npm run db:push`) **before** the deploy. It is purely additive, so
  it needs no `HELD_BACK_UNTIL_DEPLOYED` entry.

## Known Pitfalls (from retro context)

- **roster-decides-callings**
  - `members.callings` is LCR text, one title per line, with an optional trailing "(date)". Match
    titles case-sensitively after `normalizeTitle`, exactly as the map does.
  - Run Vitest from PowerShell (`C:\`), never Git Bash. From Git Bash every file fails at its first
    `describe` (memory: vitest-drive-letter-case).
  - A super admin's own calling is not admitted by the bishopric policies. That is the intended
    refusal here.
- **roster-paste-import**
  - PostgREST stops at `max_rows` (1000) with no error. Page the member read
    (`.range()` in 1000-row pages), or a large ward would silently lose members past the cut.
  - Callings text is never published (`lib/program/publicProjection.ts` must not change).
- **zoom-general-link-and-event-invites**
  - Make a SELECT-only table's single writer provable: the source-reading test must also prove its
    regex can fail (the anchor assertion).
  - A "Show more" or overlay list that is not re-read goes stale (108-D1). The received list is
    refetched after every Add or Dismiss.
- **CLAUDE.md §9, bv5 and bv6**
  - A button that swaps one `Modal` for another must not let the first window's late native `close`
    event shut the second (100-D1). The Scenarios browser → Go to this scenario and the count
    popover → View in Scenarios both swap windows. Each window closes only itself.
- **ward-callings-model**
  - `is_bishopric()` reads the active calling, so a counselor who switches to a ward where they hold
    an ordinary calling sees nothing. That is correct.
  - Every query also filters on `ward_id` (rule 1).
- **Rule 12**
  - The sandbox renders no times. The tenure months and the "Sent {date}" line are date-only and
    use an explicit `timeZone` (`UTC` for the tenure date; the ward's zone for the `sent_at`
    timestamp, via `readWardTimezone` passed down from the page).
  - `tests/lib/explicitTimeZone.test.ts` must stay green.

## Tasks

### Slice cs1 — schema, access, store, routes, tile

#### Task 1: Migration 110
**File:** `supabase/migrations/110_calling_sandbox.sql` (create)
**Action:** Two tables, SELECT-only, bishopric-only, owner-private.

**Header comment.** List D1–D4 and P2–P4 in the house style (see `109_zoom_general_link.sql`).
State plainly:
- "No write policy. `lib/callings/sandbox/store.ts` is the only writer. Do not add one for
  convenience."
- "Nothing here is read by any other module."

**110a — `calling_sandbox_workspaces`**
```sql
create table calling_sandbox_workspaces (
  id uuid primary key default gen_random_uuid(),
  ward_id uuid not null references wards (id) on delete cascade,
  user_id uuid not null references users (id) on delete cascade,
  document jsonb not null,
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (ward_id, user_id),
  check (octet_length(document::text) <= 1000000)
);
alter table calling_sandbox_workspaces enable row level security;
create policy calling_sandbox_workspaces_select on calling_sandbox_workspaces
  for select to authenticated
  using (ward_id = current_ward_id() and user_id = auth.uid() and is_bishopric());
create policy calling_sandbox_workspaces_module_released on calling_sandbox_workspaces
  as restrictive for all to authenticated
  using ((select ward_module_released('calling_sandbox')))
  with check ((select ward_module_released('calling_sandbox')));
```
- **No bishopric arm.** Another bishopric member cannot read your sandbox. That is the point of D1:
  sharing is a deliberate send.

**110b — `calling_sandbox_received`**
```sql
create table calling_sandbox_received (
  id uuid primary key default gen_random_uuid(),
  ward_id uuid not null references wards (id) on delete cascade,
  sender_user_id uuid references users (id) on delete set null,
  recipient_user_id uuid not null references users (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 200),
  scenario jsonb not null check (octet_length(scenario::text) <= 200000),
  sent_at timestamptz not null default now(),
  added_at timestamptz,
  dismissed_at timestamptz,
  check (added_at is null or dismissed_at is null)
);
create index calling_sandbox_received_recipient on calling_sandbox_received (recipient_user_id, sent_at desc);
alter table calling_sandbox_received enable row level security;
create policy calling_sandbox_received_select on calling_sandbox_received
  for select to authenticated
  using (ward_id = current_ward_id() and is_bishopric()
         and (recipient_user_id = auth.uid() or sender_user_id = auth.uid()));
-- plus the identical restrictive module_released policy
```
- **User foreign keys are single-column**, never `(user, ward_id)` (migration 069).
- `sender_user_id` is `set null` so a deleted account does not delete what the receiver was sent.

**110c — notification trigger backfill.** This is the `104_visit_companion_invites.sql:213-223`
shape:
```sql
insert into notification_settings (ward_id, trigger_key, default_roles, is_globally_enabled)
select ward.id, 'calling_sandbox_scenario_received', array['bishop','counselor']::text[], true
from wards ward on conflict (ward_id, trigger_key) do nothing;
```
Put it in cs1's migration even though cs4 uses it, so the schema lands once.

**After the migration**
- `comment on table` for both tables.
- Run `npm run db:push`, then `npm run db:types`.

#### Task 2: Permission, released module, tile, page view
**Files:**
- `lib/auth/permissions.ts`
- `types/domain.ts`
- `lib/access/releasedModules.ts`
- `lib/access/accessModules.ts` (comment)
- `lib/auth/navigation.tsx`
- `lib/validation/pageView.ts`
- `lib/callings/sandbox/sandboxView.ts`
- `tests/lib/permissions.test.ts`

**Details**
- **`PERMISSIONS`:** add `"calling_sandbox.use"` with the comment "the bishopric's private calling
  sandbox (ITER-060)". `BISHOPRIC_PERMISSIONS = PERMISSIONS` already gives it to the bishop and the
  counselors.
- **Non-overridable:** add a reason block in the list at lines 116–157: "calling deliberations are
  confidential to the bishopric; a ward override must never widen them". Add
  `permission.startsWith("calling_sandbox.")` to `NON_OVERRIDABLE_PERMISSIONS`, beside `planner.`.
  Extend the `toContain` assertions in `tests/lib/permissions.test.ts:408-415`.
- **`RELEASED_MODULE_KEYS`:** add `"calling_sandbox"`.
- **Catalog entry:**
  ```ts
  {
    key: "calling_sandbox",
    label: "Calling sandbox",
    description: "The bishopric's private place to try out calling changes on the real ward.",
    built: true,
    permissionPrefixes: ["calling_sandbox."],
    routePrefixes: ["/calling-sandbox"],
    tables: ["calling_sandbox_workspaces", "calling_sandbox_received"],
  }
  ```
- **`NAVIGATION_ITEMS`:**
  ```ts
  {
    label: "Callings",
    href: "/calling-sandbox",
    permission: "calling_sandbox.use",
    section: "people",
    blurb: "Try out calling changes on the real ward. Nothing here changes a real calling.",
    icon: <Users />,
    accent: <the people section's accent>,
    built: true,
  }
  ```
  - Copy the accent from an existing `section: "people"` item; `tests/lib/navigation.test.ts`
    asserts it matches.
  - The tile follows the permission. A super admin acting under a non-bishopric calling sees the
    tile and the page refuses them. That is the Planner's documented behaviour, so do not "fix" it.
- **`sandboxView.ts`:**
  - `callingSandboxViewSchema = z.object({ eligibleOnly: z.boolean().default(true) })`.
  - `DEFAULT_CALLING_SANDBOX_VIEW`.
  - `parseCallingSandboxView(value)`, using safeParse with a fallback.
- **`pageView.ts`:** register `{ page: z.literal("calling_sandbox"), view: callingSandboxViewSchema }`.

#### Task 3: Access helper
**File:** `lib/callings/sandbox/access.ts` (create)
```ts
export function canUseCallingSandbox(user: SessionUser, roleAccess: RoleAccess): boolean {
  return can(user, "calling_sandbox.use", roleAccess) && isBishopricRole(user.role);
}
```
Use the same bishopric-role helper `canAssignVisits` uses (`lib/visits/visitOwnership.ts:67`).

#### Task 4: Types, document schema and store
**Files:**
- `lib/callings/sandbox/types.ts` (create)
- `lib/validation/callingSandbox.ts` (create)
- `lib/callings/sandbox/store.ts` (create)

**Types (`types.ts`)**
```ts
type Gender = "male" | "female";
type CallingGender = Gender | "any";

type SandboxCalling = {
  id: string;
  title: string;
  org: string;
  gender: CallingGender;
  adultOnly: boolean;
  reportsTo: string | null;
  custom: boolean;
  enteredInLcr: boolean;
};

type SandboxMember = {
  id: string;
  name: string;
  firstName: string;
  gender: Gender | null;
  adult: boolean;
  callingIds: string[];
  tenureMonths: Record<string, number>;
};
```
- `SandboxMember.name` is the display name: preferred name if present, otherwise
  `first_name last_name`.
- `callingIds` holds the baseline seats this person holds; it can hold several. **This departs from
  the prototype**, which has one `callingId` per member. In the engine, `assignments[personId]` is
  the person's ONE draft calling **within the scenario**. Seed it from their **first** baseline
  seat, and record the other seats as `extraHoldings[personId]`; extra holdings never move unless an
  event targets them. Write this in a comment.
  - **Simpler rule the engine actually uses:** occupancy is a map `seatId → personId | null`, built
    from every baseline seat.
  - An `assign(calling, person)` event:
    1. Moves the person into `calling`.
    2. If the person's **only** draft seat was a different single seat, that seat is vacated
       (`fromCallingId`). With several seats, the seat given by the event's `fromCallingId` is
       vacated, and when that is `null`, none is.
    3. The previous occupant of `calling` loses it and goes to the member pool **only if they now
       hold no seat**.
  - Spell this out in `engine.ts`'s header and test it (Task 7). It is the one real model change
    from the prototype, forced by real people holding two callings.
- **Events:**
  ```ts
  type SandboxEvent =
    | { id: string; type: "assign"; callingId: string; personId: string; fromCallingId: string | null }
    | { id: string; type: "toggle"; poolKind: "calling" | "member"; key: string };
  ```
  The prototype's toggle reuses `id` for the pool key. Here the key has its own field and every
  event has its own `id`.
- **Scenarios and the workspace:**
  ```ts
  type SandboxScenario = {
    id: string;
    label: string;
    parentId: string | null;
    roots: string[];
    personRoots: string[];
    plannedStarts: { callingId: string; personId: string }[];
    history: SandboxEvent[];
    receivedFrom: { userId: string | null; name: string; sentAt: string } | null;
  };

  type SandboxWorkspace = {
    schemaVersion: 1;
    started: boolean;
    live: SandboxScenario;
    branches: SandboxScenario[];
    customCallings: SandboxCalling[];
    finalized: boolean;
  };
  ```
  - A branch stores `personRoots` and `plannedStarts`, fixing prototype bug 3.

**Document schema (`lib/validation/callingSandbox.ts`)**
- `.strict()` Zod mirrors of every type above, with bounds:
  - ids are 1–120 characters, matching `^[\w|:. -]+$`
  - labels are 1–200 characters
  - `history` ≤ 2000 events
  - `branches` ≤ 200
  - `customCallings` ≤ 200
- `putWorkspaceSchema = z.object({ baseVersion: z.number().int().min(0), document: workspaceSchema }).strict()`.
  A `baseVersion` of 0 means "no saved document yet".
- `sendScenarioSchema = z.object({ recipientUserId: z.uuid(), scenario: scenarioSchema, customCallings: z.array(callingSchema).max(200) }).strict()`.
- `receivedActionSchema = z.object({ action: z.enum(["added", "dismissed"]) }).strict()`.

**Store (`store.ts`)**
- The header says it is the ONLY file that names either table. Reads take the caller's client;
  writes take a `service` client. Every query filters on `ward_id`.
- `readWorkspace(wardId, userId, client)` → `{ document, version } | null`. It reads through the
  **caller's** client so RLS proves ownership.
- `saveWorkspace({ wardId, userId, baseVersion, document }, service)`:
  - `baseVersion === 0`: `insert`. A unique violation (23505) means another window already created
    it, so throw `WorkspaceConflictError`.
  - Otherwise: `update … set document, version = version + 1, updated_at = now() where ward_id and
    user_id and version = baseVersion`, then `.select("version")`.
  - Zero rows → throw `WorkspaceConflictError`.
  - Returns the new version.
- `WorkspaceConflictError` is mapped by the route to **409** with the sentence in P2. Define it
  here, extending `Error`, and map it explicitly in the route; do not widen `respondToRouteError`.
- `listReceived(wardId, userId, client)`:
  - Returns rows where `recipient_user_id = userId`, `added_at is null` and `dismissed_at is null`,
    newest first, with a limit of 50.
  - Each row is `{ id, label, senderName, sentAt, scenario }`.
  - `senderName` is resolved with a second query on `users` (first and last name) for the sender
    ids. Use the caller's client: `users_ward_select` admits bishopric peers.
- `insertReceived({ wardId, senderUserId, recipientUserId, label, scenario }, service)` → `{ id }`.
- `markReceived({ wardId, recipientUserId, id, action }, service)`:
  - Updates `added_at` or `dismissed_at = now()` `where id and ward_id and recipient_user_id and
    added_at is null and dismissed_at is null`.
  - Zero rows → `InvalidInputError("This scenario was already added or dismissed.")`.
- Log Supabase errors with ids only, then throw. Never `catch {}`.

#### Task 5: Workspace routes, page shell
**Files:**
- `app/api/calling-sandbox/workspace/route.ts` (create)
- `app/(app)/calling-sandbox/page.tsx` (create)
- `lib/callings/sandbox/loadBaseline.ts` (create, but return `[]` until cs2; keep the signature)

**`GET /api/calling-sandbox/workspace`**
- Calls `requireSessionUser()` outside `try`, resolves role access, then checks
  `canUseCallingSandbox`; a failure throws `ForbiddenError("calling_sandbox.use")`.
- Returns `{ document, version }`, or `{ document: null, version: 0 }`.

**`PUT /api/calling-sandbox/workspace`**
- Same gate, then parse `putWorkspaceSchema`, then `saveWorkspace` with the service client.
  - Success: `{ version }`.
  - Conflict: **409** `{ error: "This sandbox changed in another window. Reload to see the latest." }`.
- **No audit row per autosave.** That would be one row per keystroke-debounce, the audit log would
  become noise, and the content is private.
- **Audit only the first create** (`calling_sandbox_created`, detail `{}`).
- Record the reason in a comment: the audit log records who did what to shared state, and a private
  draft no other person can see is not shared state. Say this in the retro as a deliberate departure
  from rule 6's "every mutation". **Flag it to the user at the end of `/execute`** as a decision they
  may reverse.

**Page (`page.tsx`)**
1. `requireSessionUser()`, then the server client, then `resolveRoleAccess`.
2. If `!canUseCallingSandbox` → `<NotPermitted detail="The calling sandbox is for the bishop and his counselors." />`.
3. Read the workspace through the store with the server client.
4. Read the baseline with `loadBaselineForWard`.
5. Read received scenarios (cs4 fills this in; until then use `[]`).
6. Read `wardTimezone` with `readWardTimezone`.
7. Read the page view with `parseCallingSandboxView(await readPageView(user.id, "calling_sandbox", supabase))`.
8. Render `<CallingSandboxScreen …/>`. In cs1 the screen is a stub heading **"Calling sandbox"**,
   so the tile, the gate and the release bounce can be tested end to end.

#### Task 5b: cs1 tests
- **`tests/rls/calling-sandbox.test.ts`** (node env). Fixtures: `bishop`, `counselor1`,
  `counselor2`, `wardSecretary`, `executiveSecretary`, `eqPresident`, `superAdmin`, `wardBBishop`.
  Seed rows with the service client. Assert:
  - The bishop reads only their own workspace. `counselor1` cannot read the bishop's.
  - `wardSecretary`, `eqPresident`, `superAdmin` (under a `super_admin` calling) and `wardBBishop`
    read zero rows of either table.
  - A received row is readable by its recipient and its sender, and by nobody else in the
    bishopric.
  - An authenticated INSERT into either table fails with `42501`.
  - An UPDATE or DELETE from the owner's client is a zero-row no-op; confirm by RE-READING with the
    service client.
  - With `calling_sandbox` unreleased in a ward's settings, the owner reads zero rows. Seed a
    `ward_release_settings` row for the fixture ward, then remove it in `afterAll`.
- **`tests/routes/calling-sandbox.test.ts`** (workspace half):
  - `GET` as `counselor1` with no row → `{ document: null, version: 0 }`.
  - `PUT` baseVersion 0 → `{ version: 1 }`.
  - `PUT` baseVersion 1 → 2.
  - `PUT` with a stale baseVersion 1 → 409 with the sentence.
  - `PUT` as `wardSecretary` → 403.
  - A malformed document (an unknown key, or 2001 events) → 400.
  - The first create writes one `calling_sandbox_created` audit row; the second `PUT` writes none.
- **`tests/lib/callingSandboxSites.test.ts`** (the pattern of `tests/lib/zoomGeneralLinkSites.test.ts`):
  - Walk `lib/` and `app/` with comments stripped. Only `lib/callings/sandbox/store.ts` may match
    `/\.from\(\s*"calling_sandbox_(workspaces|received)"\s*\)/`.
  - Anchor test: the store itself matches both table names, so the regex is proved able to fail.
  - Assert that no file under `lib/callings/sandbox/` or `app/(app)/calling-sandbox/` or
    `app/api/calling-sandbox/` contains `.from("members").insert`, `.update(`, `.upsert(` or
    `.delete(` against `members`, `ward_role_assignments` or `users`, and that none imports from
    `lib/callings/queries` write functions (`createCalling`, `updateCalling`, `endCalling`). This
    is the "nothing changes a real calling" guarantee, stated mechanically.
- `tests/db/module-release-policies.test.ts`, `tests/lib/releasedRoutesCovered.test.ts`,
  `tests/lib/navigationRoutesExist.test.ts`, `tests/db/rls-enabled.test.ts`,
  `tests/rls/ward-isolation.test.ts` and `tests/db/user-author-fks.test.ts` must all pass unchanged.
  Both tables have `ward_id`, so rule 1's exception list does not grow.

### Slice cs2 — baseline and engine (pure)

#### Task 6: Standard catalog, baseline, LCR dates
**Files:**
- `lib/callings/sandbox/standardCallings.ts` (create)
- `lib/callings/sandbox/baseline.ts` (create)
- `lib/callings/lcrCallingMap.ts` (modify)
- `lib/callings/sandbox/loadBaseline.ts` (complete)

**`standardCallings.ts`**
- `STANDARD_CALLINGS: readonly StandardCalling[]`, where
  `{ title, org, gender, adultOnly, singleSeat, reportsTo: string | null }`.
- **The titles are spelled exactly as `LCR_CALLING_MAP` spells them**, so a held seat and its
  standard entry are one calling. Cover at least:
  - **Bishopric:** Bishop (male, single); Bishopric First and Second Counselor (male, single,
    reportsTo "Bishop"); Ward Clerk; Ward Executive Secretary (male, single); Ward Assistant Clerk
    (male, many).
  - **For each of Elders Quorum (male), Relief Society (female), Primary (any), Young Women
    (female), Sunday School (any):** President (single); First Counselor and Second Counselor
    (single, reportsTo the president); Secretary (single). **Primary President is `female`**; the
    Primary counselors and secretary are `female` too.
  - **Music:** Music Coordinator (any, single); Ward Chorister and Ward Organist / Accompanist,
    under whatever titles Buffalo's paste carries (see the note below).
  - **Other:** Ward Mission Leader (male, single).
  - **Adult-only** is true for all of the above.
- **Before finalising the list, the executor runs a one-off read-only count** of distinct titles
  in Buffalo Ward's `members.callings`, printing **titles and counts only, never a name**. Use a
  scratch script in the scratchpad, not a repo file. Then:
  - Correct the music and mission titles to LCR's real spelling.
  - Mark `singleSeat: false` for any standard title held by more than one person.
  - Do not add every title found. The standard list exists only for seats that can be vacant;
    everything held is already offered (D3).
- `CATALOG_ORG_FOR_UNKNOWN = "Other"`.

**`lcrCallingMap.ts`**
- Export `parseLcrCallingsWithDates(text: string | null): { title: string; since: string | null }[]`.
  - `since` is an ISO date (`YYYY-MM-DD`) parsed from a trailing "(12 Jan 2025)"-style group with
    a fixed month table, or `null` when there is no group or it does not parse.
  - `parseLcrCallings(text)` becomes `parseLcrCallingsWithDates(text).map(entry => entry.title)`.
  - Existing tests must pass unchanged. Add cases for the date: present, absent, malformed, and
    "Sept".

**`baseline.ts`** — pure.
- Signature: `buildBaseline({ members: RosterRow[], today: string /* YYYY-MM-DD */ }) → { callings: SandboxCalling[]; members: SandboxMember[]; unknownTitleCount: number }`.
  - `RosterRow` is `{ id, firstName, lastName, preferredName, gender, category, callings }`.
1. For each member, read `parseLcrCallingsWithDates(callings)`.
2. Group holders by title.
3. **Seat ids (P5):**
   - A title that is a standard `singleSeat` and has 0 or 1 holders gets one seat, `id = title`.
   - Every other title gets one seat per holder, `id = \`${title}|${memberId}\``. The executor
     confirms that `|` never occurs in a normalized LCR title; the validation regex allows it.
   - A standard single-seat title held by 2 or more (a data oddity) gives the first holder, sorted
     by member id, `id = title`, and every other holder the member-keyed form.
4. Every standard title with no holder gets one vacant seat, `id = title`.
5. **Per seat:**
   - `org`, `gender`, `adultOnly` and `reportsTo` come from the standard entry.
   - Without a standard entry: `org` is the standard organization the title starts with (then a
     space), otherwise `"Other"`; `gender: "any"`, `adultOnly: false`,
     `reportsTo: null`. Count these in `unknownTitleCount` (distinct titles).
   - `reportsTo` names the parent's **title id**. It only resolves when the parent is single-seat,
     which is true for every `reportsTo` in the catalog.
6. **Per member:**
   - `adult = category === "adult"`.
   - `gender` as stored.
   - `callingIds` holds their seats.
   - `tenureMonths[seatId] = whole months from since to today` (UTC date-only arithmetic, no
     `Date` with a time zone) when `since` is known.
7. **Sort** callings by org (Bishopric first, then the standard org order, then "Other"), then
   title, then holder name. Sort members by name.

**`loadBaseline.ts`** (server)
- `loadBaselineForWard(wardId, client, today)` reads `members`:
  ```
  id, first_name, last_name, preferred_name, gender, category, callings
  ```
  - Filters: `.eq("ward_id", wardId).eq("status", "active")`.
  - **Paged in 1000-row pages until a short page** (retro pitfall).
- Excludes `moved_out`. Includes `do_not_contact`? **No**: active only, matching `listMembers`'
  default.
- `today` comes from the page as the ward-zone date (`readWardTimezone` plus the existing
  ward-date helper the codebase uses for "today in the ward").

#### Task 7: Engine and actions
**Files:**
- `lib/callings/sandbox/engine.ts` (create)
- `lib/callings/sandbox/workspaceActions.ts` (create)

**`engine.ts`** — pure. Port the prototype functions at lines 784–869, with these changes.
- **`replay(baseline, scenario, customCallings)`** → `ReplayResult`, where
  `{ occupancy: Record<seatId, personId|null>, holdings: Record<personId, seatId[]>, vacantPool, memberPool, skipped: SkippedEvent[] }`.
  1. Seed occupancy from the baseline.
  2. `vacantPool[r] = {status:"open"}` for each root **that exists**.
  3. `memberPool[p] = {status:"open"}` for each person root **that exists**.
  4. Apply events in order.
  5. **D2: an event naming a seat or person not in the baseline plus custom callings is not
     applied.** It is pushed to `skipped` as
     `{ eventId, reason: "person_gone" | "calling_gone" }`. Roots and person roots that no longer
     exist are likewise reported as `skipped` entries with `eventId: null`.
- **`applyEvent` assign — the prototype's ripple rules, generalised to holdings:**
  1. `prev = occupancy[callingId]`.
  2. Set `occupancy[callingId] = personId` and add the seat to `holdings[personId]`.
  3. If `fromCallingId` is non-null, the person holds it, and it differs from `callingId`: remove
     it from their holdings, set its occupancy to null, and set
     `vacantPool[fromCallingId] = vacancyDefault(fromCallingId)`.
  4. If `prev` exists and differs from the person: remove the seat from `holdings[prev]`; if `prev`
     now holds nothing, set `memberPool[prev] = {status:"open"}`.
  5. Delete `vacantPool[callingId]` and `memberPool[personId]`.
  6. For each subordinate seat `s` of `callingId` with an occupant `o`:
     - Vacate it and remove it from `o`'s holdings.
     - `vacantPool[s] = {status:"accepted", auto:true, reason:"opened — <title> changed"}`.
     - If `o` now holds nothing: `memberPool[o] = {status:"accepted", auto:true, reason:"released — <title> changed"}`.
- **`fromCallingId` when the event is created** (in `workspaceActions`):
  - It is the person's single current draft seat, if they hold exactly one and it differs from the
    target.
  - If they hold several, it is `null`: the new calling is **added**.
  - The picker row shows "Also holds: …" so this is visible. That is the multi-calling rule in one
    sentence, and it goes in the header.
- **`applyEvent` toggle:** flip the entry if it exists, otherwise no-op. This is unchanged.
- **Port unchanged:** `isEligible(member, calling)` (gender `any` passes; a null member gender
  fails a gendered calling), `vacancyDefault`, `subordinatesOf`, `traceChain`, `rootsSummary`.
- **`matchingScenarios(kind, id, scenarios)`** is the prototype's `matchingBranches`, but the caller
  passes the list. Both the count badges and the filtered browser pass **branches only**, which
  fixes bug 7.
- **`pickerCandidates(baseline, replay, callingId, { eligibleOnly, search })`** →
  `{ rows: Candidate[]; total: number }`.
  - Excludes current occupants of the seat. Filters on eligibility and on name.
  - Sorts by name and caps at 50 (P9).
  - A candidate is `{ personId, name, draftSeatIds, tenureMonths: number | null }`. `tenureMonths`
    is shown only when they hold exactly one draft seat that is also a baseline seat.

**`workspaceActions.ts`** — pure reducers.
- Signature: `(workspace, context, …args) → workspace`. `context` holds `{ baseline, newId: (prefix) => string }`.
- One function per prototype action in the spec, with the listed bug fixes:

| Action | What it does |
|---|---|
| `toggleRoot(id)` / `togglePersonRoot(id)` | Add or remove a root. |
| `addPlannedStart(callingId, personId)` | Removes the calling and the person from roots. **Bug 8:** refuses a calling already in `plannedStarts` and returns the workspace unchanged. |
| `removePlannedStart(index)` | **Bug 9:** returns a new workspace, so the screen pushes undo like every other action. |
| `startSandbox()` | Seeds `history` from `plannedStarts`, computing `fromCallingId` as above. |
| `resolveCalling(callingId, personId)` | Appends an assign event. |
| `resolveMultiple(callingId, personIds)` | The first person goes live; each other person becomes a branch labelled `"<title> — <name>"` with `parentId = live.id`. |
| `togglePoolStatus(kind, key)` | Appends a toggle event. |
| `createCustomCalling(title, org)` | Id `custom-<newId>`, `gender: "any"`, `adultOnly: false`. Adds it to `live.roots`. |
| `renameCustomCalling(id, title)` | Refused once `enteredInLcr`. |
| `markEnteredInLcr(id)` | Sets `enteredInLcr`. |
| `finalize()` / `unlock()` | Set or clear `finalized`. |
| `cutAt(historyIndex, keepEvent, branchFirst)` | See bug 10. |
| `resumeBranch(branchId)` | See bugs 1 and 2. |
| `goToSandboxHome()` | See bug 1. |
| `deleteBranch(id)` | Removes the branch. |
| `renameBranch(id, label)` | Renames the branch. |
| `reset()` | Fresh live scenario; clears branches, custom callings and `finalized`. |
| `addReceivedScenario(received)` | Used in cs4. |

**Bug fixes**
- **`cutAt` (bug 10):** after "Change this decision", if the cut event's `callingId` is not in the
  replayed `vacantPool`, add it to `live.roots` so its picker can open.
- **`resumeBranch` (bugs 1 and 2):**
  - The live scenario is parked **keeping its own id**, so its children stay nested.
  - The resumed branch becomes `live`.
  - `started` is set `true`.
  - If the live scenario is not started, or has no assign events, it is discarded instead of parked.
- **`goToSandboxHome` (bug 1):** parks the live scenario keeping its id (only when started with at
  least one assign event), then creates a fresh live scenario with `parentId: null`.

**Fixed in the screen, not the reducers**
- **Bug 4:** the member-pool sub-line reads "No calling before" instead of "Previously null".
- **Bug 5:** "Not sure yet — add without a calling" only **adds** the person root and never toggles
  it off.
- **Bug 6:** the chip reads "<title> · held by <first name>" instead of "swap w/".

**Undo snapshots** are whole `SandboxWorkspace` values. That is trivial because the reducers are
immutable.

#### Task 7b: cs2 tests
- **`tests/lib/callingSandboxBaseline.test.ts`**
  - A single-seat title with 0, 1 and 2 holders.
  - A many-holder title with three holders gives three member-keyed seats.
  - An unknown title lands in "Other", is counted, and is open to anyone.
  - A vacant standard seat exists.
  - `reportsTo` resolves.
  - A member holding two callings has both `callingIds`.
  - Tenure months are correct across a year boundary, and absent without a date.
  - `category: youth` gives `adult: false`.
  - Use **made-up names only**.
- **`tests/lib/callingSandboxEngine.test.ts`**
  - Port the prototype's ripple behaviour:
    - Calling a new bishop vacates the old seat and releases both counselors with
      "released — Bishop changed" / "opened — Bishop changed", status accepted.
    - Moving a counselor leaves their seat accepted with "holding — awaiting a proposal from the
      Bishop".
    - Displacing an occupant puts them in the member pool, open.
    - Toggle flips; a toggle after a cut is a no-op.
  - The multi-holding rule:
    - A person with two seats gains a third without losing either (`fromCallingId` null).
    - A displaced person who still holds another seat does NOT enter the member pool.
  - **D2:**
    - An event naming a moved-out person, or a seat that disappeared, is skipped with the right
      reason, and later events still apply.
    - A root that disappeared is reported.
  - `isEligible` against a null gender.
  - `pickerCandidates` caps at 50 and reports `total`.
  - `matchingScenarios` counts branches only.
- **`tests/lib/callingSandboxActions.test.ts`** — every reducer, especially:
  - `resumeBranch` keeps lineage, and children stay nested under the parked id.
  - Resuming from the landing page sets `started` and parks nothing.
  - `goToSandboxHome` with no moves discards the scenario.
  - `cutAt` with all four combinations of `keepEvent` and `branchFirst`.
  - `cutAt`'s bug-10 root.
  - `addPlannedStart` refuses a duplicate.
  - `resolveMultiple` labels and parents.
  - `reset` clears everything.

### Slice cs3 — the screens

#### Task 8: Screen root, autosave, undo/redo
**File:** `app/(app)/calling-sandbox/CallingSandboxScreen.tsx` (create, `"use client"`)

**Props:** `{ baseline, initialWorkspace: { document: SandboxWorkspace | null; version: number }, received, initialView, wardTimezone, currentUserId }`.

**State**
- `workspace` starts from the saved document, or `emptyWorkspace(newId)`.
- `version`.
- `undoStack` and `redoStack`, each capped at 100 entries.
- Ephemeral UI state, as in the prototype:
  - `expanded`: the single-open vacant row
  - `memberLookup`: the single-open member row, independent of `expanded`
  - `pointMenu` and `pointStep`
  - `multiMode` and `multiSelected`
  - `pickerSearch`
  - `planningFor`
  - `pairingCallingId` and `pairingSearch`
  - `browser: { open, filter }`
  - `countPopover`
  - `lockDialogOpen`
  - `saveState`: `"saved" | "saving" | "error" | "conflict"`

**Undo and redo**
- `dispatch(reducer)` pushes the current workspace to undo, clears redo, sets the new workspace,
  resets the ephemeral UI exactly as the prototype's `applySnapshot` does, and schedules a save.
- `guard(fn)` opens the lock dialog when finalized. Use the prototype's list of guarded and
  unguarded actions.

**Autosave**
- Debounce at 800 ms, then `PUT { baseVersion: version, document }`.
  - On success, store the new version.
  - On 409, set `saveState = "conflict"`, show a `FormError` with the server's sentence and a
    **Reload** button, and stop saving. Never overwrite.
  - On another failure, show "Could not save your sandbox. Your changes are still on this screen —
    try again." with **Try again**.
- Show a quiet status line under the header: "Saved" / "Saving…" / the error.
- Save on `visibilitychange` to hidden if a save is pending.

**Layout** — the header from spec §3:
- Title: "Calling sandbox".
- Subtitle: "Work the pools until every ripple is placed or accepted, then finalize. Nothing here
  changes a real calling."
  - This is the prototype's wording with its last clause made true; the prototype said "Nothing
    touches the real roster until it's exposed".
- **Header buttons**, in order: Scenarios (N), Undo, Redo, Sandbox home (started only), Start over
  (started only, `ConfirmDeleteButton`-style two clicks, P7).
- On a phone, wrap them and keep each 44×44.
- **Body:** the landing when `!workspace.started`, otherwise the started view (cs3 Tasks 9–11).
- **`eligibleOnly`** is saved to the page view on change (`PUT /api/session/page-view`).

**Styling**
- Use the app's tokens and primitives, not the prototype's scoped CSS. Map:
  - rust → the "needs attention" tone (`Pill tone="missing"`)
  - gold → "ok for now" and the point menu (`tone="pending"`)
  - pine → primary
- A dashed border plus 0.85 opacity on accepted pool rows, as in the prototype.
- Check `plans/P1-design-system.md` only for the token names.

#### Task 9: Step 1 (landing)
**Files:**
- `StepOnePanel.tsx`
- `CallingListPicker.tsx`
- `CountPopover.tsx`
- `ReceivedScenariosPanel.tsx` (a placeholder that renders nothing until cs4)

Rebuild spec §4 "Step 1 box" verbatim: eyebrow, title, subs, three sections, the footer and its
button texts.

**Changes from the prototype**
- **Count badges (P1):** every root chip, person-root chip and "Already decided" chip shows "(n)"
  when `matchingScenarios(...)` over **branches** is greater than 0. Tapping it opens
  `CountPopover`, which uses the spec's text and "View in Scenarios". That opens the filtered
  browser **after** closing the popover, without the late-close bug.
- **`CallingListPicker`:**
  - Collapsed by default, opens when the user types, "Browse all (N)" / "Hide list".
  - Rows show the title, a "custom" tag, the org, and the baseline holder name or *Vacant*.
  - **Group rows under org headings** when the list is browsed unfiltered. This is a deliberate
    small departure for about 150 real titles; a typed search shows a flat list as in the
    prototype.
  - Excludes callings already in `plannedStarts` (bug 8).
- **The person search** shows up to 8 matches, as in the prototype.
- **The "Which calling for X?" picker** lists only eligible callings. A many-holder title shows
  each seat with its holder ("Primary Teacher — held by A.").
- **D2 notes:** if the saved live scenario has `skipped` roots, show one line above the footer:
  "N starting points are no longer on the ward list and were left out."

#### Task 10: Pools, custom callings, branches
**Files:**
- `PoolsPanel.tsx`
- `TenureBadge.tsx`
- `CustomCallingsPanel.tsx`
- `BranchesPanel.tsx`

Rebuild spec §4 "Vacant callings pool", "Members without a calling pool", "Custom callings box"
and "Saved branches" verbatim. The layout is two columns at ≥820px and one column below.

**Changes**
- **The candidate list** uses `pickerCandidates`.
  - It shows "Currently: <titles joined with ', '>" or "No current calling".
  - It shows "Also holds: …" when adding would keep their other seats.
  - `TenureBadge` shows "N mo in calling", gold with `CircleAlert` when N < 12.
  - The footer reads "Showing 50 of N — type to narrow" when capped.
- **Member pool:**
  - "No calling before" (bug 4).
  - The chips read "<title> · vacant" / "<title> · held by <first name>" (bug 6). The list holds
    eligible **seats**: vacant standard and custom seats, plus held seats.
  - Cap at 30 with a search box above, because a woman is eligible for about 100 seats. This is a
    phone departure; note it.
- **Saved branches:**
  - The label input renames on **blur or Enter**, not every keystroke, so a rename is one undo
    step (bug 9).
  - A branch with `receivedFrom` shows a small "From <name>" chip.

#### Task 11: Plan box, point menu, finalize, browser, lock
**Files:**
- `PlanPanel.tsx`
- `ScenariosBrowser.tsx`
- `LockDialog.tsx`

Rebuild spec §4 "Plan box" and §3 "Scenarios browser" / "Lock dialog" verbatim.

**Changes**
- **Skipped moves (D2):** a move that replay `skipped` still renders in its place, struck through,
  with "No longer on the ward list" (`person_gone`) or "This calling is no longer on the ward list"
  (`calling_gone`). It stays cuttable. A moved-out person is still named on the line; the baseline
  keeps former members by name only (decided walking scenario 110).
- **Scenario names:** a parked or cut scenario's default name lists its decided pairs first
  ("Dana Whitmore → Bishop"), then its open callings (`scenarioSummary()`, decided walking scenario 110).
- **Finalized note (P8):** "Saved as a draft plan. Only you can see it."
- **`canFinalize`** also requires no skipped events in the live scenario, with the note "N moves
  name someone or a calling no longer on the ward list — change or cut them first."
- **Browser:**
  - Tree when unfiltered; flat and filtered over **branches only** (bug 7).
  - Nodes with `receivedFrom` show "From <name>".
  - "Go to this scenario" is guarded and runs `resumeBranch`.
  - Each row gets a **Send a copy** button. It is added in cs4; leave a slot.
- **Every window closes only itself** (100-D1).

#### Task 11b: cs3 tests
- **`tests/components/callingSandbox/StepOnePanel.test.tsx`**
  - Picking a calling, then "(add person)", then a member puts an "Already decided" chip in place.
  - The footer count and the button label match the selection.
  - A calling already planned is absent from the list.
  - "Not sure yet" never removes an existing person root.
- **`tests/components/callingSandbox/PlanPanel.test.tsx`**
  - The point menu's two steps call `cutAt` with the right arguments.
  - A skipped move renders its sentence.
  - Finalize is disabled while anything is open or skipped.
  - While finalized, clicking a move opens the lock dialog.
- **Run `explicitTimeZone.test.ts`.**

### Slice cs4 — send a copy

#### Task 12: Notification trigger (four copies)
**Files:**
- `supabase/seed/notification_triggers.sql`
- `lib/notifications/triggerDefaults.ts`
- `testing/infrastructure/seedUtils.ts` (`NOTIFICATION_TRIGGERS`)
- `SPEC.md` §Trigger Keys

Add `calling_sandbox_scenario_received`, with default roles `bishop` and `counselor`.
`tests/db/notification-triggers-seed.test.ts` must pass. The backfill is already in 110c.

#### Task 13: Send and received routes
**Files:**
- `app/api/calling-sandbox/sent/route.ts` (create)
- `app/api/calling-sandbox/received/[id]/route.ts` (create)

**`POST /api/calling-sandbox/sent`**
1. Gate with `canUseCallingSandbox`, then parse `sendScenarioSchema`.
2. Recipient checks:
   - `recipientUserId === user.id` → `InvalidInputError("Choose one of the other bishopric members.")`.
   - `await assertAssignableBishopricMember(user.wardId, input.recipientUserId, supabase)`, which
     answers a 400 sentence for anyone outside the bishopric.
3. **Strip the scenario to what it needs.** Keep only custom callings referenced by its roots,
   planned starts or events. Drop `receivedFrom`; the server sets the sender.
4. `insertReceived` with the service client and `label = input.scenario.label`.
5. `emitNotification`:
   ```ts
   emitNotification({
     wardId,
     triggerKey: "calling_sandbox_scenario_received",
     title: "A calling scenario was sent to you",
     body: `${senderFullName} sent you a scenario in the Calling sandbox.`,
     recipientUserIds: [recipientId],
   })
   ```
   **Never put a calling title, member name or the label in the notification.** Calling
   deliberations are confidential, and a notification body is a second copy.
6. Audit `calling_sandbox_scenario_sent` with detail `{ receivedId, recipientUserId, eventCount }`.
7. Respond 201 `{ id }`.

**`PATCH /api/calling-sandbox/received/[id]`** (`params` is a Promise)
- Gate, parse `receivedActionSchema`, then `markReceived` with the service client, scoped to the
  caller as recipient.
- Audit `calling_sandbox_scenario_added` or `calling_sandbox_scenario_dismissed` with `{ receivedId }`.
- Respond 200.
- **Order on Add:** the client first applies `addReceivedScenario` and lets its autosave succeed,
  THEN calls `PATCH added`.
  - If the `PATCH` fails, the row stays listed and a second Add would duplicate it. So
    `addReceivedScenario` refuses a received id already present (`receivedFrom.receivedId`); add
    `receivedId` to the type.
  - **Never mark it added before the copy is saved.**

#### Task 14: Send window, Sent to you panel
**Files:**
- `SendScenarioWindow.tsx`
- `ReceivedScenariosPanel.tsx`
- Wire both into the browser, the plan box and the page

**Send window**
- Opened from **Send a copy** on the plan box (live scenario) and on each browser row.
- Title: "Send a copy of this scenario".
- Text: "They get their own copy to change as they like. Yours stays as it is."
- Two large buttons, one for each **other** bishopric member, from `listBishopricUsers` read on the
  page and passed down. With only one other member, show only them; with none, "There's nobody
  else in the bishopric to send to."
- After sending: "Sent to <name>." and **Done**. The window stays open on its sentence; do not
  auto-close (102-D1's precedent).

**Sent to you panel**
- The page reads `listReceived` and passes it down.
- It shows at the top of **both** the landing and the started view.
- Title: "Sent to you".
- One row per item: the label, "From <sender name> · <date in the ward's zone>", and the
  scenario's move count, with the buttons:
  - **Add to my scenarios**: runs the reducer, which creates a branch labelled
    `"From <first name>: <label>"` with `parentId: null`. Custom callings are merged, and an id
    clash gets a fresh id with references remapped. After the save succeeds it calls
    `PATCH added`, refetches the list and shows "Added to your scenarios — open it from Scenarios."
  - **Dismiss**: `ConfirmDeleteButton`-style two clicks, then `PATCH dismissed`.
- A received scenario replays against **the receiver's** baseline. That is the same ward and the
  same paste, but D2 applies if they differ.

#### Task 14b: cs4 tests
**Route tests**, extending `tests/routes/calling-sandbox.test.ts`, seeded with
`notificationTriggers: [{ triggerKey: "calling_sandbox_scenario_received", defaultRoles: ["bishop","counselor"] }]`:
- The bishop sends to `counselor1` → 201. A received row exists. One notification row exists for
  `counselor1`, and its body contains no label text.
- The audit detail has no label.
- Sending to self → 400.
- Sending to `wardSecretary` → 400 with a sentence.
- `wardSecretary` sending → 403.
- `counselor1` `PATCH added` → 200.
- A second `PATCH` → 400 "already added or dismissed".
- `counselor2` `PATCH` on `counselor1`'s row → 400 (zero rows; RE-READ confirms unchanged).

**Action test:** `addReceivedScenario` twice with the same received id leaves one branch, and
remaps a clashing custom calling id.

## Testing Strategy

**Unit (pure)** — the engine, baseline, actions and LCR-date parsing:
- `tests/lib/callingSandboxEngine.test.ts`
- `tests/lib/callingSandboxBaseline.test.ts`
- `tests/lib/callingSandboxActions.test.ts`
- the additions to the existing `lcrCallingMap` test file (find it with `Grep "parseLcrCallings" tests/`)

This is where most of the value is. The prototype's behaviour is reproduced as table-driven cases.

**RLS** — `tests/rls/calling-sandbox.test.ts`, the highest-value suite:
- owner-only, with no bishopric arm on workspaces
- recipient and sender on received rows
- no other role, no other ward, no super admin
- inserts refused with 42501
- updates and deletes are zero-row
- the release policy

**Route** — `tests/routes/calling-sandbox.test.ts`:
- the workspace version check and 409
- the send and receive flow
- 403 for a non-bishopric role
- 400 sentences
- audit rows

**Source-reading** — `tests/lib/callingSandboxSites.test.ts`:
- one querying file
- nothing writes members, callings or users

**Components** — `StepOnePanel` and `PlanPanel` interaction tests (Testing Library).

**Existing guards that must stay green:**
- `permissions.test.ts`
- `releasedModules.test.ts`
- `releasedRoutesCovered.test.ts`
- `navigationRoutesExist.test.ts`
- `navigation.test.ts`
- `module-release-policies.test.ts`
- `notification-triggers-seed.test.ts`
- `explicitTimeZone.test.ts`
- `rls-enabled.test.ts`
- `ward-isolation.test.ts`
- `user-author-fks.test.ts`

**Test data:** made-up names only. Never copy anything from `prototype/WLT.jsx`'s roster.

## Test Scenarios (Harness)

### Scenario 110: Calling sandbox on a seeded ward
**Tags:** callings, full, phone, security
**Purpose:** Walk the whole sandbox flow on a realistic ward with a full bishopric and presidencies,
vacancies, a many-holder title and a person with two callings. Seeding gives the tester a real-sized
roster instantly.
**Seed data summary:**
- users — 4:
  - `sbbishop` (bishop)
  - `sbcounsel1` (counselor, position 1)
  - `sbcounsel2` (counselor, position 2)
  - `sbclerk` (ward_secretary)
- members — about 60 made-up members, with `gender`, `category` (including 8 youth) and `callings`
  text with "(dd Mon yyyy)" dates. They include:
  - a full bishopric
  - an Elders Quorum and a Relief Society presidency
  - a Primary with **no President** (a vacant standard seat)
  - "Primary Teacher" held by 3
  - one member holding two callings
  - one unknown title ("Ward Bulletin Editor")
  - one member with a calling sustained 4 months ago (a gold tenure badge)
- `calling_sandbox_workspaces` — 1 for `sbbishop`. A saved scenario with one branch, and one move
  naming a member whose status is `moved_out` (D2).

**Tester action:** sign in as `sbbishop` at 375px, open **Callings**, and work the flow. Then sign
in as `sbclerk` and try the tile and the URL.

**Verification checklist:**
- [ ] The tile is on the dashboard for `sbbishop` and absent for `sbclerk`; `/calling-sandbox` as
      `sbclerk` shows the not-permitted sentence.
- [ ] The saved scenario reopens where it was left, with its branch in Scenarios (2).
- [ ] The moved-out member's move is struck through with "No longer on the ward list", and Finalize
      is disabled with the sentence.
- [ ] Step 1: Browse all lists callings grouped by organization. Primary President shows *Vacant*.
      "Ward Bulletin Editor" sits under Other. Each Primary Teacher seat names its holder.
- [ ] Choosing Bishop as a root and pairing a counselor gives an Already decided chip. Start sandbox
      reads "Start sandbox with N starting points".
- [ ] Calling a new bishop releases both counselors into the pools as "ok for now", with the
      released/opened reasons.
- [ ] Picking Relief Society President shows only women unless "show everyone" is on, and that
      switch is remembered after a reload.
- [ ] The two-calling member shows "Also holds: …" in a picker, and keeps their other calling after
      being assigned.
- [ ] The 4-month member shows a gold "4 mo in calling" badge.
- [ ] Undo/Redo, cutting a move (all four options), Sandbox home and Go to this scenario behave as
      in the prototype. Children stay nested in the tree after a resume.
- [ ] Start over needs a second tap ("Confirm?").
- [ ] After a reload everything is still there. A second tab saving, then the first tab saving,
      shows "This sandbox changed in another window" and Reload.
- [ ] Database check: no row in `members`, `ward_role_assignments` or `users` changed during the
      walk (compare `updated_at`/counts before and after).
- [ ] No horizontal overflow at 375px, and every button is at least 44×44.

### Scenario 111: Send a scenario to another bishopric member
**Tags:** callings, full, security
**Purpose:** The send → receive → add flow, and its privacy. It needs two bishopric logins and a
seeded scenario.
**Seed data summary:**
- Same ward and users as 110.
- `sbbishop`'s workspace holds a scenario labelled "Spring changes" with 3 moves and a custom
  calling.

**Tester action:** as `sbbishop`, send "Spring changes" to `sbcounsel1`. Sign in as `sbcounsel1`,
add it, change it, then sign back in as `sbbishop`.

**Verification checklist:**
- [ ] The send window offers exactly the two counselors and ends on "Sent to <name>." with Done.
- [ ] `sbcounsel1` has a notification that names the bishop and contains no calling or member names.
- [ ] Sent to you shows the scenario with "From <bishop> · <date>" and 3 moves.
- [ ] Add to my scenarios creates the branch "From <first name>: Spring changes" with its custom
      calling, and the row leaves the panel.
- [ ] Changing it in `sbcounsel1`'s sandbox does not change `sbbishop`'s original.
- [ ] `sbcounsel2` never sees it, in the UI or by reading the table.
- [ ] Dismiss needs two taps and removes the row.
- [ ] The audit rows carry ids only (no label).

**Scenario infrastructure**
- Add a `createCallingSandboxWorkspace()` helper to `seedUtils.ts`, using
  `insertRow("calling_sandbox_workspaces", …)`.
- Build the seeded documents with the real reducers from `workspaceActions.ts`, so they always match
  the schema. If importing from `lib/` breaks the harness tsconfig, build them literally instead,
  and run `npm run harness:typecheck`.

## Validation Commands

Run lint, typecheck and build in parallel where possible (the machine has 16 cores). Run Vitest
from **PowerShell**.

```bash
# Database (cs1, before tests that touch the new tables)
npm run db:push
npm run db:types

# Linting
npm run lint

# Type checking
npm run typecheck
npm run harness:typecheck

# Tests (PowerShell, cwd C:\Claude\WardLeadershipTools)
npx vitest run tests/lib/callingSandbox tests/rls/calling-sandbox.test.ts tests/routes/calling-sandbox.test.ts tests/components/callingSandbox
npm test

# Harness
npm run manifest

# Production build
npm run build
```

## Integration Notes

**What it connects to**
- **Reads only:** `members` (active, paged) and `users` (sender names, bishopric list).
- **Writes only:** its two tables, plus `audit_log` and `notifications` through the shared helpers.
- **No other module reads it.** That is asserted by the source-reading test.

**Not built, held for later** (see the backlog's Deferred "Carry out a sandbox calling plan"):
- the From the Agenda queue
- sending a scenario to the agenda
- Calling Requests as a source
- carrying out a plan
- auto-filing finished scenarios
- the prototype's "exposed at a meeting" lifecycle

**Engine reuse.** `engine.ts` stays specific to callings (seats and people). The Ministering
sandbox (P9) should reuse the **workspace/undo/autosave/branch** machinery (`workspaceActions`'
branch and cut functions, the store's versioned document, the screen's dispatch). It should not
force its companionships through calling seats. Note this in `P9-sandboxes-and-requests.md`.

**Deploy order**
1. `npm run db:push` (migration 110, additive).
2. Deploy.
3. Super admin ticks **Calling sandbox** for Buffalo Ward under Stakes & Wards → Edit released
   modules.

Wards with no release-settings row get it immediately, which is the bishopric only, by permission.

**Docs to update in the same change:**
- `SPEC.md`: tables, routes, trigger key
- `FEATURES.md`
- `plans/prototype/module-map.md`: the row and §6
- `plans/P9-sandboxes-and-requests.md`
- the `loadCallingReview.ts` comment
- a CLAUDE.md §9 entry in the retro step

**One decision to put back to the user at the end of `/execute`:** autosaves write no audit row
(Task 5). If they want one, it is a one-line change, with detail `{ version }`.
