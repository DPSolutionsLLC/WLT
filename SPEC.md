# Ward Leadership Tools (WLT)
### Technical Specification

---

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14+ (App Router) |
| Hosting | Vercel |
| Database | Supabase (Postgres) |
| Auth | Supabase Auth |
| Realtime | Supabase Realtime |
| File Storage | Supabase Storage |
| Vector Search | Supabase pgvector |
| AI | Claude API (`claude-sonnet-5`) — adaptive thinking, effort inside `output_config` |
| PDF Generation | `@react-pdf/renderer` or `puppeteer` (server-side) |
| Email | Resend (for agenda and program PDF distribution) |
| Styling | Tailwind CSS with dark mode support (`dark:` variant) |
| State | React Context + SWR or TanStack Query |

---

## Multi-Ward Architecture

Every table includes a `ward_id` foreign key. All queries are scoped to the active ward.

**AMENDED 2026-09-20 — the unit hierarchy is being built (P2), not deferred.** The sentence that
stood here said this "enables future multi-ward support without schema changes"; it does, and the
schema changes are now scheduled.

```
units
  id, unit_number (the REAL church-assigned number, nullable until known),
  type check (type in ('area','stake','ward')),
  parent_id → units (nullable), name, created_at

wards.unit_id        → units    -- 1:1 backfill for every existing ward
users.active_ward_id → wards    -- nullable; null means "my own ward"
members.mrn          text       -- membership record number, nullable
```

**Creating a ward unit provisions the ward (ITER-041, 2026-10-15).** `POST /api/units` with
`type: "ward"` (super admin only) also runs `provisionWard()` (`lib/units/provisionWard.ts`): a
`wards` row with `unit_id` set and `settings { cross_org_visibility: false, timezone:
"America/Denver" }`, seven `organizations` (every `ORGANIZATION_TYPES` value but `other`), and one
`notification_settings` row per `NOTIFICATION_TRIGGER_DEFAULTS` entry
(`lib/notifications/triggerDefaults.ts`, the fourth copy of the trigger list, held to the seed by
`tests/db/notification-triggers-seed.test.ts`). Optional `callingRole: "bishop" | "counselor"`
(refused on a non-ward unit) creates the caller's calling there. Any failure removes the ward and
the unit, so no half-made ward survives. The response is `{ unit, ward, callingCreated }`.
`PATCH /api/units/[id]` renaming a ward unit also renames `wards.name` behind it.

**Released modules per ward (ITER-041, migration 091).**

```
ward_release_settings
  ward_id          uuid PK → wards (on delete cascade)
  released_modules text[] NOT NULL   -- catalog keys; NO ROW = everything released
  updated_by       uuid → users (on delete set null), updated_at timestamptz
  -- SELECT: ward_id = current_ward_id() or is_super_admin(). No write policy.

ward_module_released(p_module text) → boolean   -- security definer; true for a super admin,
                                                -- for a ward with no row, or when listed
session_context()  + released_modules text[], is_super_admin boolean
module_release_policies() → (table_name, policy_qual)   -- service_role, drift test only
```

Each module-owned table carries a restrictive `<table>_module_released` policy (`for all to
authenticated`). The table → module mapping, module labels, permission prefixes and route
prefixes live in `lib/access/releasedModules.ts`. `SessionUser` gains `releasedModules:
ReleasedModuleKey[] | null` and `isSuperAdmin: boolean` (both required). `PUT
/api/wards/[id]/released-modules` with `{ modules: string[] | null }` — super admin only;
`null` removes the row; audited as `released_modules_updated` with `{ targetWardId, modules }`.

Module keys (ITER-044, migration 092): `sacrament`, `topic_history`, `program`, `music`,
`calendar`, `agendas`, `roster`, `visits`, `youth`, `tithing`, `personal_tools`, `knowledge`,
`ai_settings`, `admin`, `sacrament_ordinances`, and `zoom` (ITER-051, owning `zoom.*`, `/zoom` and
`zoom_remote_links`). `sacrament` is the Sacrament tile alone
(`talks.*`, `topics.*`). **`topic_history` owns a route and nothing else**: its page reads the
talks, which are Sacrament's, so it is hidden by route (the bounce, and `isReachable()` in
`lib/auth/navigation.tsx`). **`music` owns no table**: `hymn_selections`, `musical_numbers` and
`sunday_music` are also written by Sacrament and read by Program, so they carry no release policy
and Music is refused through `can()`. `program` owns `programs`; `calendar` owns
`conducting_rotation` and `sunday_org_conducting`.

**Model generically, build narrowly.** `type` covers area/stake/ward because real church
structure also has missions and districts as stake-equivalents, and how far up this goes is
uncertain. **No area- or district-level screens are built** — only the shape anticipates them.

### The switch, not cross-ward policies

`current_ward_id()` is one `stable security definer` function (migration 019) behind all 173 of
its references. It becomes:

```sql
coalesce(users.active_ward_id, users.ward_id)
```

and **the 131 existing policies do not move.** A stake officer reaches another ward through an
**authorized switch**, after which every policy is already correct for the ward they are in. The
authorization lives in the policy on `users.active_ward_id`, not in the route.

`current_org_id()` gets the same treatment and **must return NULL across a switch** — a visiting
stake officer holds no organization in the ward they are visiting, and their own `org_id` points
at a row in a different ward entirely. `household_stewardships`, `visit_goals`, `activity_logs`
and `youth_activity_profiles` all scope on it. `is_bishopric()` must likewise be false for a
visitor.

**Private notes never widen.** `visit_private_notes` and `activity_private_notes` stay
`user_id = auth.uid()` regardless of any switch.

### Roles

The role set gains `stake_president`, `stake_counselor`, `stake_secretary`, `super_admin` and two
specialists. It does **not** gain one value per organization: a calling is
`role × org_id × counselor_position`, and `counselor_position` has existed since migration 002.
Twenty-six of the prototype's thirty-three named roles are already reachable.

The **assignment carries the ward**, not the role. Roles stay reusable templates.

---

## Database Schema

### `wards`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
name            text NOT NULL
created_at      timestamptz DEFAULT now()
settings        jsonb  -- ward-level configuration (see Ward Settings)
```

### `organizations`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
name            text NOT NULL  -- 'Bishopric', 'Elders Quorum', etc.
type            text NOT NULL  -- 'bishopric' | 'elders_quorum' | 'relief_society' | 'young_men' | 'young_women' | 'primary' | 'sunday_school' | 'other'
is_active       boolean DEFAULT true
created_at      timestamptz DEFAULT now()
```

### `users`
```sql
id              uuid PRIMARY KEY REFERENCES auth.users(id)
ward_id         uuid NOT NULL REFERENCES wards(id)
first_name      text
last_name       text
email           text
username        text   -- youth PIN accounts only; unique per ward, case-insensitive
-- No pin_hash column. Migration 021 dropped it: the PIN is the password on a synthetic
-- Supabase Auth account ({username}@youth.{ward-uuid}.invalid), so Supabase owns the hashing
-- and there is exactly one credential store. See plans/retros/auth-c-youth-pin.md.
role            text  -- 'bishop' | 'counselor' | 'ward_secretary' | 'executive_secretary' | 'org_president' | 'org_counselor' | 'org_secretary' | 'music_coordinator' | 'ward_council_member' | 'sacrament_manager'
org_id          uuid REFERENCES organizations(id)  -- null for bishopric/ward-level roles
counselor_position  integer  -- 1 or 2 for counselors; null otherwise
is_active       boolean DEFAULT true
theme_preference    text DEFAULT 'system'  -- 'light' | 'dark' | 'system'
created_at      timestamptz DEFAULT now()
```

### `invites`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
email           text
role            text            -- null on a person invite (ITER-058 cr4); kept for invites made before it
member_id       uuid            -- (member_id, ward_id) → members; the person the invite names (migration 106)
org_id          uuid REFERENCES organizations(id)
counselor_position  integer
invited_by      uuid REFERENCES users(id)
token           text UNIQUE NOT NULL
expires_at      timestamptz
used_at         timestamptz
declined_at     timestamptz     -- "No, this isn't me"; the link is dead (migration 107)
created_at      timestamptz DEFAULT now()
-- CHECK (member_id IS NOT NULL OR role IS NOT NULL)
```

**An invite names a person on the ward list, not a role (ITER-058 cr4).** `POST /api/auth/invite`
takes `{ email, memberId }` (`.strict()`, so a body carrying `role` is a 400) behind
`canManageMemberLinks()`. The server derives the calling from the person's ward list callings
(`deriveMemberCalling()` in `lib/auth/invites.ts`, over `lib/callings/lcrCallingMap.ts`) and refuses,
with a sentence, a person with no recognised or resolvable calling or one already linked to an
account. The row stores `member_id` and **no role**. The invite page re-derives, so it names the
calling the roster gives today. `POST /api/auth/register` requires `confirmedIdentity: true` for a
person invite ("Yes, this is me"; `false` is refused by the schema), re-derives, and refuses a calling
that is no longer recognised **before the auth user is created**. It then creates the calling with
`source: 'roster'` and the link with `method: 'invite'`, `linked_by` = the sender, through
`linkByInvite()` in `lib/callings/memberLinks.ts`; a failure undoes the whole registration. An invite
made before cr4 still carries its role and redeems as `source: 'manual'`. Audit `invite_created` and
`user_registered` carry `memberId` and `role`, never a name.

**One live link per person, and "not me" (migration 107, decided walking scenario 105).** A new invite
expires the person's other waiting invites; if that fails the response's `warning` says so. `GET
/api/auth/invite?memberId=` (same gate, caller's client) returns `{ waiting: { url, email, expiresAt } |
null }` so the window can show a link that was never copied. `POST /api/auth/invite/not-me` takes `{ token
}` (`.strict()`, public, service role): one conditional UPDATE sets `invites.declined_at` on a usable person
invite, after which claiming and previewing refuse it. It writes audit `invite_declined` with `user_id`
null and `{ inviteId, memberId }`, and notifies whoever sent the invite (`invite_declined`). A second
press or an unknown token answers 400 with the ordinary refused-invite sentence.

**Callings with no linked account (cr4).** `listUnlinkedHolders()` (pure, `lib/callings/callingReview.ts`),
loaded by `loadUnlinkedHolders()`: every active member the title map gives a resolvable calling whose
record no account is linked to. Each is `invite`, `invited` (an unused, undeclined, unexpired invite names them),
`declined` (their NEWEST invite was answered "not me"; offers Invite again)
or `maybe_account` (an unlinked ward account's email equals their roster email, so no Invite is
offered). Not a review row: nothing on it is ticked or applied, and it is not on the paste checklist.

### `youth_login_attempts`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid NOT NULL REFERENCES wards(id)
username        text NOT NULL   -- lower-cased; keyed by username, not user id, so an attempt
                                -- against an unknown username is still counted
failed_count    integer NOT NULL DEFAULT 0
locked_until    timestamptz     -- five consecutive failures locks for 15 minutes
last_failed_at  timestamptz
created_at      timestamptz DEFAULT now()
UNIQUE (ward_id, username)
```
RLS enabled with **no policies**: only the PIN login route touches it, and that route runs with
the service-role client because its caller is unauthenticated by definition. Never stores a PIN.

### `households`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
family_name     text NOT NULL
address         text
latitude        numeric
longitude       numeric
do_not_contact  boolean NOT NULL DEFAULT false
created_at      timestamptz DEFAULT now()
```

`do_not_contact` is a HOUSEHOLD-level flag and a **separate axis** from `members.status =
'do_not_contact'`. The member status answers "may we call this person"; this answers "may we call
on this family at all". A do-not-contact household stays on the roster, stays **visible and marked**
on the visit dashboard, and is counted in **no** visit statistic (migration 050, ITER-018
Decision 4). It is deliberately not folded into the moved-out rule, which would make the household
disappear.

### `members`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
household_id    uuid REFERENCES households(id)
first_name      text NOT NULL
last_name       text NOT NULL
category        text  -- 'adult' | 'youth' | 'child'
gender          text  -- 'male' | 'female'
status          text DEFAULT 'active'  -- 'active' | 'moved_out' | 'do_not_contact'
phone           text
-- Migration 090 (ITER-040), all nullable, written by the roster paste import:
full_name       text  -- LCR "Full Name"; with birth_date, the paste's match key
preferred_name  text  -- LCR "Last, First"; first_name/last_name are split from it
birth_date      date
email           text
class_assignment, callings, callings_sustained, callings_set_apart,
ministering_brothers, ministering_sisters   text   -- SILENT: overwritten by every paste,
has_ministering_brothers, has_ministering_sisters  boolean  -- never reviewed, never published
created_at      timestamptz DEFAULT now()
-- No `notes` column. Member notes are bishopric-only, and RLS grants or denies a row,
-- never a column — so they live in `member_notes` below, behind their own policy.
```

### `member_notes`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid NOT NULL REFERENCES wards(id)
member_id       uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE
body            text NOT NULL
created_by      uuid REFERENCES users(id)
created_at      timestamptz DEFAULT now()
updated_at      timestamptz DEFAULT now()
-- RLS: is_bishopric() AND ward_id = current_ward_id(), on every operation
```

### `member_organizations`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid NOT NULL REFERENCES wards(id)
member_id       uuid REFERENCES members(id)
org_id          uuid REFERENCES organizations(id)
-- Links members to their organizations for filtered roster views
```

### `sundays`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
date            date NOT NULL  -- UNIQUE (ward_id, date), not UNIQUE alone
type            text DEFAULT 'standard'  -- 'standard' | 'fast_sunday' | 'stake_conference' | 'general_conference' | 'holiday' | 'special'
notes           text
conducting_user_id  uuid REFERENCES users(id)
speaking_slots  integer DEFAULT 3
slot_config     jsonb  -- array of {slot_number, length_minutes, type}
presiding_override  text  -- if not the bishop, free text name/title
references_finalized_at  timestamptz  -- migration 079. "These references are ready"
references_skipped_at    timestamptz  -- migration 079. "Not giving references this round"
speakers_finalized_at    timestamptz  -- migration 088 (ITER-036). Finalizing sends the speakers' asks
prayers_finalized_at     timestamptz  -- migration 088 (ITER-036 fb). Finalizing sends the prayers' asks
created_at      timestamptz DEFAULT now()
```
`references_finalized_at` and `references_skipped_at` are never both set (CHECK
`sundays_references_one_decision`). Both null means open. `skipped` is a recorded decision, never
an empty list. A topic change clears `references_finalized_at` and leaves a skip standing
(`lib/topics/finalize.ts`); adding a reference clears either, removing one clears only a finalize
(`lib/references/finalize.ts`).
`speakers_finalized_at` is set by `PATCH /api/sundays/[id]/speakers-finalized` and cleared by it, by
a speaker set, changed or cleared on a talk, and by a new talk with a speaker
(`lib/sacrament/finalizePeople.ts`). A decline never clears it. Migration 088 backfilled it on every
Sunday that already had an ask, so no live Sunday moved.
`prayers_finalized_at` is the same for the two prayers: set and cleared by
`PATCH /api/sundays/[id]/prayers-finalized`, and cleared when who prays is set, changed or cleared
(`POST /api/prayers`, `PATCH /api/prayers/[id]` `assign`). A prayer ask's decline and a stage move
never clear it.

### `conducting_rotation`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
position        integer  -- 1=Bishop, 2=1st Counselor, 3=2nd Counselor
user_id         uuid REFERENCES users(id)
effective_from  date
created_at      timestamptz DEFAULT now()
```

### `topics`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
title           text NOT NULL
category        text  -- 'doctrinal' | 'scriptural' | 'conference_talk' | 'seasonal' | 'custom'
description     text
suggested_scriptures    jsonb  -- array of strings, e.g. ["Alma 32:21"]. See the note below
suggested_talks         jsonb  -- array of strings, e.g. ["Ministering — April 2018"]
source          text  -- 'ai_generated' | 'manual' | 'library'
status          text DEFAULT 'active'  -- 'active' | 'archived'
last_assigned_at    timestamptz
created_at      timestamptz DEFAULT now()
```

**The two jsonb columns are arrays of plain strings**, not the objects sketched above. talks-c
settled it that way because nothing in the app produces a `relevance_note` or a `url`, and giving
either column a richer shape now would be guessing at what Phase 5 emits. `lib/validation/topic.ts`
validates the shape on write for the reason `calendar-a` gives about `slot_config`: nothing
validates a jsonb blob on read, and Phase 6 reads these directly to build the printed program, so
a malformed entry stored today breaks a PDF months from now, far from the boundary that accepted
it. If Phase 5 needs a richer shape, it changes the Zod schema and migrates the existing rows —
it does not start writing a second shape into the same column.

**There is no delete route for a topic.** Archiving is how a topic leaves the library, because a
topic referenced by an assignment must not vanish from that assignment's history.

**`last_assigned_at` NO LONGER MOVES — retired 2026-09-29 (migration 086).** It used to be stamped
at `approve` so the library could show what had been used. A talk's topic is now the words typed
for it (`assignments.topic_title`), so nothing writes to `topics` any more; the table and its data
are kept, unread, until a later migration drops them. `tests/db/topic-last-assigned.test.ts` now
pins that approve leaves the stamp alone.

### `topic_candidates`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
title           text NOT NULL
category        text  -- same five as topics.category
description     text
suggested_scriptures    jsonb  -- array of strings
suggested_talks         jsonb  -- array of strings
status          text DEFAULT 'pending'  -- 'pending' | 'accepted' | 'rejected'
accepted_topic_id   uuid REFERENCES topics(id)
reviewed_by     uuid REFERENCES users(id)
reviewed_at     timestamptz
created_at      timestamptz DEFAULT now()
```

Added by migration 028 (talks-c). **This table exists so there is nowhere for an AI-generated
topic to land except a queue a person reviews** (CLAUDE.md rule 3). Phase 5 writes `pending` rows
here and never inserts into `topics`; if a Phase 5 plan proposes otherwise, that is the rule-3
violation this table exists to make impossible.

BISHOPRIC-ONLY under its own four policies — it is not in migration 019's ward-wide loop.
`topic_candidates_review_pair` refuses a reviewed row with no reviewer, so an accept is always
attributable to a person and a moment.

Accept and reject are **per candidate**. There is no array in the schema and no "accept all": a
bulk accept is an auto-add wearing a button.

### `assignments`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
sunday_id       uuid REFERENCES sundays(id)
member_id       uuid REFERENCES members(id)
external_speaker_name   text  -- ITER-004: a speaker who is not on the ward roster
external_speaker_title  text  -- an honorific the planner TYPED, e.g. 'President'. Never derived
assignment_type text  -- 'sacrament_talk' | 'organizational' | 'returning_missionary' | 'new_member' | 'youth_speaker' | 'high_council' | 'other'
counts_toward_rotation  boolean DEFAULT true
topic_id        uuid REFERENCES topics(id)  -- RETIRED by migration 086: kept for its data, never read or written
topic_title     text  -- migration 086: the words the speaker was asked to speak about. 1–200 chars after trimming, or null
slot_number     integer
slot_length_minutes integer
pipeline_stage  text DEFAULT 'plan'  -- 'plan'|'review'|'approve'|'request'|'confirm'|'notify'|'speak'|'appreciate'|'complete'
planned_by      uuid REFERENCES users(id)
plan_submitted_at   timestamptz
approved_at     timestamptz
requested_at    timestamptz
requested_by    uuid REFERENCES users(id)
request_outcome text  -- 'accepted' | 'declined' | 'pending'
request_notes   text
confirmed_at    timestamptz
notify_message  text  -- approved outgoing message text
notify_sent_at  timestamptz
notify_sent_by  uuid REFERENCES users(id)
sunday_confirmed_at timestamptz
thank_you_message   text
thank_you_sent_at   timestamptz
thank_you_sent_by   uuid REFERENCES users(id)
completed_at    timestamptz
contact_waived_at   timestamptz  -- the REQUEST/CONFIRM/NOTIFY/APPRECIATE stages waived for an external speaker
contact_waived_by   uuid REFERENCES users(id)
created_at      timestamptz DEFAULT now()

-- CHECK assignments_speaker_exactly_one: a member, OR an external name, OR neither (an
--   unfilled slot). Never both (migration 025).
-- CHECK assignments_waiver_external_only: contact_waived_at only when member_id is null.
--   Waiving the contact stages for somebody on the roster would hide a real outstanding task.
-- CHECK assignments_waiver_pair: both waiver columns move together or neither does.
```

### `assignment_approvals`
UNIQUE (assignment_id, user_id) — migration 025. The APPROVE gate counts rows and calls them
people; this constraint is what makes that true. Without it one counselor can insert three rows
and satisfy a 3-of-3 gate alone.
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid NOT NULL REFERENCES wards(id)
assignment_id   uuid REFERENCES assignments(id)
user_id         uuid REFERENCES users(id)
approved        boolean
comment         text
created_at      timestamptz DEFAULT now()
```

### `talk_references`
Migration 079. The scriptures and talks a member of the bishopric chose for ONE talk — from a
search of the ward's own library, or typed by hand. Nothing here is generated.
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid NOT NULL REFERENCES wards(id)
assignment_id   uuid NOT NULL  -- (assignment_id, ward_id) -> assignments, ON DELETE CASCADE
kind            text NOT NULL  -- 'scripture' | 'talk' | 'other' (other arrives from search only)
citation        text NOT NULL  -- 1–300 characters after trimming
document_id     uuid           -- (document_id, ward_id) -> knowledge_documents, ON DELETE SET NULL (document_id)
source          text NOT NULL  -- 'search' | 'manual'; a manual row never carries a document_id
created_at      timestamptz DEFAULT now()
```
Attached to the TALK, never to a slot number, and with no `sunday_id` copy. No `created_by`
(migration 069; the audit row records who). SELECT, INSERT and DELETE all on `is_bishopric()` —
migration 080 narrowed the read from `can_view_talks()`, because references are the bishopric's
planning material and nobody else reads them. No UPDATE policy — a reference is removed and re-added.

### `assignment_comments`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid NOT NULL REFERENCES wards(id)
assignment_id   uuid REFERENCES assignments(id)
sunday_id       uuid REFERENCES sundays(id)  -- for month-level comments
user_id         uuid REFERENCES users(id)
comment         text NOT NULL
level           text  -- 'month' | 'assignment'
created_at      timestamptz DEFAULT now()
```

### `assignment_history`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid NOT NULL REFERENCES wards(id)
member_id       uuid REFERENCES members(id)
assignment_id   uuid REFERENCES assignments(id)
outcome         text  -- 'accepted' | 'declined' | 'cancelled' | 'completed'
cancellation_days_notice    integer
notes           text
decline_reason  text  -- migration 083: 'not_available' | 'other'; declines only, null before 083
created_at      timestamptz DEFAULT now()
```

### `prayer_assignments`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
sunday_id       uuid REFERENCES sundays(id)
member_id       uuid REFERENCES members(id)
prayer_type     text  -- 'invocation' | 'benediction'
stage           text DEFAULT 'assign'  -- 'assign' | 'ask' | 'confirm' | 'done'
asked_by        uuid REFERENCES users(id)
asked_at        timestamptz
confirmed_at    timestamptz
created_at      timestamptz DEFAULT now()
```

### `planner_documents` *(ITER-045, migration 093)*
The Sacrament Planner's documents, stored as the Planner writes them. Written only through
`PUT`/`DELETE /api/sacrament-planner/documents`; read by the bridge through the user's own client.
```sql
id            uuid PRIMARY KEY DEFAULT gen_random_uuid()  -- surrogate: a realtime DELETE carries only this
ward_id       uuid NOT NULL REFERENCES wards(id) ON DELETE CASCADE
layer         text NOT NULL  -- 'real' | 'practice' (the Planner's t_ collections)
collection    text NOT NULL  -- 'sundays' | 'deferrals' | 'considers' | 'nameFixes' | 'rowFixes' |
                             -- 'goesBy' | 'marks' | 'holds' | 'people' | 'settings'
document_id   text NOT NULL  -- the Planner's own id, 1-200 characters
data          jsonb NOT NULL -- an object
updated_at    timestamptz NOT NULL DEFAULT now()
updated_by    uuid REFERENCES users(id) ON DELETE SET NULL  -- null only on imported rows
UNIQUE (ward_id, layer, collection, document_id)
-- RLS: ward_id = current_ward_id() and is_bishopric() on every verb; INSERT/UPDATE also
-- updated_by = auth.uid(). Restrictive release policy: 'sacrament'. In supabase_realtime.
```

### `planner_history` *(ITER-045, migration 093)*
The Planner's imported agenda history, injected where its page says `__DATA__`.
```sql
ward_id       uuid PRIMARY KEY REFERENCES wards(id) ON DELETE CASCADE
agenda_rows   jsonb NOT NULL  -- [id, date, type, role, printed, auto, status, note, key, file][]
meetings      jsonb NOT NULL  -- { date: [type, file, note] }
conducting    jsonb NOT NULL  -- { date: name }
imported_at   timestamptz NOT NULL DEFAULT now()
-- RLS: SELECT only, same predicate. No write policy; the import script uses the service role.
-- Restrictive release policy: 'sacrament'. Not in the realtime publication.
```

### `zoom_remote_links` *(ITER-051, migration 094)*
One stream remote-control link per position. Readable **only by its holder**; the bishopric pastes
links and never reads one back.
```sql
id                 uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id            uuid NOT NULL REFERENCES wards(id) ON DELETE CASCADE
position           text NOT NULL  -- 'bishop' | 'counselor_1' | 'counselor_2' | 'ward_clerk' | 'executive_secretary'
url                text           -- https:// only, <= 2000 chars; NULL exactly when turned off
holder_calling_id  uuid REFERENCES ward_role_assignments(id) ON DELETE SET NULL  -- the calling it was pasted for
set_by             uuid REFERENCES users(id) ON DELETE SET NULL
set_at             timestamptz NOT NULL DEFAULT now()
deactivated_at     timestamptz
deactivated_reason text           -- 'holder_changed' | 'turned_off'; NULL exactly when live
deactivated_by     uuid REFERENCES users(id) ON DELETE SET NULL
UNIQUE (ward_id, position)
-- RLS: SELECT only — ward_id = current_ward_id() and deactivated_at is null and
-- holds_remote_link(holder_calling_id, position) (the calling is active, is the reader's, is in
-- this ward, its account is active, and its role/counselor number still match the position).
-- No bishopric arm. No write policy: the routes write with the service role.
-- Restrictive release policy: 'zoom'. Not in the realtime publication.
```
`updateCalling()` and `endCalling()` turn off (`holder_changed`) every live link whose calling no
longer matches, so an undone change never revives a link.

### The ward's general Zoom link *(ITER-071 + ITER-067, migration 109)*
One general link per ward — Zoom's registration page — kept as **versions**, and one row per
hand-out. Both tables have **a SELECT policy for the bishopric alone** (`is_bishopric()` in
`current_ward_id()`, no clerk or executive secretary arm) **and no write policy**, plus the
restrictive `'zoom'` release policy. Only `lib/zoom/generalLink.ts` queries them.
```sql
-- zoom_general_links: versions; at most one current (replaced_at IS NULL) per ward
id, ward_id
join_url     text  -- https:// on zoom.us or a subdomain, ≤ 2000. HIDDEN from authenticated by a
                   -- column grant, so select("*") through a user's client is a 42501
created_by, created_at, replaced_at, replaced_by
UNIQUE (id, ward_id); UNIQUE (ward_id) WHERE replaced_at IS NULL

-- zoom_general_link_shares: never deleted; who-for may be corrected
id, ward_id, general_link_id (composite to zoom_general_links: the VERSION it sent)
shared_by, shared_at
recipient_kind  -- 'nobody' | 'person' | 'event'
member_id (composite to members, ON DELETE SET NULL (member_id)), display_name (snapshot), event_name
                -- a CHECK: nobody has none of the three; person has display_name; event has event_name
methods text[]  -- buttons pressed: 'text' | 'share' | 'email' | 'qr' | 'download' | 'copy'
corrected_by, corrected_at
```
Functions (service role only): `set_zoom_general_link(ward, actor, url)` stamps the current version
replaced and inserts the new one (the same URL returns the current id unchanged);
`clear_zoom_general_link(ward, actor)` stamps it and returns whether there was one.

### Zoom sign-ups *(ITER-052, migration 096)*
A public request for a stream link, reached from a QR code or a shared link. **A sign-up is a
request, not an invitee**: approval creates an ordinary `zoom_invitees` row
(`source = 'self_registration'`) and gives it the next free pool link. Every table below has **a
SELECT policy and no write policy** — readable by the bishopric, the ward clerk and the executive
secretary in `current_ward_id()`, with the restrictive `'zoom'` release policy — and anon has no
grant on any of them.
```sql
-- zoom_registration_settings: one row per ward
ward_id                uuid PRIMARY KEY REFERENCES wards(id) ON DELETE CASCADE
is_open                boolean NOT NULL DEFAULT false
auto_approve           boolean NOT NULL DEFAULT false
email_bishopric_on_new boolean NOT NULL DEFAULT true   -- only matters with auto_approve on
updated_by, updated_at, created_at

-- zoom_registration_questions: the ward's own questions; turned off, never deleted
id, ward_id, prompt (1-200), kind ('yes_no' | 'short_text'), audience ('everyone' | 'members' |
'non_members'), is_required, position, is_active, created_by, created_at, updated_at,
shown_when_yes_to  -- 097: a FOLLOW-UP, asked only when this yes/no question (same ward) is answered
                   -- Yes; null = ordinary. One level deep, parent must be yes/no (checked in
                   -- lib/zoom/registrationQuestions.ts). is_required applies only while it is asked.

-- zoom_registrations
id, ward_id, display_name, phone, phone_digits, email (lower-cased or NULL), says_member,
answers jsonb      -- SNAPSHOT: [{questionId, prompt, kind, answer}]
status             -- 'pending' | 'approved' | 'declined'
held_reason        -- 'approvals_on' | 'daily_limit' | 'same_phone' | NULL
status_token_hash  -- SHA-256 hex of the registrant's secret token; HIDDEN from authenticated by a
                   -- column grant, so select("*") through a user's client is a 42501
referral_code      -- 10 letters/digits, for "Share with a friend"; never the token
referred_by_registration_id, member_id (composite to members), matched_by, matched_at,
decided_by (NULL = approved automatically), decided_at, decline_note (bishopric only, never
shown to the registrant, never audited; NOT granted to authenticated since migration 098 — read
with the service role after canManageInvitees()), invitee_id UNIQUE (composite to zoom_invitees)

-- zoom_registration_responses: each bishopric member's answer (z3b)
registration_id, ward_id, user_id, response ('approve' | 'talk_first'), responded_at
PRIMARY KEY (registration_id, user_id)
```
`public_pages.page_type` gains `'zoom_registration'`; `zoom_invitees.source` gains
`'self_registration'`; `todos.zoom_registration_id` carries the "Match ___ to the roster" to-do (z3b).

Functions (all `security definer`):
- `zoom_registration_form(slug)` returns `ward_name, is_open, questions` — **anon**. One row only for
  an active `zoom_registration` page; `is_open` is false when closed or when Zoom is unreleased.
- `zoom_registration_status(token)` returns `slug, ward_name, display_name, status, link_given,
  join_url, referral_code` — **anon**. Found by the token's SHA-256; `join_url` only once approved
  with a link.
- `approve_zoom_registration(ward, registration, decided_by)` — **service role**. Status, invitee and
  link in one transaction; no row when no longer pending.
- `respond_to_zoom_registration(ward, registration, user, response)` — **service role** (z3b).
  Approval is unanimous across the active bishopric callings at the moment of each response.
  `'finish'` records nothing and re-runs the check, for a request left waiting on a released calling.

### `hymn_selections`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
sunday_id       uuid REFERENCES sundays(id)
hymn_type       text  -- 'opening' | 'sacrament' | 'closing'
hymn_number     integer
hymn_title      text
selected_by     uuid REFERENCES users(id)
ai_suggested    boolean DEFAULT false
created_at      timestamptz DEFAULT now()
```

### `musical_numbers`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
sunday_id       uuid REFERENCES sundays(id)
performer       text
piece_title     text
notes           text
created_at      timestamptz DEFAULT now()
```

### `sunday_music` (migration 089, ITER-038)
```sql
id                  uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id             uuid NOT NULL REFERENCES wards(id)
sunday_id           uuid NOT NULL  -- (sunday_id, ward_id) → sundays, on delete cascade
chorister_member_id uuid           -- a member OR a typed name, never both
chorister_name      text
organist_member_id  uuid
organist_name       text
status              text NOT NULL DEFAULT 'draft'  -- draft | submitted | approved
submitted_at        timestamptz
submitted_by        uuid REFERENCES users(id) ON DELETE SET NULL
approved_at         timestamptz
returned_at         timestamptz
returned_reason     text           -- sent_back | music_changed | topics_changed
return_note         text           -- the conductor's note, only with sent_back
UNIQUE (ward_id, sunday_id)
```
SELECT-only under RLS: every write is `lib/music/*` with the service role behind a route, and
`lib/music/musicReview.ts` is the only writer of `status`. A Sunday with no row is an empty draft.
`todos.music_sunday_id` + `todos.music_role` (`choose` | `review`) link the coordinator's
"Choose the music" and the conductor's "Review the music" to-dos to a Sunday.
Finalizing topics creates the coordinators' "Choose the music" (ITER-038 mc,
`lib/music/topicsHandoff.ts`); un-finalizing returns submitted music to draft as `topics_changed`.
`notification_user_prefs.email_enabled` (migration 089e) is the person's email opt-in per trigger;
the music coordinator's toggle writes it on `music_topics_ready` and `music_sent_back` together.

### `hymns` (static reference table)
```sql
id              integer PRIMARY KEY
number          integer NOT NULL
title           text NOT NULL
topic_tags      text[]  -- for AI suggestion matching
```

### `programs`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
sunday_id       uuid REFERENCES sundays(id)
draft_data      jsonb  -- full program content snapshot (NEVER public)
public_data     jsonb  -- the safe projection; the only part anon can read. See Public Pages
pdf_url         text   -- Supabase Storage URL
status          text DEFAULT 'draft'  -- 'draft' | 'pending_approval' | 'approved' | 'distributed'
created_by      uuid REFERENCES users(id)
approved_by     uuid REFERENCES users(id)
approved_at     timestamptz
distributed_at  timestamptz
distributed_by  uuid REFERENCES users(id)
created_at      timestamptz DEFAULT now()
```

### `visit_goals`

A goal has **no period**. It has a rolling cadence, and progress is measured from each household's
OWN last completed visit rather than from a shared period boundary. `deadline` is presentation
only — it drives no arithmetic (migration 050, ITER-018).

```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
org_id          uuid REFERENCES organizations(id)
title           text
target_type     text  -- 'all_households' | 'specific_households' | 'custom'
cadence_amount  integer  -- >= 1; null together with cadence_unit
cadence_unit    text     -- 'day' | 'week' | 'month' | 'year'
notice_amount   integer  -- how far ahead of due a household reads "Approaching"
notice_unit     text     -- 'day' | 'week' | 'month' | 'year'
deadline        date     -- optional, presentation only
kind            text NOT NULL DEFAULT 'cadence'  -- 'cadence' | 'sweep' (migration 102)
started_on      date NOT NULL  -- the ward's date the goal began; a sweep counts visits from it
ended_at        timestamptz    -- null while active; never deleted once set
end_reason      text           -- 'completed' | 'set_aside'; set exactly when ended_at is
created_by      uuid REFERENCES users(id)
created_at      timestamptz DEFAULT now()
```

**Migration 102 (ITER-055 bv4): a goal is a SWEEP or a CADENCE, and an ended goal is history.** A
sweep is "visit every household once" from `started_on` and carries no cadence or notice (a CHECK);
progress is `done / partly reached / not yet` from `lib/visits/sweep.ts`, where done is
`isDoneVisit()` and **once done stays done for that sweep**. `visit_goals_one_active_per_org` is a
partial unique index on `(ward_id, org_id) nulls not distinct where ended_at is null` — one active
goal per organization. Ending is `PATCH /api/visit-goals/[id]` with `{ end }` alone; an ended goal
refuses every further change (409), and the Past goals tab recomputes its final numbers against
`ended_at` (`lib/visits/goalHistory.ts`), never storing them. The Bishopric's goal is stored on the
ward's bishopric-typed organization, and its progress reads the visits with `org_id = null`.

CHECK constraints make amount and unit **inseparable** (`(amount is null) = (unit is null)`), so
half a cadence is unrepresentable. Migration 051 drops the outgoing `cadence`, `cadence_months`,
`goal_period_start` and `goal_period_end`, and is applied AFTER the new code deploys.

### `household_visit_cadences`

One organization's cadence for one household, overriding that organization's goal. **Absent means
"use the goal"** — there is no sentinel row meaning "default", so clearing an override is a DELETE.

A join table rather than a column on `households`, because the same family can be on a 3-month
cadence for the Elders Quorum and a 12-month one for the Relief Society at the same time
(ITER-018 Decision 2).

```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
household_id    uuid NOT NULL
org_id          uuid NOT NULL  -- NOT NULL, unlike visit_goals.org_id: a null-org row would be
                               -- invisible to its own author under `org_id = current_org_id()`
cadence_amount  integer NOT NULL  -- >= 1
cadence_unit    text NOT NULL     -- 'day' | 'week' | 'month' | 'year'
created_by      uuid REFERENCES users(id)
created_at      timestamptz DEFAULT now()
updated_at      timestamptz DEFAULT now()
UNIQUE (household_id, org_id)
```

RLS mirrors `visit_goals` exactly — four policies. **Migration 053 widened the SELECT** on this
table and on `visit_goals` for cross-org visibility, reversing ITER-018's "a cadence is a
configuration, not a report". The setting now widens an organization's whole progress; see
`household_stewardships` below for the full list. The cadence had to follow the goal because a band
prefers the per-household override, so widening the goal alone would render a band computed from
the wrong interval.

### `household_stewardships`

Which households are an organization's to visit **at all**. The cadence beside it says *how often*;
this says *whether*. **Zero rows for an organization means the whole ward** — the same
absent-means-default idiom — so no ward's numbers moved when migration 052 was applied, and an
empty table is the correct post-migration state.

```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
household_id    uuid NOT NULL
org_id          uuid NOT NULL  -- NOT NULL for the same reason as above
created_by      uuid REFERENCES users(id)
created_at      timestamptz DEFAULT now()
UNIQUE (household_id, org_id)
```

**Three policies, not four. There is no UPDATE policy and its absence is a decision** — membership
is presence or absence, and the row carries no payload to update.

**SINCE MIGRATION 099 (ITER-055) SHARING IS PER ORGANIZATION, SET BY THE BISHOPRIC.** The ward
switch (`ward_allows_cross_org_visibility()`) no longer appears in any visit policy; it governs
youth follow-ups only. Six SELECT policies now read
`ward_id = current_ward_id() and (is_bishopric() or visit_org_visible_to_caller(org_id))`:

| Policy | What it shares |
|---|---|
| `visit_logs_select` | what happened |
| `household_stewardships_select` | whose family it is |
| `visit_goals_select` | what interval they hold it to |
| `household_visit_cadences_select` | the override on that interval |
| `visit_appointments_select` | what is booked |
| `visit_participants_select` | who went |

`visit_org_visible_to_caller(owner)` is true for the reader's own organization, or when a
`visit_org_sharing` row shares the owner with the reader's organization. **A null owner is the
Bishopric** (bishopric visits are stored with `org_id = null`) and is reached only through a grant on
the ward's `bishopric`-typed organization. **No write policy moved**, and `visit_private_notes` is
untouched and always will be (rule 5).

### `visit_org_sharing` (migration 099)

```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid NOT NULL REFERENCES wards(id)
owner_org_id    uuid NOT NULL  -- whose visits    (owner_org_id, ward_id) → organizations
viewer_org_id   uuid NOT NULL  -- who may read them (viewer_org_id, ward_id) → organizations
created_by      uuid REFERENCES users(id) ON DELETE SET NULL
created_at      timestamptz DEFAULT now()
UNIQUE (owner_org_id, viewer_org_id), CHECK (owner_org_id <> viewer_org_id)
```

**A SELECT policy (ward-wide) and no write policy.** The only writer is `PUT /api/visit-sharing`
(service role, behind `visits.manage_sharing` — non-overridable — AND a bishopric calling), which
replaces the ward's whole set, audits `visit_sharing_updated` and notifies the other two. The
Bishopric is refused as a viewer. Day one: a ward whose switch was on got every pair except those
involving the Bishopric.

### `visit_assignments` (migration 103, ITER-055 bv5)

```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid NOT NULL REFERENCES wards(id)
org_id          uuid NOT NULL  -- the organization whose goal it is (the Bishopric's) → organizations
household_id    uuid NOT NULL  -- (household_id, ward_id) → households
goal_id         uuid NOT NULL REFERENCES visit_goals(id) ON DELETE CASCADE
assigned_to     uuid NOT NULL REFERENCES users(id)  -- a bishopric member (subject column, checked by the route)
assigned_by     uuid REFERENCES users(id) ON DELETE SET NULL
created_at      timestamptz DEFAULT now()
ended_at        timestamptz  -- null while open; ended, never deleted
end_reason      text  -- reassigned | unassigned | visited | goal_ended; set exactly when ended_at is
UNIQUE (household_id, org_id) WHERE ended_at IS NULL  -- one open assignment per household
```

**A SELECT policy and no write policy.** Read by the bishopric, the assignee, and any organization the
Bishopric's visits are shared with. The only writer is `lib/visits/assignments.ts` on the service role:
`POST /api/visit-assignments` (`{ householdIds, assignedTo }`, bulk; reassigns a household somebody
else holds) and `PATCH /api/visit-assignments/[id]` (`{ assignedTo }` or `{ unassign: true }`), both
behind `visits.assign` (non-overridable) AND a bishopric calling; the assignee must hold a bishopric
calling in this ward. **Assigning needs an active Bishopric goal** (409 otherwise). Each assignment
puts **"Visit the ___ family"** on the assignee's To Do (`todos.visit_assignment_id`, written only by
`lib/todos/visitLinks.ts`) — no checkbox, 409 on delete while open. It closes on a **finished visit
recorded by the Bishopric** dated on or after the goal's start (`source_completed`, "Visited."), on a
reassignment or unassignment (`closed_reason` `reassigned` / `unassigned`) and when the goal ends
(`goal_ended`). A visit that still needs a visit adds a `visit_partly_reached` line and leaves it open.
Another organization's visit does not touch it.

### `user_member_links` (migration 105, ITER-058 cr1)

```sql
id            uuid PRIMARY KEY DEFAULT gen_random_uuid()
user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE
ward_id       uuid NOT NULL REFERENCES wards(id) ON DELETE CASCADE
member_id     uuid  -- (member_id, ward_id) → members; null only while a request is pending
status        text NOT NULL  -- pending | active | declined | ended; ended, never deleted
method        text  -- email_match | admin | invite; set on every active link
requested_at  timestamptz
linked_by     uuid REFERENCES users(id) ON DELETE SET NULL  -- null for email_match
decided_by    uuid REFERENCES users(id) ON DELETE SET NULL
decided_at    timestamptz
ended_at      timestamptz
ended_by      uuid REFERENCES users(id) ON DELETE SET NULL
created_at    timestamptz DEFAULT now()
UNIQUE (user_id, ward_id) WHERE status IN ('pending', 'active')
UNIQUE (member_id) WHERE status = 'active'
```

Which person on the ward list an account is, **per ward**. **A SELECT policy and no write policy**:
you read your own, the bishopric reads the ward's. The only writer is `lib/callings/memberLinks.ts`
on the service role. No released-module policy — linking is account-level.

- `GET /api/member-link` — my link in the ward I am acting in, and an **email candidate**: the one
  active member whose email (case-insensitive) is my login email. Two such members → no candidate.
- `POST /api/member-link` — `{ action: "confirm", memberId }` (re-checked against the login email; 403
  otherwise) or `{ action: "ask" }` (a `pending` row; idempotent). Signed-in session only, no
  permission: a ward that has not released To Do must still be able to link.
- `POST /api/admin/member-links` `{ userId, memberId }` and `PATCH /api/admin/member-links/[id]`
  `{ action: "decline" | "end" }` — `admin.manage_users` AND a bishopric calling or super admin.
  **Linking, declining or ending your own account is refused (403)**, the super admin included. The
  account must hold a calling in this ward; the member must be active in this ward.

Audit: `member_link_created` / `_requested` / `_approved` / `_declined` / `_ended`, ids and method
only. Each notifies the bishopric (`notifyOtherBishopric`).

`ward_role_assignments` gains `source` (`manual` | `roster` | `override`, default `manual`),
`override_by` and `override_at` (set exactly when `source = 'override'`).

**The Calling review (cr2).** Computed on read by `buildCallingReview()` (`lib/callings/callingReview.ts`),
never stored: for every account with an **active** link, the roster's calling (through
`lib/callings/lcrCallingMap.ts`) against the app's. Row kinds: `change`, `call` (no calling here yet),
`release` (moved out, gone from the list, or no recognised calling), `override` (the super admin's,
differing from the list), `unresolvable` (no or several organizations of the type; cannot be applied).
Roles the roster does not decide (`super_admin`, `sacrament_manager`, stake roles) are skipped, and a
`ward_council_member` is never proposed for release unless they left the list. Row ids carry the
target, so a tick the recompute no longer produces is **stale**, never guessed. Every row starts
unticked.

- `GET /api/callings/review` — the rows. `POST /api/callings/review` `{ selectedIds }` — recomputes,
  then applies each ticked row through `createCalling` / `updateCalling` / `endCalling` with
  `source: 'roster'`. Each guard refuses only its own row: the last active bishop, **your own calling
  unless you are the super admin**, and a row that cannot be applied. Answers
  `{ applied, refused: [{ id, sentence }], stale }`. Both verbs: `admin.manage_users` AND a bishopric
  calling or super admin; reads and writes on the service role after that check.
- `POST /api/callings/override` `{ userId, role, orgId, counselorPosition }` — **super admin only**
  (`session_context().is_super_admin`), own calling allowed. Writes `source: 'override'`,
  `override_by`, `override_at`. `role` is one of `INVITABLE_ROLES`; the last-bishop guard applies.
  `DELETE /api/callings/override` `{ userId }` — clears it back to `roster` (linked) or `manual`.
- `PATCH /api/admin/users/[id]` now takes `{ isActive }` only (`.strict()`): **Admin → Users no longer
  sets a role, organization or counselor position.** Deactivating your own account is a 400.

Audit: `calling_changed_from_roster` (one per applied row), `calling_override_set`,
`calling_override_cleared` — ids, roles, organizations and positions, never names. An apply sends one
`notifyOtherBishopric` naming every change.

An account whose session resolves to a ward where it holds no active calling (a released calling)
lands on **`/no-calling`**: one sentence and Sign out. `lib/auth/session.ts` throws `NoCallingError`,
and `requireSessionUser()` / `getSessionUserForPage()` redirect on it; sign-out still audits.

### The calling sandbox (migration 110, ITER-060)

```sql
-- calling_sandbox_workspaces: one private document per bishopric member
id          uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id     uuid NOT NULL REFERENCES wards(id) ON DELETE CASCADE
user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE
document    jsonb NOT NULL                 -- ≤ 1 MB; validated by lib/validation/callingSandbox.ts
version     integer NOT NULL DEFAULT 1     -- each save names the version it was based on
created_at  timestamptz, updated_at timestamptz
UNIQUE (ward_id, user_id)

-- calling_sandbox_received: a copy of a scenario sent to another bishopric member
id                uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id           uuid NOT NULL REFERENCES wards(id) ON DELETE CASCADE
sender_user_id    uuid REFERENCES users(id) ON DELETE SET NULL
recipient_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE
label             text NOT NULL            -- 1–200 characters
scenario          jsonb NOT NULL           -- ≤ 200 KB; { scenario, customCallings } (cs4)
sent_at           timestamptz NOT NULL DEFAULT now()
added_at, dismissed_at timestamptz         -- never both
```

The bishopric's private calling sandbox, a **planning tool that changes no real calling**. **A SELECT
policy and no write policy** on both: a workspace is readable by its **owner alone** under a
bishopric calling (no bishopric arm — another member's sandbox is reached only by a sent copy); a
received row by its sender and recipient. Both carry the `calling_sandbox` released-module policy.
The only file that queries either is `lib/callings/sandbox/store.ts`, writing with the service role
behind `canUseCallingSandbox()` (`calling_sandbox.use`, non-overridable, AND a bishopric calling).

- `GET /api/calling-sandbox/workspace` — `{ document, version }`, or `{ document: null, version: 0 }`.
- `PUT /api/calling-sandbox/workspace` `{ baseVersion, document }` — `baseVersion: 0` creates it.
  200 `{ version }`; a stale version (or a second create) is **409** "This sandbox changed in another
  window. Reload to see the latest." **Every save is audited**, autosaves included (decided
  2026-12-04): `calling_sandbox_created` then `calling_sandbox_saved`, detail `{ version }` only,
  never the document. A refused stale save writes nothing.

The page (`/calling-sandbox`, cs3) autosaves 800 ms after the last change and, on a 409, stops saving
and offers Reload rather than overwriting the other window. Undo and redo are not saved.

**Sending a copy (cs4).** A received row's `scenario` column holds `{ scenario, customCallings }`,
the scenario plus only the custom callings it names, because the receiver's sandbox has never seen
the sender's. The receiver presses **Add to my scenarios**, which copies it in their own browser into
a top-level branch "From <first name>: <label>" and saves it through their own `PUT`; **only after
that save succeeds** is the row marked added. A custom calling whose id the receiver already uses for
something else gets a fresh id with every reference remapped. The notification and every audit row
carry **no label, calling title or member name** — calling deliberations are confidential.

Its baseline reads the ward's **active** members in full and every other member by **name only**
(`id, first_name, last_name`), so a saved move naming somebody who has moved out still shows who
it was; a former member is never offered, picked or proposed (decided walking scenario 110).

### `visit_appointment_companions` (migration 104, ITER-055 bv6)

```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid NOT NULL REFERENCES wards(id)
appointment_id  uuid NOT NULL  -- (appointment_id, ward_id) → visit_appointments ON DELETE CASCADE
user_id         uuid REFERENCES users(id)   -- an INVITED leader (subject column, checked by the route)
member_id       uuid  -- (member_id, ward_id) → members; a RECORDED roster member
label           text  -- a RECORDED typed name
status          text  -- pending | accepted | declined; set exactly when user_id is
responded_at    timestamptz  -- set exactly when status is accepted or declined
created_at      timestamptz DEFAULT now()
-- exactly one of user_id / member_id / label; one row per (appointment, user) and (appointment, member)
```

`visit_appointments.assignment_id uuid REFERENCES visit_assignments(id) ON DELETE SET NULL` (104a): the
visit was booked from a "Visit the ___ family" to-do.

**A SELECT policy and no write policy.** Readable by whoever can read the appointment, and an invitee
always reads their own invite. `visit_appointments_select` gains ONE arm, `is_visit_companion(id)`
(`security definer`; a pending or accepted invite on THAT appointment) — it never widens a visit log, a
participant, an assignment or a private note. The only writer is `lib/visits/companions.ts` on the
service role. `POST /api/visit-appointments` takes `companions` (the participants union, at most
`MAX_VISIT_COMPANIONS`; the booker, a leader with no calling in the ward, or a member off the roster is
a 400) and `assignmentId` (bishopric authors only, for an open assignment of the same household; 403 /
404 / 409). The appointment is inserted through the caller's client and its companions in one service
insert; if that fails the appointment is deleted again. Each invited leader gets
`visit_companion_invited`; the audit row carries counts only. `POST /api/visit-invites/[id]`
(`{ accept }`, `personal_tools.use`) answers once while pending — somebody else's invite is a 404, a
second answer a 409 — and a decline on an assignment's visit writes a `visit_companion_declined` line on
its open to-do. Cancelling or rescheduling notifies nobody (decided at bv6 start).

### `visit_logs`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
org_id          uuid REFERENCES organizations(id)
household_id    uuid REFERENCES households(id)
recorded_by     uuid REFERENCES users(id)  -- who typed it in (046); who WENT is visit_participants. visited_by dropped (049)
visit_date      date NOT NULL
visit_type      text NOT NULL DEFAULT 'in_home'  -- in_home | phone (101); a phone call is only ever an attempt
outcome         text NOT NULL DEFAULT 'completed'  -- completed | attempted (046)
needs_another_visit   boolean NOT NULL DEFAULT false  -- "Visited, but still needs a visit" (101); completed only
needs_another_reason  text  -- not_home | spouse_absent | asked_to_return | other; set exactly when the flag is (101)
attempt_detail  text  -- no_answer | left_message | no_message_left; attempts only (101)
arrangement     text NOT NULL DEFAULT 'drop_in'  -- appointment | drop_in (046)
shared_notes    text  -- visible to the organization, the bishopric, and organizations it is shared with (099)
flagged_for_ward_council    boolean DEFAULT false
flag_sent_at    timestamptz
discuss_in_bishopric    boolean NOT NULL DEFAULT false  -- "Discuss in bishopric meeting" (108, ITER-055 bv7)
bishopric_discussed_at  timestamptz  -- a published bishopric agenda carried the line; CHECK: only while discuss_in_bishopric (108)
created_at      timestamptz DEFAULT now()
```

**Discuss in bishopric meeting (ITER-055 bv7, migration 108b).** Its own pair, never the ward-council
flag: publishing stamps `flag_sent_at` for every `flag` line, so the agenda line has its own source,
`visit_discussion`. Asking (`POST /api/visits/[id]/discussion`, bishopric only) puts **one line**,
"Visit — ___ family — to discuss", under **Visits to discuss** on the soonest **draft bishopric**
agenda dated today or later (ward zone), or it waits and `POST /api/agendas` gathers it for the next
bishopric agenda — never a ward council one, and **no agenda is created to hold it**. Withdrawing
takes it off every draft; asking again clears the stamp. Publishing a bishopric agenda stamps
`bishopric_discussed_at`. The gather and the stamp use the service role, because the clerk and the
executive secretary build bishopric agendas and read no Bishopric visit; only the family name
crosses.

### `visit_private_notes`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid NOT NULL REFERENCES wards(id)
visit_log_id    uuid REFERENCES visit_logs(id)
user_id         uuid REFERENCES users(id)
notes           text NOT NULL
created_at      timestamptz DEFAULT now()
-- RLS: user_id = auth.uid() only
```

### `report_read_status`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid NOT NULL REFERENCES wards(id)
user_id         uuid REFERENCES users(id)
report_type     text  -- 'visit_log' | 'youth_activity'
report_id       uuid  -- references visit_logs.id or activity_logs.id
read_at         timestamptz
flagged         boolean DEFAULT false
```

### `youth_activity_profiles`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
org_id          uuid REFERENCES organizations(id)  -- nullable; NULL = ward-wide (migration 054a)
member_id       uuid NOT NULL REFERENCES members(id)
activity_name   text NOT NULL
school_org      text
activity_type   text NOT NULL  -- 'sport' | 'performance' | 'academic' | 'community' | 'other'
season_schedule text
notes           text
entered_by      uuid REFERENCES users(id)
created_at      timestamptz DEFAULT now()
```

`org_id` was added by migration 054a and is **the only activity table that carries one**. Events,
attendees and logs inherit their organization through the profile — a second copy of the answer
could disagree with the first. **Reads are ward-wide; only writes are org-scoped**, which is the
whole point: FEATURES.md §Module 10 gives the ward council the full calendar, and an org leader
entering an activity "for the Young Women" is not coordination. A **null `org_id` is a ward-wide
profile**, the same absent-means-default idiom as `household_stewardships`; there is no sentinel
row meaning "everybody".

`member_id` and `activity_type` became `NOT NULL` in migration 054b. Both were nullable only
because Foundation B created every table before anything wrote to one.

### `activity_calendars`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
profile_id      uuid REFERENCES youth_activity_profiles(id)
source_type     text  -- 'ics_upload' | 'google_sync' | 'manual'
source_url      text  -- for google_sync
last_synced_at  timestamptz
created_at      timestamptz DEFAULT now()
```

### `activity_events`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
calendar_id     uuid REFERENCES activity_calendars(id)
profile_id      uuid REFERENCES youth_activity_profiles(id)
title           text
event_type      text  -- 'home' | 'away' | 'tbd'
event_date      timestamptz
location        text
status          text DEFAULT 'upcoming'  -- 'upcoming' | 'cancelled' | 'completed'
occasion_id     uuid REFERENCES activity_occasions(id)  -- null = only this young person's
created_at      timestamptz DEFAULT now()
```

`title`, `event_date` and `event_type` became `NOT NULL` in migration 054c, and `event_type`
gained a `'tbd'` default.

The status set changed there too, and the two halves are separate decisions. **`covered` and
`uncovered` were removed** because the clock decides them: coverage is computed on read from
`(event_date, event_type, attendee count, now)`, the way `appointmentViewState()` computes
"missed", and a stored value the clock decides goes stale the moment nobody refreshes it — nothing
in this project refreshes anything. **`cancelled` was added** because a called-off game is a fact a
person knows and nothing else can express; without it the only way off the list is a delete, which
loses the record that it was ever scheduled.

`occasion_id` was added by migration 059b. **Null means this game is only this young person's**,
which is the ordinary state of nearly every row — the same absent-means-default idiom as `org_id`
on a profile, with no sentinel occasion meaning "alone". The foreign key is composite and carries
`ON DELETE SET NULL (occasion_id)`: the **column list is not optional**, because a bare `SET NULL`
on a composite key nulls `ward_id` too and the cascade raises (migrations 046/047).

### `activity_occasions`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid NOT NULL REFERENCES wards(id)
created_by      uuid REFERENCES users(id)
created_at      timestamptz DEFAULT now()
UNIQUE (id, ward_id)
```

**An identity and nothing else** — no title, no date, no location. All three already live on the
event rows the occasion links, and a second copy could disagree with the first. Two rows carrying
the same `occasion_id` are the same evening; the link is **explicit and stored, never inferred
from a matching title and date** (two school feeds write one fixture as "Game against Roosevelt"
and "Game vs Roosevelt", which is the same reasoning `classifyLocation.ts` refuses near-miss
matching on).

**Ward-wide policies on all four verbs** (migration 059c), matching `activity_events` rather than
the profile's org-scoped writes. A **cross-organization occasion is the point, not an edge case**:
one occasion holds a Young Men row and a Young Women row, and a write policy comparing
`current_org_id()` would make exactly that unwritable. The read must also be uniformly evaluable —
"who else is at this game" cannot have two answers from the same data.

**The ICS import does not create occasions.** A leader joins imported rows by hand.

### `activity_attendees`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid NOT NULL REFERENCES wards(id)
event_id        uuid REFERENCES activity_events(id)
user_id         uuid REFERENCES users(id)
assigned_by     uuid REFERENCES users(id)  -- null if self-added
confirmed_attendance    boolean
created_at      timestamptz DEFAULT now()
```

### `activity_logs`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
event_id        uuid REFERENCES activity_events(id)
logged_by       uuid REFERENCES users(id)
shared_notes    text
flagged_for_ward_council    boolean DEFAULT false
flag_sent_at    timestamptz
created_at      timestamptz DEFAULT now()
```

### `activity_private_notes`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid NOT NULL REFERENCES wards(id)
activity_log_id uuid REFERENCES activity_logs(id)
user_id         uuid REFERENCES users(id)
notes           text NOT NULL
created_at      timestamptz DEFAULT now()
-- RLS: user_id = auth.uid() only
```

### `goals` — RETIRED 2026-09-20

> **Superseded by `visit_goals` and dropped in P4.** Migration 010 created this as
> "ministering and visit goals"; Phase 7 + ITER-018 then built the same idea properly — amount
> + unit rather than whole months, four bands computed on read rather than a stored `status`,
> measured from each household’s own last completed visit rather than a dated period. Migration
> 029’s own comment already says the cached column is dead: *“The UI never reads this column.”*
>
> Retiring it also drops `refresh_goal_status()`, taking the clock-driven list from seven to six.
> **The drop migration runs AFTER the deploy that removes every reader** — PostgREST answers a
> select naming a missing column with a 400, which is why migration 063 was held back the same way.
>
> **One capability genuinely goes away:** `target_type` here is polymorphic (member / household /
> org / group) where `visit_goals` is per-organization only. Confirm before dropping.
>
> Schema kept below for reference until the drop lands.

### `goals` (retired)
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
org_id          uuid REFERENCES organizations(id)  -- NULL = ward-level, bishopric-only
title           text NOT NULL
target_type     text  -- 'member' | 'household' | 'org' | 'group'
target_id       uuid  -- polymorphic reference
desired_frequency_months    integer
last_fulfilled_at   timestamptz
status          text  -- 'on_track' | 'due_soon' | 'overdue'
notes           text
created_at      timestamptz DEFAULT now()
```
`org_id` was added in migration 030 and carries the access rule: NULL is a ward-level goal only the
bishopric sees, a set value is that organization's leadership plus the bishopric. It is the same
org-scoped shape `visit_goals` has had since migration 019. `org_id` says who OWNS the goal;
`target_type`/`target_id` say what it is ABOUT, and the two are independent.

### `tithing_sessions`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
session_date    date NOT NULL
created_by      uuid REFERENCES users(id)
auto_clear_at   timestamptz  -- first entry's created_at + 48h; NULL until the first entry
created_at      timestamptz DEFAULT now()
```

### `tithing_entries`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid NOT NULL REFERENCES wards(id)
session_id      uuid REFERENCES tithing_sessions(id)
entry_number    integer NOT NULL  -- auto-incremented within session
checks          jsonb  -- array of {check_number, amount}; amount is INTEGER CENTS
bills_100       integer DEFAULT 0
bills_50        integer DEFAULT 0
bills_20        integer DEFAULT 0
bills_10        integer DEFAULT 0
bills_5         integer DEFAULT 0
bills_2         integer DEFAULT 0
bills_1         integer DEFAULT 0
coins_dollar    integer DEFAULT 0
coins_half      integer DEFAULT 0
coins_quarter   integer DEFAULT 0
coins_dime      integer DEFAULT 0
coins_nickel    integer DEFAULT 0
coins_penny     integer DEFAULT 0
created_at      timestamptz DEFAULT now()
-- No personal information stored; no relation to members table
```

### `agendas`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
meeting_type    text  -- 'bishopric' | 'ward_council'
meeting_date    date NOT NULL
sections        jsonb  -- ordered array of {title, items[], carry_forward}
status          text DEFAULT 'draft'  -- 'draft' | 'published'
published_at    timestamptz
published_by    uuid REFERENCES users(id)
pdf_url         text
created_at      timestamptz DEFAULT now()
```

### `action_items`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
agenda_id       uuid REFERENCES agendas(id)
description     text NOT NULL
assigned_to     text                 -- free text; nothing computes against it
assigned_user_id uuid REFERENCES users(id) ON DELETE SET NULL  -- P5 migration 082: links the assignee's to-do
completion_review_requested_at timestamptz  -- P5 migration 082: the assignee marked their to-do done
due_date        date
status          text DEFAULT 'open'  -- 'open' | 'complete'
carried_from_agenda_id  uuid REFERENCES agendas(id)
completed_at    timestamptz
created_at      timestamptz DEFAULT now()
```
**Two keys, one item (P5 slice b).** Assigning `assigned_user_id` creates that person's linked
to-do (`lib/todos/sourceLinks.ts`, service role behind `agendas.manage`); reassigning deletes the
previous one if untouched, otherwise unlinks and keeps it. Completing the item **flags** the to-do
(`todos.source_completed_at`); completing the to-do **flags** the item
(`completion_review_requested_at`). Neither side ever completes or deletes the other. Carry-forward
copies `assigned_user_id` and moves the to-do's link onto the copy — the copy is the live item.
`assigned_user_id` is checked with `findUsersOutsideWard()` before it is written (400 otherwise).

### `todos`  *(P5, migration 081)*
A leader's own task or project. **Owner-only** — no policy admits anybody but `user_id`, the
bishop included (D2) — and **self-created only**: the INSERT policy requires `user_id = auth.uid()`
and `assigned_by IS NULL`, so another person's to-do can only arrive through a source that owns
the assignment, written with the service role (D3). Person, not role.
```sql
id                       uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id                  uuid NOT NULL REFERENCES wards(id)
user_id                  uuid NOT NULL REFERENCES users(id)   -- the owner
assigned_by              uuid REFERENCES users(id)            -- null = the owner added it
title                    text NOT NULL                        -- 1–300
notes                    text
tag                      text                                 -- 1–40
do_date                  date                                 -- when I mean to work on it
due_date                 date                                 -- when it must be done
scheduled_for            timestamptz                          -- "Schedule this" (P5 slice c)
scheduled_with_member_id uuid  -- (scheduled_with_member_id, ward_id) → members(id, ward_id)
completed_at             timestamptz
action_item_id           uuid REFERENCES action_items(id) ON DELETE SET NULL  -- P5 migration 082
source_completed_at      timestamptz  -- P5 migration 082: the meeting completed the linked item
ask_assignment_id        uuid REFERENCES assignments(id) ON DELETE SET NULL  -- migration 083: a talk's ask
closed_reason            text  -- migration 083: 'handed_over' | 'assistant_released' | 'speaker_changed'
                               -- | 'told_not_needed' | 'talk_back_on'  (migration 084)
                               -- | 'unfinalized'  (migration 088)
                               -- | 'music_reopened' | 'meeting_cancelled'  (migration 089)
                               -- | 'reassigned' | 'unassigned' | 'goal_ended'  (migration 103)
visit_assignment_id      uuid REFERENCES visit_assignments(id) ON DELETE SET NULL  -- migration 103: "Visit the ___ family"
visit_log_id             uuid REFERENCES visit_logs(id) ON DELETE SET NULL  -- migration 108: a follow-up from a visit; an ordinary to-do otherwise
talk_off_at              timestamptz  -- migration 084: when the owner was told the talk is off
created_at               timestamptz DEFAULT now()
updated_at               timestamptz DEFAULT now()
-- UNIQUE (action_item_id, user_id) WHERE action_item_id IS NOT NULL
-- UNIQUE (ask_assignment_id, user_id) WHERE ask_assignment_id IS NOT NULL AND completed_at IS NULL
-- UNIQUE (visit_assignment_id, user_id) WHERE visit_assignment_id IS NOT NULL AND completed_at IS NULL
```
**A talk's ask (Sacrament slice f, migration 083; ITER-036, migration 088).** *Finalizing the
speakers* on a Sunday (it replaced *Send asks*) creates one "Ask ___ to speak" to-do per speaker not
yet asked, on the list of that Sunday's **conducting** leader,
written with the service role (`lib/todos/askLinks.ts`). "Not yet asked" is **computed**: a speaker,
no open ask, and no recorded answer (`lib/sacrament/talkAsks.ts`). An open ask is **answered, never
ticked or deleted** — Accepted / Declined record the outcome on the talk through
`lib/assignments/requestOutcome.ts` and close every open copy with an `ask_accepted` /
`ask_declined` line. An answered ask is done, never deleted. A **speaker change** on the talk
withdraws the old person's open ask and clears the outcome, then clears `speakers_finalized_at`;
nothing else does, a decline included. **Withdrawing** (`withdrawAsks()`, ITER-036 D3/D4): an ask
its holder never touched is deleted; a touched one is closed (`speaker_changed`, or `unfinalized`
when the speakers are un-finalized) with a line; a **scheduled** one stays — unlinked from the talk
with a `speaker_changed` line on a speaker change, so the new speaker can be asked, and linked on an
un-finalize. Every window that changes a scheduled or accepted speaker, or their topic, warns first
naming them (`lib/sacrament/askImpact.ts`). The ask card reads the talk's references live
(`talk_references`, embedded), so References need not be decided before asking (D5).
**A prayer's ask (ITER-036 fb).** *Finalizing the prayers* creates one "Ask ___ to give the opening
prayer" (or closing) per prayer not yet asked — somebody down to pray, still at `assign`, no open ask
(`lib/prayers/prayerAsks.ts`) — on the conductor's list, linked on `todos.ask_prayer_id` with its own
one-open-per-owner index (085c). Accepted moves the prayer `assign → ask → confirm` through the
pipeline (`asked_by` = the ask's owner); Declined clears the person, with no reason and no history
row; both close every open copy, through `lib/prayers/prayerOutcome.ts` alone. A board move to
`confirm` or `done` closes the open ask as Accepted. **A change of person starts the prayer over at
`assign`** and withdraws the old person's ask by the talk rules above. Prayer asks follow the
conductor; an open ask on a cancelled prayer is marked `talk_off_at` and is the only to-do about it.
`listToldPrayerIds()` counts only stamped rows, so a prayer whose ask was answered is still told
when it is cancelled.
**A Sunday's cancelled work (slice f2c, migration 085).** `cancelled_at` + `cancelled_reason`
(`no_meeting | fast_sunday | slot_removed`) on `assignments`, `prayer_assignments`,
`hymn_selections` and `musical_numbers`. `updateSunday()` cancels — never reverts, never deletes —
the talks a change loses and, when the meeting is lost, the prayers and music; it clears the Sunday's
topics/references stamps when every talk goes. Every read skips cancelled rows
(`tests/lib/cancelledReaders.test.ts`); the prayer one-per-type index is partial on
`cancelled_at is null`. `todos.ask_prayer_id` and `todos.musical_number_id` link the "Let ___ know
it's cancelled" to-dos; the reconcile writes them and speaker history `cancelled` (null notice).
Told them is admitted on any to-do with `talk_off_at`, under `personal_tools.use`, and leaves the
cancelled record unchanged. `apply_fast_sunday` no longer touches assignments. Fast Sunday is chosen by `resolveFastSunday()`
over every CALENDAR Sunday of the month, a Sunday with no row counting as ordinary (2026-09-27). The "back on" rule
of f2b is retired: `talk_back_on` stays admitted by the CHECKs and is written by nothing.
**A talk that is off (slice f2b, migration 084).** A talk is off when its Sunday holds no meeting
or its slot no longer exists — `talkIsOff()` in `lib/sacrament/talkAsks.ts`, computed from the
Sunday and never stored. The same reconcile marks each open ask on it (`talk_off_at`, a `talk_off`
line) and leaves it with its owner; a speaker who had accepted gets their last asker a new
"Let ___ know there's no talk" to-do. The owner closes either with **Told them**
(`POST /api/todos/[id]/answer` with `outcome: "told"`, refused while the talk is on), which clears
the talk's answer. If the talk comes back on first, those items close as `talk_back_on` and the
answer is cleared, so Send asks offers every speaker again. Send asks never offers a talk that is
off. The calendar's confirmation warning names the speakers asked and who will tell them, and how
many open asks a re-shift moves to whom (`lib/sacrament/askWarnings.ts`).
**The asks follow the conductor (slice f2).** After every Sunday save, `PATCH /api/sundays/[id]`
reconciles that Sunday and every later Sunday its type change re-shifted
(`lib/sacrament/conductorHandover.ts`): an open ask held by anybody but the current conductor gets
a clean copy for the conductor (built from the talk, with **no** `scheduled_for` — slice f3a) and
is closed with `closed_reason = 'handed_over'` and a `handed_over`
line naming the new owner. Copy first, close second, so a half-finished run holds the work twice
and the next save finishes it. A Sunday with no conductor keeps its asks. My Appointments leaves
out a to-do with a `closed_reason`. The new copy gets a `taken_over` line naming the previous
owner (slice f2b). `tests/lib/conductorHandoverSites.test.ts` fails if a new
write of `conducting_user_id` skips the handover.
**Nobody inherits another leader's appointment (slice f3a, 2026-09-30).** The old copy keeps its
time as the record; the To Do read (`listTodos`/`getTodo`) fills `TodoAskSource.timeElsewhere` for
an open, unscheduled ask on a talk that is on, from another holder's copy that is open or closed as
`handed_over` (`lib/todos/timeElsewhere.ts`, over `listAskCopies()`), and the card reads "Peter
Nakamura had this set for … with Maria Lopez". That read is the service role returning a time, a
"with" name and a holder's name only — never another person's text.
Progress and "overdue" are **computed**, never stored (`lib/todos/progress.ts`,
`lib/todos/viewState.ts`).

### `todo_steps`  *(P5, migration 081)*
The first step is what makes a to-do a project; there is no mode column.
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid NOT NULL REFERENCES wards(id)
todo_id         uuid NOT NULL  -- (todo_id, ward_id) → todos(id, ward_id) ON DELETE CASCADE
label           text NOT NULL  -- 1–200
position        integer NOT NULL
done_at         timestamptz
created_at      timestamptz DEFAULT now()
```

### `todo_log_entries`  *(P5, migration 081)*
ONE timeline: written notes and automatic lines in one table, ordered by `created_at`.
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid NOT NULL REFERENCES wards(id)
todo_id         uuid NOT NULL  -- (todo_id, ward_id) → todos(id, ward_id) ON DELETE CASCADE
kind            text NOT NULL  -- 'note' | 'step_done' | 'step_undone' | 'completed' | 'reopened'
                               -- | 'scheduled' | 'unscheduled' | 'source_completed'
                               -- | 'ask_accepted' | 'ask_declined' | 'handed_over'
                               -- | 'assistant_released' | 'speaker_changed'  (migration 083)
                               -- | 'taken_over' | 'talk_off' | 'told_not_needed' | 'talk_back_on'
                               --   (migration 084) | 'unfinalized'  (migration 088)
body            text           -- the note; the step label SNAPSHOT for step kinds; the decline
                               -- reason's LABEL for ask_declined; the new owner's name for handed_over
created_at      timestamptz DEFAULT now()
```

### `notifications`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
recipient_user_id   uuid REFERENCES users(id)
trigger_key     text  -- e.g. 'plan_submitted' | 'assignment_declined' | 'visit_flagged'
title           text
body            text
read_at         timestamptz
created_at      timestamptz DEFAULT now()
```

### `notification_settings`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
trigger_key     text NOT NULL
default_roles   text[]  -- roles that receive this by default
is_globally_enabled boolean DEFAULT true
created_at      timestamptz DEFAULT now()
```

### `notification_user_prefs`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid NOT NULL REFERENCES wards(id)
user_id         uuid REFERENCES users(id)
trigger_key     text NOT NULL
is_enabled      boolean DEFAULT true  -- user-level override
-- When false, this user does not receive this notification regardless of role default
```

### `knowledge_documents`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
title           text NOT NULL
type_tag        text  -- 'standard_works' | 'general_conference' | 'other'
file_url        text  -- Supabase Storage
status          text DEFAULT 'active'  -- 'active' | 'inactive'
speaker         text  -- ai-d; conference talks only
speaker_role    text  -- ai-d; 'prophet'|'apostle'|'seventy'|'presiding_bishopric'|'auxiliary'|'other'
conference_date date  -- ai-d; FIRST DAY OF THE CONFERENCE MONTH (2026-04-01), never a timestamp
uploaded_by     uuid REFERENCES users(id)
uploaded_at     timestamptz DEFAULT now()
```

**The three `ai-d` columns are nullable, and nullable is load-bearing.** Every document ingested
before `ai-d` — the entire standard works included — has none of them and must keep retrieving
exactly as it did. `speaker_role` is **the calling held when the talk was given**, not the
speaker's current calling: a 2015 talk by a member of the Twelve who now presides is `apostle` and
stays `apostle`. That is the only reading the column can answer on its own.

A `general_conference` document with all three null is reachable by **no** filter, which per the
search function below means it is silently **always included**. `/knowledge` badges such a
document "Not filterable" rather than leaving that to be discovered months later.

### `document_chunks`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
document_id     uuid REFERENCES knowledge_documents(id)
ward_id         uuid REFERENCES wards(id)
content         text NOT NULL
embedding       vector(1536)  -- pgvector; dimension matches embedding model
chunk_index     integer
created_at      timestamptz DEFAULT now()
```

### `retrieval_filters`  *(ai-d)*
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
label           text NOT NULL
source_phrase   text NOT NULL  -- what the user typed; the only durable explanation of the columns
speaker_roles   text[]  -- NULL = this axis is not filtered. NEVER an empty array.
speakers        text[]  -- NULL = this axis is not filtered. NEVER an empty array.
since           date    -- absolute, unlike the panel's relative recency select
created_by      uuid REFERENCES users(id)
created_at      timestamptz DEFAULT now()
UNIQUE (ward_id, label)
-- CHECK: at least one of speaker_roles / speakers / since is non-null
-- CHECK: cardinality(...) > 0 on each array (migration 035 — array_length returns NULL on '{}')
```

**NULL means "this axis is not filtered"; an empty array means the opposite.** `= any ('{}')`
matches nothing, so an empty array would save a filter that silently returns zero documents while
reading everywhere as "no restriction". Three layers refuse it: the Zod schema, the merge
function, and the CHECK constraints. Migration 034's first attempt used `array_length`, which
returns NULL rather than 0 on an empty array and therefore passed — 035 fixed it with
`cardinality`.

There is **no UPDATE path** — a filter is created and deleted, never edited. Editing one silently
changes what every past retrieval meant, and `source_phrase` would then describe a filter that no
longer does what it says.

### `retrieval_suggestions`  *(ai-d)*
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
run_id          uuid NOT NULL  -- one per retrieveChunks call, shared by every document it returned
module          text NOT NULL
document_id     uuid REFERENCES knowledge_documents(id) ON DELETE CASCADE
created_at      timestamptz DEFAULT now()
```

Written on every retrieval, read by nothing yet. **ITER-012's display is separate work**; the
telemetry ships now because it cannot be backfilled — every week without the write is a week
permanently missing from the denominator of "appeared in 8 of your last 20 generations". `run_id`
is what makes that denominator countable at all.

**This table stores document ids and timestamps. It never stores the query, the prompt, or the
generated text.** Append-only: no update or delete policy.

### `ai_settings`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
tone_voice              text
doctrinal_emphasis      text
scripture_preferences   jsonb
conference_preferences  jsonb
topic_preferences       text
ward_context            text
thank_you_preferences   text
saved_by        uuid REFERENCES users(id)
created_at      timestamptz DEFAULT now()
-- Keep all versions; latest created_at is active
```

**`conference_preferences` shape** (the `scope` key added by `ai-d`):

```jsonc
{
  "maxYearsOld": 5,            // PROSE to the model: prefer recent talks among what it was given
  "maxTalks": 3,
  "preferKnowledgeBase": true,
  "scope": {                   // SQL FILTER: which talks are searchable at all. null = unset.
    "sinceYears": 2,           // RELATIVE, resolved to a date at retrieval time. null = no limit.
    "speakerRoles": [],        // [] means NO RESTRICTION, not "no roles"
    "savedFilterIds": []       // ids from retrieval_filters; a missing id is ignored, not fatal
  }
}
```

**`maxYearsOld` and `scope.sinceYears` are different things and the UI says so in words.**
`maxYearsOld` shapes **output** — prose asking the model to prefer recent talks among whatever it
received. `scope.sinceYears` shapes **input** — a SQL filter deciding what retrieval can find at
all. They live on two different screens (`/ai-settings` and `/knowledge`), and shipping them
without naming the difference is how a bishopric ends up with two recency controls it cannot tell
apart.

`scope` is **nullable with a default of null** in the Zod schema, which is load-bearing: every
`ai_settings` row written before `ai-d` has no `scope` key, and `lib/ai/queries.ts` parses stored
rows through that schema. A required field would fail the parse and silently discard every ward's
existing conference preferences.

`scope.sinceYears` is stored **relative** and resolved against today at retrieval time. Pinning
the date at save time would make "the last two years" drift a month further from the truth every
month, with nothing on screen changing. A saved filter's `since`, by contrast, is absolute — it is
a pinned statement.

### `audit_log`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
user_id         uuid REFERENCES users(id)
action          text NOT NULL  -- e.g. 'login' | 'assignment_approved' | 'setting_changed'
module          text           -- e.g. 'assignments' | 'admin' | 'visit_tracker'
detail          jsonb          -- structured context for the action
created_at      timestamptz DEFAULT now()
```

### `conversation_threads` *(framework only — no UI in v1)*
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
org_id          uuid REFERENCES organizations(id)  -- null for ward council thread
thread_type     text  -- 'org' | 'ward_council'
created_at      timestamptz DEFAULT now()
```

### `conversation_messages` *(framework only — no UI in v1)*
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid NOT NULL REFERENCES wards(id)
thread_id       uuid REFERENCES conversation_threads(id)
user_id         uuid REFERENCES users(id)
body            text
created_at      timestamptz DEFAULT now()
```

### `sacrament_rotation_pools`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
assignment_type text NOT NULL  -- 'bread_blessing' | 'water_blessing' | 'setup_takedown' | 'bread_provider'
member_ids      uuid[]  -- ordered array of member ids defining the rotation
created_by      uuid REFERENCES users(id)
updated_at      timestamptz DEFAULT now()
created_at      timestamptz DEFAULT now()
```

### `sacrament_assignment_managers`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
member_id       uuid REFERENCES members(id)
user_id         uuid REFERENCES users(id)  -- linked youth user account
assigned_by     uuid REFERENCES users(id)
assigned_at     timestamptz DEFAULT now()
is_active       boolean DEFAULT true
-- Only one active manager per ward at a time
```

### `sacrament_assignments`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
sunday_id       uuid REFERENCES sundays(id)
assignment_type text NOT NULL  -- 'bread_blessing' | 'water_blessing' | 'setup_takedown' | 'bread_provider'
member_ids      uuid[]  -- one or two members (setup_takedown is a pair)
is_override     boolean DEFAULT false  -- true if manually set outside rotation
override_reason text
created_by      uuid REFERENCES users(id)
updated_by      uuid REFERENCES users(id)
created_at      timestamptz DEFAULT now()
updated_at      timestamptz DEFAULT now()
```

### `sacrament_send_log`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
month           date  -- first day of the month these assignments cover
sent_by_user_id uuid REFERENCES users(id)
sent_at         timestamptz DEFAULT now()
-- Logged when assignment manager taps "Message sent"
```

### `public_pages`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
ward_id         uuid REFERENCES wards(id)
page_type       text NOT NULL  -- 'sacrament_assignments' | 'program'
slug            text UNIQUE NOT NULL  -- e.g. 'buffalo-ward-assignments'
is_active       boolean DEFAULT true
created_at      timestamptz DEFAULT now()
-- Persistent public URL: /public/[slug]
-- No auth required to view
```

---

## Row Level Security (RLS) Policies

Enable RLS on all tables. Key patterns:

**Ward scoping** — every table policy checks `ward_id = (SELECT ward_id FROM users WHERE id = auth.uid())`

**Role-based access** — check `role` from the `users` table for the authenticated user

**Private notes** — `visit_private_notes` and `activity_private_notes`: `user_id = auth.uid()` for all operations

**To Do** — `todos`, `todo_steps` and `todo_log_entries` (P5): owner-only on every verb, with no
bishopric arm; a to-do may be inserted only onto the caller's own list with `assigned_by` null

**Tithing** — `tithing_sessions` and `tithing_entries`: role must be `bishop` or `counselor`

**Org scoping** — visit_logs etc.: non-bishopric users can only read/write records where `org_id = (SELECT org_id FROM users WHERE id = auth.uid())`

**Youth activities are the exception, and deliberately** — `youth_activity_profiles` READS stay
ward-wide (migration 019's select policy is untouched) and only its three WRITE policies are
org-scoped (migration 054d). `activity_events` and the rest carry no `org_id` at all and stay
ward-scoped, inheriting their organization through the profile. Every write policy carries an
explicit `org_id IS NULL` branch: `org_id = current_org_id()` is NULL rather than true when both
sides are null, so without it a ward-wide row would be invisible to its own author

**Visit sharing** — since migration 099 an organization's visits are readable by its own leaders, the bishopric, and organizations the bishopric has shared them with (`visit_org_sharing`). `ward.settings->>'cross_org_visibility'` now governs youth follow-ups (`activity_logs`) only

**Sacrament assignments** — `sacrament_assignments` and `sacrament_rotation_pools`: bishopric can read/write; active assignment manager user can read and update assignments only; no other roles

**Public pages** — `/public/[slug]` reads two views and no base table. Note the two public pages do
NOT agree about names: the program page publishes them in full, while `public_sacrament_assignments`
still exposes `first_name` plus `left(last_name, 1)`. Phase 10 owns that page and that decision. `anon` holds a grant on `public_program` and `public_sacrament_assignments` and on nothing else — not even `public_pages`. Both views are `security_invoker = false`, so they run with the owner's rights and are **not** re-filtered by the caller's RLS: the projection *is* the boundary. See §Public Pages.

---

## Public Pages

The application's only unauthenticated surface, and the one place where a mistake is published
rather than merely wrong. Three layers, and each is independently sufficient to stop a leak:

| Layer | File | What it guarantees |
|---|---|---|
| The projection | `lib/program/publicProjection.ts` | `toPublicProgram()` builds a new object field by field. Forbidden fields are **absent from the `PublicProgram` type**, not nulled, so rendering one is a compile error |
| The column | `programs.public_data` (migration 039) | Stores that function's output and nothing else. Written only by `POST /api/programs/[id]/approve`, never from a request body; cleared to `null` whenever the program returns to `draft` |
| The view | `public_program` (migration 039) | Names its columns explicitly — never `SELECT *` — and exposes `public_data`, never `draft_data` |

### What the program page exposes, field by field

| Field | Public | Why |
|---|---|---|
| Ward name, meeting date, meeting order | ✅ | The point of the page |
| Hymn number and title | ✅ | Printed on every paper program |
| **Every person's name** | ✅ **In full, first and last** | A sacrament programme names the people taking part, and names all of them the same way |
| Announcements, ward business, special notes | ✅ | Written by the secretary to be read aloud to everyone |
| Phone numbers | ❌ | |
| Street addresses and emails | ❌ | |
| Leadership contacts | ❌ | Names *and phone numbers* of specific people |
| Missionary information | ❌ | Same, and often includes a personal phone |
| Member ids, user ids, any identifier | ❌ | |
| Anything not in this table | ❌ | Default deny |

**Names in full is a reversal, made 2026-08-24.** The page originally shortened a ward member to
"Sarah W." while naming an external speaker in full (ITER-004). Walking scenario 032 settled that
the split read as a bug sitting beside the visitor's full name rather than as a rule. The
shortening lived in `publicNameFor()` and is gone; nothing else in the table moved.

Because a full-name roster on an indexable page is a different exposure from one on a handout, the
public shell sends `robots: { index: false, follow: false }` (`app/public/layout.tsx`). Anyone with
the link or the QR code reads the page exactly as before; search engines are asked not to keep it.
That is not an access control — the view and the projection are.

`printedName` does not appear anywhere in `publicProjection.ts` and must never appear there. The
two halves now default to the same text, which makes reading either one look harmless — that is
exactly why the rule is kept by habit. `publicName` is the field a ward edits when it wants the web
to say something the handout does not, and reading `printedName` would silently discard that edit.
`speakers[].kind` is not carried through either: publishing the discriminator would announce which
names came from the roster and which were typed.

### The gate

A program is public when it is **`distributed`**, not when it is `approved`. FEATURES.md says the
page "always reflects the most current approved version", which reads the other way; the tension is
resolved deliberately, because distribution *is* the act of publishing. An approved program is a
document the bishopric has signed off and not yet handed to anybody.

**A slug identifies a ward's program page, not a program.** `public_program` joins `public_pages`
to `programs` on `ward_id` alone, so an active slug matches every distributed program that ward has
ever had. The page serves the one with the **latest `sunday_date`** — next Sunday's program becomes
the answer the moment it is distributed, and stays the answer through the meeting it was printed
for. `program-d` creates at most one program page row per ward for this reason; a second slug would
be a second URL onto the same program.

### Not existing

An unknown slug, a deactivated slug, an undistributed program and an unparseable projection all
produce the **same 404**. Distinguishing them would let somebody with a word list work out which
slugs exist. A database *error* is not one of them: `lib/program/publicQueries.ts` throws, so a
dropped grant surfaces as a 500 in a log rather than as a 404 that looks like an ordinary typo.

`revalidate = 300`, and `program-d`'s distribute route calls `revalidatePath()` so a change appears
immediately. There is no `generateStaticParams` — pre-rendering every ward's slug would bake ward
data into the deployment.

---

## API Routes (Next.js App Router)

### Auth
```
POST   /api/auth/invite          Generate invite link
POST   /api/auth/register        Complete registration from invite token
POST   /api/auth/login
POST   /api/auth/logout
```

### Roster
```
GET    /api/members              List members (filtered by org if non-bishopric)
POST   /api/members              Create member
PATCH  /api/members/[id]         Update member
GET    /api/members/[id]/speaker-history   Bishopric-only. A SEPARATE call, deliberately
GET    /api/households           List households
POST   /api/households           Create household
POST   /api/roster/import/preview  Paste preview: JSON { text } → checklist. Writes nothing
POST   /api/roster/import        Paste apply: JSON { text, pasteHash, selectedIds }
```
The roster import is a **paste of the LCR ward list report**, reviewed as a checklist (ITER-040). The apply route re-parses the paste and recomputes the checklist against the current roster; only the ticked ids come from the client. It calls `apply_roster_paste()` (migration 090, SECURITY INVOKER, refuses any ward but `current_ward_id()`), which creates, updates and marks `moved_out` in one transaction and **never deletes**. `apply_roster_import()` (migration 022, the CSV upload) was dropped.
**Callings on a paste (ITER-058 cr3).** The preview's `review.callingChanges` is `{ rows, reviewedByBishopric }`, built by `buildCallingReview()` as if the paste had landed. Rows carry labels and ids only, start unticked, and are sent only to somebody passing `canManageMemberLinks()`; anybody else gets `rows: []` and `reviewedByBishopric: true` when changes exist. The apply writes `apply_roster_paste()` first, then `applyCallingReview()` with the ticked calling ids, which recomputes from the roster just stored, and adds `callingsApplied`, `callingsRefused`, `callingsStale` and `callingsFailed` to `result`. A calling id from somebody failing that gate is a 403 before anything is written. If the calling step fails the roster stays saved and the same changes remain on Admin → Users.
`GET /api/members/[id]/speaker-history` is a route this spec did not list, added in talks-d. It is
separate from every other member read ON PURPOSE: reliability flags and speaking history must never
be a field on the shared member type, because a field on a shared type is one refactor away from a
response a non-bishopric caller receives. It asserts `talks.view` **and** that the caller is
bishopric, on top of `assignment_history` already being bishopric-only in migration 019 — the
policy is the boundary, and the two checks make the refusal an honest 403 rather than an empty
history that reads as "this member has never spoken".

### Sunday Calendar
```
GET    /api/sundays              List Sundays
POST   /api/sundays              Create Sunday record
PATCH  /api/sundays/[id]         Update Sunday; moves open talk asks to the conductor (slice f2)
PATCH  /api/sundays/[id]/topics-finalized       Finalize / un-finalize a Sunday's topics (topics.manage)
       -- answers { sunday, music: { message, error } }; finalizing tells the music coordinator (ITER-038 mc)
GET    /api/sundays/[id]/references             The References modal's data (talks.plan)
POST   /api/sundays/[id]/references             Add a reference to one of this Sunday's talks (talks.plan)
DELETE /api/sundays/[id]/references/[referenceId]  Remove one (talks.plan)
POST   /api/sundays/[id]/references/search      Semantic search of the ward's library; writes nothing (talks.plan)
PATCH  /api/sundays/[id]/references-decision    { decision: 'finalized' | 'skipped' | null } (talks.plan)
GET    /api/sundays/[id]/asks                   Where the Sunday's asks stand — the Talks pill's check (talks.request)
GET    /api/sundays/[id]/speakers-finalized     The finalize confirm: whose To Do, how many to ask, and who is
                                                scheduled or accepted (the un-finalize warning) (talks.request)
PATCH  /api/sundays/[id]/speakers-finalized     { finalized }. true stamps and asks every speaker not yet asked, on
                                                the conductor's To Do; 400 with a sentence with no speaker or nobody
                                                conducting. false clears the stamp and withdraws the asks (talks.request).
                                                Replaced POST /api/sundays/[id]/asks ("Send asks"), removed by ITER-036
GET    /api/sundays/[id]/prayers-finalized      The same confirm for the two prayers (talks.request; ITER-036 fb)
PATCH  /api/sundays/[id]/prayers-finalized      { finalized }. true stamps and asks every prayer not yet asked, on the
                                                conductor's To Do; false withdraws them (talks.request)
```
The References routes check that the talk is on THE SUNDAY IN THE URL, not merely in the ward —
the composite key proves only the second. Finalizing with no references is a 409 naming the
alternative (skip), and skipping while references exist is a 409 naming the alternative (remove
them first). The search passes no `filters`, so the ward's saved conference scope applies.

### Assignments
```
GET    /api/assignments          List assignments (by sunday_id or month)
POST   /api/assignments          Create assignment
PATCH  /api/assignments/[id]     Update assignment (stage, outcome, message, etc.)
POST   /api/assignments/[id]/approve     Submit approval
POST   /api/assignments/[id]/ai-message  Draft a confirmation/thank-you. Writes NOTHING
GET    /api/assignment-comments  List comments (by assignmentId or sundayId)
POST   /api/assignment-comments  Post a comment at either level
```
`assignment_comments` is ONE table serving both an assignment-level thread and a month-level one,
so one route serves both rather than splitting month comments awkwardly under
`/api/sundays/[id]`. `PATCH /api/assignments/[id]` takes a discriminated union —
`{ action: 'update' }`, `{ action: 'transition' }`, `{ action: 'waive_contact' }`,
`{ action: 'record_outcome' }` or `{ action: 'remove' }` — never a field update and a stage move in
one request.

**`remove` is Delete on a talk (Topics rebuild t3, migration 087).** It needs `talks.plan` AND
`calendar.manage`, and calls `remove_talk()`, a `security invoker` SQL function that in one
transaction CANCELS the talk (`cancelled_reason = 'slot_removed'`, kept as a record), moves every
later talk up one slot, lowers the Sunday's `speaking_slots` by one and clears its topics and
references finalized stamps. The save-time reconcile then tells people, as for any cancelled talk.
Refused: another ward's talk (404), an already-removed talk (409), and the Sunday's only talk (409,
naming Clear as the alternative). A talk outside the Sunday's slots is cancelled without shifting
anything.

### Prayers
```
GET    /api/prayers              List prayer assignments by Sunday or by date range
POST   /api/prayers              Assign a prayer BY SLOT — a second write replaces the member. A change
                                 of person starts the prayer over and un-finalizes the prayers (ITER-036 fb)
PATCH  /api/prayers/[id]         Change who is praying, or move one stage. A move to confirm/done closes
                                 the prayer's open ask as Accepted (ITER-036 fb)
```

Prayers run their own four-stage pipeline — `assign → ask → confirm → done` — with no approval
gate. They ride on `talks.view` and `talks.plan`; there is deliberately **no `prayers.*`
permission**, because a prayer is part of planning the meeting.

**Prayers survive `speaking_slots = 0`.** A fast Sunday still has an invocation and a benediction,
so nothing on this path is gated on the slot count — that guard belongs to speakers only.
Migration 028's unique index on `(ward_id, sunday_id, prayer_type)` is what makes "one invocation
and one benediction per Sunday" true rather than merely intended.

### Topics
**The topic library's routes were removed on 2026-09-29** (`GET/POST /api/topics`,
`PATCH /api/topics/[id]`, `GET/PATCH /api/topic-candidates`, `POST /api/topics/ai-suggest`). A
talk's topic is the words typed for it (`assignments.topic_title`, migration 086), written through
`POST /api/assignments` and `PATCH /api/assignments/[id]`. The ward's topic history is read by the
`/talks/topics` page directly (`listTopicHistory()`), and has no route of its own.

```
POST   /api/assignments/topic-suggestions   Talk topic ideas for the topic window. Writes NOTHING but its audit row
```

`talks.plan`. Body `{ sundayId, context?, alreadyOffered? }`. The ward's recent (`RECENT_MONTHS`)
and upcoming topics go in the prompt, and whatever still resembles one is filtered out with the
topic window's own similarity rule. Returns `{ suggestions: [{ title, why }], filteredCount }`.
Suggestions are drafts: one reaches a talk only when the planner saves it (rule 3).

### Goals
```
GET    /api/goals                List goals with a COMPUTED status, filtered by target type
POST   /api/goals                Create a goal — the target is verified before insert
PATCH  /api/goals/[id]           Edit a goal, or mark it fulfilled. Never both in one request
```

`GET /api/goals` never returns the `goals.status` column. Status is computed on read by
`lib/goals/goalStatus.ts` and the column is a materialized cache that
`supabase/migrations/029_goal_status_refresh.sql` maintains for a future report to index —
`lib/goals/queries.ts` does not even select it. A stored status goes stale silently, which is the
whole reason for the rule.

`PATCH` takes a discriminated union — `{ action: 'update' }` or `{ action: 'fulfill' }` — following
the same shape as `PATCH /api/assignments/[id]`. An edit and a fulfilment are different events with
different audit rows, and making them mutually exclusive by shape means the schema refuses a
request that tries both. `last_fulfilled_at` is writable by the fulfil path and by nothing else.

`goals.target_id` is polymorphic and carries no foreign key, so both write paths resolve the target
against its table before writing. `target_type: 'group'` is readable but **not creatable** — there
is no `groups` table to verify against, and an unverifiable target is exactly the permanent mystery
that check exists to prevent.

`POST /api/goals` stamps `org_id` from the SESSION and never from the request: a bishopric author
writes a ward-level goal (`org_id` null), anybody else writes one owned by their own organization.
A caller that could name its own owner could put a goal on another organization's board, or make
one invisible to the org that has to act on it. `PATCH` cannot move ownership at all.

### Hymns
```
GET    /api/hymns                Search hymn database
GET    /api/hymns/suggest        AI hymn suggestions for a Sunday's topics
POST   /api/hymns/select         Save hymn selection for a Sunday (reopens submitted music)
PATCH  /api/sundays/[id]/music   Chorister and organist (music.manage; reopens submitted music)
POST   /api/sundays/[id]/music/submit   Submit the music for review (music.manage)
POST   /api/sundays/[id]/music/review   { decision: "approve" } | { decision: "return", note }
                                        (topics.manage; never on your own submission)
PUT    /api/session/music-email   { enabled } — the caller's own music email opt-in (music.view)
```

### Programs
```
GET    /api/programs/by-sunday/[sunday_id]  Get the stored program draft for a Sunday
POST   /api/programs             Build a draft, save an edited one, or move its status
POST   /api/programs/[id]/refresh   Diff against current data; apply only on a second call
POST   /api/programs/[id]/ai-edit   AI conversational edit
POST   /api/programs/[id]/generate-pdf  Generate PDF
POST   /api/programs/[id]/approve
POST   /api/programs/[id]/distribute
```

The read route is nested under `by-sunday/` rather than sitting at `/api/programs/[sunday_id]`.
Next.js refuses to build with two differently-named dynamic segments as siblings — `[sunday_id]`
beside `[id]` is `You cannot use different slug names for the same dynamic path`. A static segment
also says out loud which kind of id the handler takes, which reusing `[id]` for both meanings
would not.

`POST /api/programs` carries a discriminated `action`, following `updateAssignmentSchema`:

| `action` | Body | Does |
|---|---|---|
| `build` | `sundayId`, optional `draft` | Assembles from current data, or stores the draft as given |
| `save` | `programId`, `draft` | Stores an edited draft; never moves the status |
| `status` | `programId`, `to: draft \| pending_approval` | Submits for approval, withdraws, or reopens an approved program |

Saving and moving the status are mutually exclusive **by shape**, so a save cannot submit a
program for approval as a side effect.

### Agendas
```
GET    /api/agendas              List agendas
POST   /api/agendas              Create agenda
PATCH  /api/agendas/[id]         Update agenda
POST   /api/agendas/[id]/publish Generate PDF and trigger email distribution
POST   /api/agendas/[id]/action-items  Add an action item (optional `assignedUserId` creates the assignee's to-do)
PATCH  /api/action-items/[id]    Edit / complete / reopen / reassign (keeps the linked to-do in step)
DELETE /api/action-items/[id]    Remove (an untouched linked to-do goes with it; a touched one is kept)
```

### To Do  *(P5 — `personal_tools.use`, non-overridable)*
```
GET    /api/todos?status=open|done   The caller's own to-dos, each with its steps
POST   /api/todos                    Add one to the caller's own list
GET    /api/todos/[id]               One to-do with its timeline
PATCH  /api/todos/[id]               Edit, complete / reopen, schedule / unschedule
DELETE /api/todos/[id]               Remove (steps and timeline cascade); 409 while linked to an open agenda item
                                     or while it is an OPEN talk ask (PATCH refuses `complete: true` on one too)
POST   /api/todos/[id]/answer        { outcome: 'accepted' | 'declined', declineReason?, note? } on an open talk ask
                                     (talks.request): records it on the talk, closes every open copy
POST   /api/todos/[id]/steps         Add a step
PATCH  /api/todo-steps/[id]          Rename, check off or uncheck (writes a timeline line)
DELETE /api/todo-steps/[id]          Remove a step
POST   /api/todos/[id]/notes         Write a note on the timeline
```
Audit rows carry ids and field names only — never a title, step label or note (the audit log is
readable by `audit.view`; a to-do is not).

### My Appointments  *(P5 slice c — `personal_tools.use`)*
No routes of its own. `/appointments` is a Server Component reading three sources for the caller
(`lib/appointments/queries.ts`) — `visit_appointments` where `made_by` is the caller and the status
is not cancelled (`role: "booker"`, its companions in the detail), visits the caller ACCEPTED an
invite to (`role: "companion"`, same `visit` kind, no Cancel; ITER-055 bv6), the caller's scheduled
`todos`, and `activity_attendees` rows for the caller on
events that are not cancelled — and merging them in ONE pure function,
`buildMyAppointments()` (`lib/appointments/myAppointments.ts`). Its inline actions call the owning
modules' existing routes: `PATCH /api/visit-appointments/[id] { action: "cancel" }` and
`PATCH /api/todos/[id] { scheduledFor: null }`. P6's meeting invites join as a fourth source of the
same function, and the conflict check must call it rather than assembling a second list.

### Zoom  *(ITER-051 — `zoom.view`; managing links: `zoom.manage_remote_links`, non-overridable, plus a bishopric calling)*
```
GET    /api/zoom/remote-control             303 to the caller's own live link (read through the caller's
                                            client, so RLS decides), else 303 to /zoom?remote=none.
                                            Cache-Control: no-store, Referrer-Policy: no-referrer. No audit row.
PUT    /api/zoom/remote-links/[position]    { url } — set or replace. 409 when nobody, or more than one
                                            person, holds the calling. Audited zoom_remote_link_set /
                                            zoom_remote_link_replaced with { position, holderUserId,
                                            previousHolderUserId }
DELETE /api/zoom/remote-links/[position]    Turn off. 404 when nothing is live. Audited
                                            zoom_remote_link_turned_off with { position, reason,
                                            previousHolderUserId }
```
Both write routes answer `{ row }` — the tab's status row, never the link. **The URL never appears
in an audit row or a response.** `zoom.view` is held by the bishopric, the ward clerk
(`ward_secretary`) and the executive secretary.

### Zoom invitee hand-out email  *(ITER-053 follow-up — `zoom.manage_invitees` + a bishopric calling)*
```
POST   /api/zoom/invitees/[id]/email        Email the invitee their own join link: HTML with a "Watch
                                            sacrament meeting" button plus a plain-text copy, via
                                            Resend. 404 no such invitee / no link yet; 409 no email
                                            on file, or email not set up; 502 Resend refused.
                                            Audited zoom_invitee_link_emailed { inviteeId }.
```
The browser sends only the id; the link is read with the service role and never appears in the
response, an audit row or a log line. Pressing again sends again.

### The ward's general Zoom link  *(ITER-071 — `zoom.manage_invitees` + a bishopric calling)*
```
GET    /api/zoom/general-link                { id, url } of the current version, Cache-Control: no-store;
                                             404 "No general link is saved yet." Not audited.
PUT    /api/zoom/general-link                { url } — saves or changes it. 400 unless https on zoom.us.
                                             When it changed: audited zoom_general_link_saved
                                             { generalLinkId, replacedPrevious } and the other two
                                             bishopric members notified. 200 { status }.
DELETE /api/zoom/general-link                Turns it off; 404 when none. Audited
                                             zoom_general_link_turned_off, the other two notified.
GET    /api/zoom/general-link/shares?offset= { shares, hasMore }, ten at a time, newest first. No URL.
POST   /api/zoom/general-link/shares         { recipient, method, generalLinkId } — the first button
                                             pressed. 201 { shareId }. A replaced version is accepted;
                                             an unknown one is 400. Audited zoom_general_link_shared.
PATCH  /api/zoom/general-link/shares/[id]    { addMethod } (idempotent) OR { recipient } (audited
                                             zoom_general_link_share_corrected { shareId, changedFields },
                                             names only). 404 unknown. There is no DELETE.
POST   /api/zoom/general-link/email          { generalLinkId, to, recipient, shareId? } — emails that
                                             version's link; records `email` only after a send. 409 not
                                             set up; 502 Resend refused; a record failure after a send is
                                             200 { shareId: null, warning }. The address is never stored.
```
The URL never enters an audit row, a log line or browser storage.

### The calling sandbox  *(ITER-060 — `calling_sandbox.use`, non-overridable, + a bishopric calling)*
```
GET    /api/calling-sandbox/workspace        { document, version } — the caller's own; { document: null,
                                             version: 0 } when none. Cache-Control: no-store.
PUT    /api/calling-sandbox/workspace        { baseVersion, document } — 200 { version }; 409 with a
                                             sentence on a stale version. Every save is audited:
                                             calling_sandbox_created, then calling_sandbox_saved,
                                             detail { version } only.
POST   /api/calling-sandbox/sent             { recipientUserId, scenario, customCallings } — 201 { id }.
                                             The recipient must be ANOTHER serving bishopric member
                                             (400 "Choose one of the other bishopric members."). The
                                             server strips receivedFrom and unreferenced custom callings,
                                             notifies the recipient (calling_sandbox_scenario_received,
                                             naming only the sender) and audits
                                             calling_sandbox_scenario_sent { receivedId,
                                             recipientUserId, eventCount }.
PATCH  /api/calling-sandbox/received/[id]    { action: "added" | "dismissed" } — the recipient only.
                                             200; 400 "This scenario was already added or dismissed."
                                             when already decided OR not theirs (zero rows, so nothing
                                             says whose it was). Audits calling_sandbox_scenario_added
                                             or _dismissed { receivedId }.
```

### Zoom sign-ups  *(ITER-052 — settings: `zoom.manage_invitees` + a bishopric calling; questions: `zoom.manage_registration_questions`, non-overridable, held by the bishopric, the clerk and the executive secretary)*
```
POST   /api/public/zoom-registrations        NO SESSION. { slug, displayName, phone, email?, saysMember,
                                             answers, ref?, website } — validates, applies the honeypot
                                             and the caps, writes with the service role. 201 { statusUrl };
                                             404 "This sign-up page isn't available." for every way of not
                                             existing; 429 over 40 sign-ups in 24 hours. Audited
                                             zoom_registration_submitted with user_id NULL, ids/booleans only.
                                             z3c: then emails the registrant and the bishopric
                                             (lib/email/zoomRegistrationEmails.ts); a failed email is
                                             logged by registration id and never changes the 201.
POST   /api/zoom/registration-settings       Set up (idempotent; starts closed; adds the missionary question)
PUT    /api/zoom/registration-settings       { isOpen?, autoApprove?, emailBishopricOnNew? } — audited with
                                             changedFields only
POST   /api/zoom/registration-questions      Add (at most 8 active). Audited with the id, never the wording
PATCH  /api/zoom/registration-questions/[id] { prompt?, audience?, isRequired?, isActive?, move? } — kind is fixed
PATCH  /api/zoom/registrations/[id]          z3b, the bishopric. { action: "approve" | "talk_first" | "finish" }
                                             or { action: "decline", note? }. 200 { registration };
                                             404 unknown; 409 "This sign-up was already decided." Audited
                                             zoom_registration_responded { registrationId, response },
                                             zoom_registration_approved { registrationId, inviteeId, linkGiven,
                                             waitingTodoIds }, zoom_registration_declined { registrationId,
                                             declinedWithMessage, closedTodoIds } — never the note.
                                             z3c: 200 also carries { email: string | null } — a sentence
                                             when the registrant could not be emailed
POST   /api/zoom/registrations/[id]/match    z3b, the bishopric. { memberId } — an active member. Sets the
                                             member on the sign-up and its invitee; closes every "Match ___ to
                                             the roster" to-do. Audited zoom_registration_matched
                                             { registrationId, memberId, previousMemberId, closedTodoIds }
```
Intake order (`decideIntake()`): over the ward cap, refused; approvals on, held; a phone seen
before, held; ten automatic approvals already in 24 hours, held; otherwise approved at once. An
empty pool on approval puts "Give ___ a Zoom link" on every serving bishopric member's To Do.
A sign-up that says "I'm a member" puts "Match ___ to the roster" on every serving bishopric member's
To Do (no checkbox, not removable while open); the first match closes every copy, and so does a
decline.

The public pages are `/public/[slug]` (the form, a third branch beside the programme) and
`/public/[slug]/status/[token]` (dynamic, `no-referrer`). Both read only through the two anon
functions; nothing under `app/public/` touches the service role.

### Page views  *(any signed-in user)*
```
PUT    /api/session/page-view    Remember how the caller left a page: { page, view }
```
The user's standing rule: every page reopens as it was left. Stored in
`users.settings.page_views[page]` (migration 077's self-writable column — so NOTHING may read
authorization out of it), merged at both levels. `lib/validation/pageView.ts` lists the pages and
each one's shape; My Appointments (`appointments`) is the first. The page reads its view on the
server as it renders. One audit row per save; the page waits for a pause so a run of clicks is one.

### Visit Tracker
```
GET    /api/visits               List visit logs (scoped by org)
POST   /api/visits               Create visit log
PATCH  /api/visits/[id]          Update shared notes, flag
POST   /api/visits/[id]/private-note  Add/update private note
POST   /api/visits/[id]/follow-ups    A follow-up to-do for a bishopric member (ITER-055 bv7; visits.assign + bishopric)
POST   /api/visits/[id]/discussion    { discuss } — ask for / withdraw "Discuss in bishopric meeting" (bv7; same check)
GET    /api/visits/progress      Dashboard summary by org

PUT    /api/households/[id]/visit-cadence    Set this org's cadence for one household
DELETE /api/households/[id]/visit-cadence    Clear it, back to the org's goal

GET    /api/visits/stewardship               This org's stewardship, plus its live drift
PUT    /api/visits/stewardship               Replace the whole set (empty list is REFUSED)
DELETE /api/visits/stewardship               Stop narrowing — back to the whole ward
PUT    /api/households/[id]/stewardship      Add one household (409 if not already narrowed)
DELETE /api/households/[id]/stewardship      Remove one household
```

The four stewardship and cadence routes assert **`visits.manage_goals`, not `roster.manage`** — an
org president owns these decisions and does not own the roster. `GET /api/visits/stewardship` needs
only `visits.view`, so an org secretary can read what their organization is measured against.

There is **no** route behind the All organizations view: `/visits` reads it server-side (for the
bishopric only) and passes rows to a client component that only sorts, so there is no second read
path to keep in step. Since ITER-055 bv2 it and the feed are **tabs of `/visits`**;
`/visits/all-organizations` and `/visits/feed` redirect to `/visits?tab=all_organizations` and
`?tab=feed`. The tab, the household sort and **Group by street** (`byStreet`, ITER-055 bv8) are
saved through `PUT /api/session/page-view` as page `visits` (`lib/visits/visitsView.ts`); a view
saved before bv8 opens ungrouped. Street grouping is client-side over the progress rows, which carry
`households.address`; `lib/visits/streetKey.ts` (`streetKeyFor`, `groupByStreet`) is the one parse
of an address into a street, and adds no column or route.

### Youth Activities
```
GET    /api/youth/profiles       List activity profiles
POST   /api/youth/profiles       Create profile
PATCH  /api/youth/profiles/[id]  Update profile
POST   /api/youth/calendars      Import calendar (ICS or Google URL)
GET    /api/youth/events         List events (?occasionId narrows to one shared game)
POST   /api/youth/events         Create event (occasionWithEventId adds a youth to an existing game)
PATCH  /api/youth/events/[id]    Update event (type, status)
POST   /api/youth/events/[id]/attend    Add self as attendee
POST   /api/youth/events/[id]/assign    Assign attendee (bishopric only)
POST   /api/youth/events/[id]/occasion  Record this event as the same game as another
DELETE /api/youth/events/[id]/occasion  Take this event out of its game
POST   /api/youth/logs           Log post-activity report
```

### Tithing

**These routes do not exist yet and are Phase 9 work — see §Tithing Auto-Clear.** They were
cancelled on 2026-08-24, when the calculator shipped as a browser-only worksheet, and
reinstated on 2026-08-25 when that decision was reversed. `GET /api/tithing/session` returns
the **ward's** active worksheet — one per ward, shared by the bishopric, not one per user and
not one per date.
```
GET    /api/tithing/session      Get or create the ward's active worksheet
POST   /api/tithing/entries      Create entry
PATCH  /api/tithing/entries/[id] Update entry
DELETE /api/tithing/entries/[id] Delete entry
DELETE /api/tithing/session      Clear all entries — shared, discards others' too
```

### Knowledge Base
```
POST   /api/knowledge/upload     Upload and chunk document          [BUILT — ai-b]
GET    /api/knowledge/documents  List documents                     [BUILT — ai-b]
PATCH  /api/knowledge/documents/[id]  Update status                 [BUILT — ai-b]
DELETE /api/knowledge/documents/[id]  Delete document + chunks      [BUILT — ai-b]
POST   /api/knowledge/search     Bishopric-facing retrieval test    [BUILT — ai-b]
GET    /api/knowledge/filters    List the ward's saved filters      [BUILT — ai-d]
POST   /api/knowledge/filters    Save an accepted proposal          [BUILT — ai-d]
DELETE /api/knowledge/filters/[id]  Delete a saved filter           [BUILT — ai-d]
POST   /api/knowledge/filters/resolve  Phrase to proposed filter    [BUILT — ai-d]
```

**`/api/knowledge/filters/resolve` writes nothing.** It returns a proposal and the sentence
`describeFilter()` renders for it; only a POST to `/api/knowledge/filters` turns that into a row.
Propose, show, accept — CLAUDE.md rule 3 applied to a filter instead of a topic, the same shape
`topic_candidates` uses. It is the one Claude call in `ai-d`, at `effort: "low"`, and it does
**not** use `buildSystemPrompt`: it is a parser matching a phrase against a fixed vocabulary, not
a judgment about the ward.

`POST /api/knowledge/search` gained a `useScope` flag defaulting to **true**. Scoped is the honest
preview — it shows what topic suggestions actually retrieve; unticking it searches everything,
which is what you want while deciding what the scope should be.

**`/api/knowledge/search` is NOT internal-use, and this line has been corrected.** It previously
read "semantic search (internal use by AI routes)"; nothing uses it that way and nothing should.
Server code reaches server code with a function call — `ai-c`'s routes import `retrieveChunks()`
from `lib/ai/retrieve.ts` directly. An internal HTTP hop to your own app costs a round trip, a
second auth pass and a cold start, and can fail in ways a function call cannot.

The route exists for a better reason: it is the only way to **see what the corpus actually
returns**. When a topic suggestion cites something odd, the question is whether retrieval or the
prompt is at fault, and one query at `/knowledge` answers it. It returns the raw similarity score
because that surface exists to be inspected.

### AI Settings

All five BUILT (`ai-a-client-and-settings`). `ai_settings` is append-only: nothing here updates
or deletes a row, and restore appends a copy rather than removing the versions after it.

```
GET    /api/ai-settings          Get active settings          BUILT  ai_settings.view
POST   /api/ai-settings          Append a new settings version BUILT  ai_settings.manage
GET    /api/ai-settings/history  List all versions            BUILT  ai_settings.view
POST   /api/ai-settings/restore/[id]  Copy a version forward  BUILT  ai_settings.manage
POST   /api/ai-settings/preview  Run a test prompt against DRAFT settings in the body
                                                              BUILT  ai_settings.manage
```

`preview` takes `ai_settings.manage`, not `.view`: it spends money and sends ward text to a
third-party vendor, which is the authority to change the settings rather than to read them. It
reads and writes NOTHING in `ai_settings`.

### Notifications
```
GET    /api/notifications        Get current user's notifications
PATCH  /api/notifications/[id]/read
GET    /api/notification-settings    Admin: list all triggers and config
PATCH  /api/notification-settings/[trigger]  Admin: toggle or update recipients
PATCH  /api/notification-prefs/[trigger]     User: toggle personal opt-out
```

### Sacrament Administration
```
GET    /api/sacrament/pools             Get rotation pools (all types)
PATCH  /api/sacrament/pools/[type]      Update rotation pool members and order
GET    /api/sacrament/assignments       Get assignments (by month)
PATCH  /api/sacrament/assignments/[id]  Update assignment (swap, override)
POST   /api/sacrament/generate          Auto-generate month assignments from pools
GET    /api/sacrament/manager           Get current active assignment manager
PATCH  /api/sacrament/manager           Set active assignment manager (bishopric)
POST   /api/sacrament/send-log          Log that assignments message was sent
GET    /api/sacrament/send-log          Get send history
```

### Public Pages (no auth required)
```
GET    /public/[slug]                   Render public page (assignments or program)
```

There is **no** `/api/public/[slug]`. It was specified and deliberately not built: a JSON endpoint
beside the page is a second unauthenticated surface with a second column list to keep correct, and
nothing needs it — `/public/[slug]` is a Server Component that reads the view directly and ships no
client JavaScript to fetch anything with. Adding one later means duplicating the projection, and
the whole design of §Public Pages is that the projection exists exactly once.

`page_type` is not read by the page. `public_pages` is not granted to `anon`, and it does not need
to be: each view filters on its own `page_type`, so **which view answers is the page type**.

### Admin
```
GET    /api/admin/users          List all users
PATCH  /api/admin/users/[id]     Update role, org, active status
POST   /api/admin/users/youth    Create youth account (username + PIN, no email)
PATCH  /api/admin/users/[id]/reset-pin  Reset youth PIN
GET    /api/admin/audit-log      Query audit log
GET    /api/admin/role-access    Get role access matrix
PATCH  /api/admin/role-access    Update role access (with bishopric notification)
GET    /api/admin/ward-settings  Get ward settings
PATCH  /api/admin/ward-settings  Update ward settings (with bishopric notification)
```

---

## Component Structure

```
/app
  /layout.tsx                  Root layout with theme provider, auth guard
  /dashboard/page.tsx          Role-based dashboard router
  /calendar/page.tsx           Sunday calendar
  /assignments/                BUILT in talks-b. The primary talk-pipeline surface
    /page.tsx                  Monthly assignment planner (Server Component)
    /MonthPlannerBoard.tsx     "use client" — modal state + the month's TanStack Query cache
    /AssignmentModal.tsx       Plan or edit one assignment; where most of the work happens
    /SpeakerField.tsx          The ward-member / outside-speaker switch (ITER-004)
    /ApprovalPanel.tsx         n-of-n approvals, approve, request changes
    /ContactStagePanel.tsx     REQUEST → CONFIRM → NOTIFY → APPRECIATE, or the waiver
    /CommentThread.tsx         "use client" — realtime, both comment levels
    /[sunday_id]/page.tsx      The Topics screen — "What still needs to happen" for one Sunday
                               (Topics rebuild t3): components/sacrament/TalkRow per slot, with
                               SpeakerWindow, TopicWindow and TalkDetailsWindow; the Speakers this
                               week stepper; Finalize at the bottom
  /talks/
    /pipeline/page.tsx         NOT BUILT. A kanban by stage was dropped in talks-b: the pipeline
                               is nine stages, not nine screens, and /assignments is the surface
                               a bishopric actually works in. The sidebar's Talks link points at
                               /assignments
    /topics/page.tsx           Topic history (Server Component) — replaced the topic library
                               2026-09-29. Every topic a talk has carried, when, and by whom
    /topics/TopicHistoryList.tsx "use client" — search, sort (remembered on the account)
    /history/page.tsx          Speaker history
  /prayers/
    /page.tsx                  BUILT in talks-c. Prayer tracker (Server Component)
    /PrayerBoard.tsx           "use client" — invocation and benediction per Sunday, four stages
  /program/                    As BUILT in program-b. The list is new — the original tree had
    /page.tsx                  only the detail page, and a builder with no way in needs one
    /[sunday_id]/page.tsx      Server Component — guards, loads, hands the draft down
    /[sunday_id]/ProgramBuilder.tsx    "use client" — the form state and its TanStack Query cache
    /[sunday_id]/MeetingOrderForm.tsx  "use client" — every draft field, edited
    /[sunday_id]/MissingPanel.tsx      What is still needed, as sentences. Never an error state
    /[sunday_id]/RefreshButton.tsx     "use client" — /refresh with apply:false, then confirm
    /[sunday_id]/AiEditPanel.tsx       "use client" — the conversation, its diff and its errors
    /[sunday_id]/BuildProgramButton.tsx  "use client" — the one action a Sunday with no row offers
  /music/page.tsx              Music coordinator view
  /visits/
    /page.tsx                  Visit tracker dashboard
    /[household_id]/page.tsx   Household visit history
    /feed/page.tsx             Return & report feed
    /all-organizations/page.tsx  One row per household, every org's standing beside it. Gated on
                               visits.view AND bishopric (ITER-055) — the link on /visits is
                               ABSENT rather than present-and-refusing (ITER-007).
  /youth/
    /page.tsx                  Youth overview — ONE CARD PER YOUNG PERSON, searchable, with one
                               pill per activity carrying that activity's SUPPORT PERCENTAGE:
                               confirmed attendance over past HOME games that were not cancelled,
                               PLUS the next such game counted on whether anybody is signed up for
                               it — the history of support plus the plan for the next event, never
                               the whole remaining season. Two sorts — `priority` (the young
                               person's LOWEST activity percentage) and `name` — each with a
                               direction toggle. A young person with no home games played has a
                               NULL percentage: it renders as an em dash, never 0%, and sorts LAST
                               in BOTH directions. Each card expands in place to that person's
                               events across every activity. Carries the "Waiting on your
                               follow-up" panel. `?youth=<profileId>` still names a PROFILE and
                               opens the card of the young person who owns it; an id naming no
                               profile resolves to no expansion.
    /profiles/page.tsx         Activities and schedule — activity profiles, the home-venue panel
                               (bishopric), the whole ward's schedule, and the add-event form
    /calendar/page.tsx         Activity calendar — ward-wide, filtered and sorted client-side,
                               with attendance controls and a link per card to /youth
    /feed/page.tsx             Follow-up feed (reuses components/visits/ReportFeed)
    /import/page.tsx           ICS schedule import
    /events/[id]/page.tsx      Event detail — every young person tied to this OCCASION, each with
                               their own coverage badge and their own AttendeeControls, under one
                               occasion-level badge that is worst-of across the rows
                               (`worstCoverage()`, reduced with `coverageRank()`). Two build
                               controls, both gated on `youth_activities.manage`: "This is the
                               same game as…" (a picker over the event's own day, bounded in the
                               WARD's zone so every reader is offered the same candidates) and
                               "Another young person was at this". An event with no occasion opens
                               here and shows one row, which is where a leader goes to join it to
                               something. `/youth/calendar` and `/youth` link in from every card
                               title and from a "+N others at this game" marker, counted from the
                               UNFILTERED list.
  /tithing/page.tsx            Tithing calculator — lives under app/(tithing)/, NOT app/(app)/.
                               Its header and tab bar are sticky at the top of the viewport, which
                               cannot be true beneath the app sidebar and TopNav. Its components
                               sit beside the page rather than under /components/tithing/, because
                               nothing outside this one screen renders them.
  /agendas/
    /page.tsx                  Agenda list
    /[id]/page.tsx             Agenda builder
  /knowledge/page.tsx          Knowledge base management
  /ai-settings/page.tsx        AI behavior configuration
  /sacrament/
    /page.tsx                  Sacrament assignments (manager view)
    /admin/page.tsx            Rotation pool configuration (bishopric)
  /public/
    layout.tsx                 No-auth shell: no sidebar, nav, theme toggle or QueryProvider
    /[slug]/page.tsx           Branches on which view answers; 404s for every other outcome
    /[slug]/ProgramPanel.tsx   The program branch — renders PublicProgram and nothing else
    /[slug]/not-found.tsx      One vague 404 for unknown, inactive and undistributed alike
  /admin/
    /page.tsx                  Admin home
    /users/page.tsx            User management
    /roles/page.tsx            Role access matrix
    /notifications/page.tsx    Notification management
    /ward-settings/page.tsx    Ward configuration
    /audit-log/page.tsx        Audit log viewer

/components
  /ui/                         Shared primitives (Button, Card, Modal, etc.)
  /layout/                     P3 DELETED Sidebar.tsx and TopNav.tsx. The dashboard IS the
    ChromeBar.tsx              navigation; the chrome bar is the way back to it from anywhere,
    AccountMenu.tsx            and its back link is unconditionally /dashboard.
    WardSwitcher.tsx
    DashboardGrid.tsx
    DashboardHeader.tsx
    useCollapsingHeader.ts
    NotificationBell.tsx
    ThemeToggle.tsx
  /roster/
    HouseholdList.tsx
    MemberPicker.tsx
    MemberStatusBadge.tsx
    ReliabilityFlag.tsx
  /assignments/                As BUILT in talks-b. The module-scoped screens live under
    StageBadge.tsx             /app/(app)/assignments; these are the shared pieces
    SpeakerLine.tsx            One speaker, member or external — Phase 6 reuses this rather than
                               re-deriving a display name, or an external speaker's title goes
                               missing on the printed program
    SpeakerList.tsx            The `speakers` reserved region on SundayCell and SundayCard
    PipelineStatusSummary.tsx  The `pipelineStatus` reserved region
    SmsHandoff.tsx             The sms: link AND the copy fallback, always both
                               (PipelineCard, ApprovalThread and AIMessageComposer were the
                               guess; the first two are folded into the pages above and
                               AIMessageComposer belongs to Phase 5)
  /program/                    As BUILT in program-b. ProgramEditorChat was the guess; the
    ProgramPreview.tsx         conversation lives in AiEditPanel beside the form it edits, and
    DraftDiff.tsx              the diff it renders is SHARED with the refresh flow — one panel,
    ProgramStatusBadge.tsx     two callers, so neither can word the same table differently
  /visits/
    VisitDashboard.tsx
    VisitProgressMap.tsx
    VisitLogForm.tsx
    ReportFeed.tsx
    ReportTile.tsx
  /youth/
    ActivityProfile.tsx
    ActivityCalendar.tsx
    EventCoverageCard.tsx
    AwarenessDigest.tsx
  /agendas/
    AgendaBuilder.tsx
    ActionItemList.tsx
  /ai/
    HymnSuggestions.tsx
    TopicSuggestions.tsx
    ScriptureSuggestions.tsx
  /notifications/
    NotificationCenter.tsx
    NotificationFeed.tsx
  /sacrament/
    AssignmentMonth.tsx        Monthly grid of all four assignment types
    RotationPoolEditor.tsx     Bishopric tool to configure pools and order
    AssignmentOverrideModal.tsx  Insert special assignment for one Sunday
    SendConfirmButton.tsx      Manager taps to mark message sent
  (no /components/public — the public pages' components are colocated under app/public/[slug]/,
   deliberately. A shared component folder invites reuse from an authenticated screen, and the
   moment a public component takes a wider prop the privacy boundary moves into JSX.)
```

---

## AI Integration

### System Prompt Construction
Every Claude API call prepends a system prompt assembled from:
1. Active `ai_settings` record for the ward, rendered as PROSE (null and blank fields skipped)
2. Module-specific instructions plus the citation instruction
3. Retrieved knowledge base chunks (via pgvector semantic search) — the block is OMITTED entirely
   when there are none

`buildSystemPrompt()` in `lib/ai/systemPrompt.ts` is **pure and takes resolved settings as an
argument** rather than a `wardId`. A function that resolves its own ward needs a database to
test; the caller resolves settings, this assembles them. It returns
`Anthropic.TextBlockParam[]` — two blocks when there are no chunks, three when there are.

**The cache breakpoint sits on block 1, the last stable block, and the chunks come after it.**
Caching is a prefix match, so anything cached after per-request chunks never hits. Block 0 is
present even when settings are null, so the prefix shape is constant.

### Knowledge Base Retrieval
```
1. Embed the query (topic, prompt) using the same embedding model used at upload
2. Run pgvector similarity search on document_chunks WHERE ward_id = [ward_id] AND document.status = 'active'
3. Return top 5–8 chunks by cosine similarity
4. Inject chunks into the Claude prompt as reference material
5. Instruct Claude to cite sources in its response
```

### Embedding Model
Use OpenAI `text-embedding-3-small` (1536 dimensions) for document chunking and query embedding. Requires OpenAI API key in addition to Claude API key.

### Chunking Strategy
- Chunk size: ~500 tokens with 50-token overlap
- Split on paragraph boundaries where possible
- Each chunk stores: content, document_id, chunk_index, embedding

**Token estimation is 4 characters per token** (`CHARS_PER_TOKEN_ESTIMATE` in
`lib/knowledge/chunk.ts`). There is no tokenizer in this project and adding one is not worth a
dependency: chunk size affects retrieval granularity, not correctness, so overshoot is harmless.

**Two entry points, and the second is not optional.** `chunkText()` handles uploaded prose:
paragraphs, falling back to sentence boundaries for an over-long paragraph and to a hard character
split only for a sentence that exceeds the target on its own. `chunkByBoundaries()` takes
pre-split labelled sections and gives each its own chunk — **two sections are never merged**. That
is the scripture path: a chunk spanning the end of Alma 32 and the start of Alma 33 retrieves
badly and cites worse. `supabase/scripts/ingestStandardWorks.ts` groups verses into chapters and
feeds them through it.

**Labels are stored as a `[bracketed prefix]` on `content`**, not in a column — migration 014 has
no `label` on `document_chunks`, and the prefix is embedded along with the text so "Alma 32" is
itself signal. `lib/ai/retrieve.ts` reads it back out to build the citation.

**A chunk whose embedding failed is still inserted, with `embedding = null`.** Dropping it would
lose the text and hide the failure; `match_document_chunks` excludes nulls, and `/knowledge` shows
chunk count and embedded count as two separate numbers so the gap is visible.

### Vector Index — HNSW, not ivfflat
Migration 031 builds `document_chunks_embedding_idx` using **HNSW**, deviating from
`05-ai-platform.md`. ivfflat trains its list centroids on the data present at build time, so it
must be created *after* ingestion and rebuilt when the corpus changes shape — an instruction
somebody eventually forgets, leaving a worthless index nobody notices. HNSW has no training step:
correct on an empty table, correct as rows arrive, better recall at the same query cost. The cost
is a slower build, which at this scale is seconds. Migration 031 refuses to apply if the database
has no `hnsw` access method (pgvector < 0.5.0).

### The Search Function
`match_document_chunks(query_embedding, match_ward_id, match_count, filter_since,
filter_speaker_roles, filter_speakers)` is **SECURITY INVOKER**, and
that is load-bearing rather than incidental. RLS applies inside the function, so
`document_chunks_ward_select` is the real ward boundary and `match_ward_id` is defence in depth.
`tests/rls/retrieval-scoping.test.ts` calls it with another ward's uuid and asserts it still
returns nothing — that assertion is the reason the default must never be changed to
SECURITY DEFINER.

**The three filter parameters apply to `general_conference` documents and to nothing else** —
this is the single most dangerous thing in the schema to get wrong, and its failure is silent. A
naive `d.conference_date >= filter_since` removes every document whose `conference_date` is null,
which is the entire standard works: a ward sets "last two years" to narrow its conference talks
and quietly loses the Book of Mormon from every suggestion, with nothing erroring and no test
failing. The predicate is therefore `d.type_tag is distinct from 'general_conference'` **or**
every non-null filter matches. `is distinct from` rather than `<>`, because `null <> 'x'`
evaluates to NULL and would drop every untagged document the moment any filter was set.

`tests/db/retrieval-filters.test.ts` asserts the exemption from four directions and carries a
regression gate proving the unfiltered call still returns exactly what migration 031's
three-argument version did.

Migration 033 **drops and recreates** the function rather than adding defaulted parameters —
adding them would create an overload and make the old three-argument call ambiguous. Dropping
discards migration 031's `grant execute`, which 033 re-issues; a retrieval failing with a
permission error after `ai-d` is almost certainly that grant and not a policy.

Retrieval applies a **similarity floor of 0.3, filtered before the result is clamped to the
limit** (`lib/ai/retrieve.ts`). A narrow scope does **not** lower that floor: a ward scoped to one
speaker in one year will correctly get nothing back on most queries, and layer 3 is omitted. That
is the floor working, not the scope failing. Filtering after clamping would silently starve the prompt of
context available further down the ranking. An all-weak result set returns nothing at all, because
weak chunks read as authoritative to the model and get cited.

### AI Routes Pattern
All AI API calls are made server-side (Next.js Route Handlers), never from the client. The Claude API key is never exposed to the browser.

### Program AI Editor
- Maintains a conversation history array in component state
- Each user message and Claude response appended to history
- Full history sent with each API call for context continuity
- Current program draft state included in every system message
- Claude returns updated draft JSON; component re-renders preview

---

## Role-Based Dashboards

Each role sees a tailored home screen on login:

**Bishop / Counselor:**
- Talk pipeline status this month (counts by stage)
- Pending approvals requiring action
- Visit progress summary (all orgs, if cross-org enabled)
- Uncovered youth home events this week
- Flagged ward council items
- Away event awareness digest
- Goals nearing due date

**Ward Secretary:**
- Upcoming Sundays needing program attention
- Approved messages ready to send
- Pending program approvals
- Next agenda due date and status
- Notifications

**Executive Secretary:**
- Upcoming meetings and agenda status
- Flagged ward council items queue
- Action items from last meeting

**Music Coordinator:**
- Upcoming Sundays with missing hymn selections
- AI hymn suggestions ready for review
- Confirmed selections for next Sunday

**Org President / Counselor:**
- Their org's visit progress summary
- Households overdue for a visit
- Return & report feed (unread count)
- Flagged items from their org
- Youth activity dashboard (YM/YW only)

**Org Secretary:**
- Their org's scheduling tasks
- Visit log summary

**Ward Council Member:**
- Youth activity calendar (their org's events)
- Uncovered home events needing attention
- Post-activity follow-up prompts

---

## Notification System

### Delivery
All notifications are in-app only (except agenda/program PDF emails via Resend).

### Realtime
Use Supabase Realtime to push notifications to connected clients without polling. Subscribe to the `notifications` table filtered by `recipient_user_id = auth.uid()`.

### Trigger Keys (v1)
```
-- Talk Pipeline
plan_submitted
plan_approved
plan_change_requested
assignment_declined
message_approved_ready
sunday_confirmation_request
issue_flagged_post_sunday
appreciation_comments_ready
assignment_reverted            -- a calendar change voided planning work (migration 025)

-- Admin
admin_setting_changed
invite_declined                -- the person an invite named said it was not them; sent to whoever sent it (ITER-058 cr4)

-- Callings
calling_sandbox_scenario_received   -- another bishopric member sent you a copy of a calling sandbox scenario (ITER-060 cs4)

-- Calendar
org_conducting_rotation_changed

-- Visits
visit_overdue
visit_flagged_for_ward_council
visit_companion_invited        -- somebody booked a visit and invited you along; accept or decline (ITER-055 bv6)
new_household_added

-- Youth Activities
youth_activity_added
youth_event_uncovered
youth_support_assigned
youth_followup_prompt
youth_followup_submitted
youth_activity_flagged_for_ward_council   -- a follow-up raised to the ward council (migration 057d)

-- Programs
program_pending_approval       -- a builder submitted a program for approval (program-a)
program_approved               -- a bishopric member signed it off (program-a)
program_changes_requested      -- sent back to draft with a comment (program-a)
program_distributed            -- the program went out: emailed where email is configured, and published to /public/[slug] either way

-- Agendas
agenda_published
agenda_email_distributed

-- Sacrament Administration
sacrament_assignments_sent
sacrament_assignments_overdue
sacrament_manager_changed

-- Music
music_topics_ready             -- a Sunday's topics were finalized; the music coordinator chooses the music (ITER-038)
music_submitted                -- the coordinator submitted a Sunday's music; the conductor reviews it (ITER-038)
music_sent_back                -- the conductor sent the music back with a note (ITER-038)

-- Access Requests
access_request_submitted       -- a ward asked for a permission; goes to the super admins, not to a ward role (P2)
access_request_decided         -- approved or declined; the asking ward reads the note either way (P2)
access_app_wide_grant          -- a default changed app-wide; every ward is told, and turns it on for itself (P2)

-- Youth Accounts
youth_account_locked           -- a youth PIN account was locked after repeated failed attempts
```

### Adding Triggers (Future)
The `notification_settings` table is the source of truth. Adding a new trigger requires:
1. Insert a row into `notification_settings`
2. Add the trigger emission to the relevant server-side route
3. No schema changes required

---

## Tithing Auto-Clear

> ### ⚠️ AMENDED 2026-09-20 — the clear is a SCHEDULE, not a rolling timer
>
> Everything below still holds **except the window**. Tithing is counted on Sunday, so a
> Sunday-night job that clears the week's entries matches the real usage pattern; 48 hours
> measured from whenever somebody last touched it does not, and leaves the tool holding last
> week's numbers on a Wednesday. Nothing sensitive is stored, so this is about the tool being
> **empty and ready for next week**, not about retention risk.
>
> **What does not change:** server-side only and never browser storage; one shared worksheet per
> ward; the manual Clear control; and the read path filtering on the window so an expired
> worksheet stays invisible even if the sweep has not run — that guarantee was never about
> *which* window.
>
> **The 48-hour `timestamptz` survives as a backstop**, so no worksheet outlives a weekend if the
> job misses. It is no longer the rule. The scheduler is **P12**'s, and it is one of eight
> clock-driven things that phase settles at once. Until it exists, the read filter is what
> clears the worksheet.
>
> See CLAUDE.md rule 11.

**SUPERSEDED (2026-08-24) and REVERSED (2026-08-25). Entries persist; the window is 48 hours.**

The calculator shipped on 2026-08-24 writing NOTHING — no database row, no localStorage, no
server request — with the count living in React state and dying with the tab. That design named
its own cost, that a refresh destroys an in-progress count, and said the decision was to be
revisited if a count was ever lost, with persistence behind the migration 011 tables and never
in browser storage. **It is revisited.** Losing a count is unacceptable and a `beforeunload`
prompt is not a sufficient guard against it.

The rules now:

- **Server-side only**, in `tithing_sessions` and `tithing_entries`, which already carry their
  RLS policies and `tests/rls/tithing-access.test.ts`. **Never browser storage** — that would
  leave dollar amounts on a shared or borrowed phone. Refused twice; the reason has not changed.
- **One shared worksheet per ward.** Not per user, not per date. Any bishopric member opening
  `/tithing` sees the same in-progress count, and entries sync live so one person can enter
  while a second verifies the totals. A partial unique index over unexpired sessions is what
  makes "one" true — nothing in migration 011 prevents a second active session by itself.
- **It clears exactly two ways:** the manual "Clear All Entries" control, or automatically 48
  hours after the **first** entry was saved. Later entries do NOT extend the window: a window
  that can be renewed can be kept alive forever, and a worksheet kept alive forever is the
  permanent record this module exists in order not to be.
- **48 hours is a fixed constant, not a ward setting.** Every knob is a way for the retention
  promise to be weakened by accident.
- **The read path filters on expiry and does not trust the sweep.** An expired worksheet reads
  as empty even if the job below is late or dead. The sweep reclaims rows; the filter is what
  keeps the promise.
- **The `beforeunload` guard on `/tithing` comes off.** It warns that leaving destroys the
  count, which stops being true, and a warning that is not true trains people to dismiss the
  ones that are.

`auto_clear_at` is set when the first entry is saved — that entry's `created_at` plus 48 hours —
and is never updated afterwards. It is `NULL` on a session with no entries, which the second arm
of the sweep collects on age so an abandoned empty worksheet cannot hold the unique index
forever.

**The ward-local-midnight problem is gone rather than deferred.** An elapsed-time window on a
`timestamptz` involves no local date and no timezone, so the UTC-midnight job that would have
wiped an in-progress Sunday-evening count cannot be written by mistake. Do not reintroduce
`session_date` or `CURRENT_DATE` here — `session_date` is display only and a 48-hour worksheet
can span two dates.

The sweep is `pg_cron` or a scheduled Edge Function, run hourly:
```sql
-- Entries cascade from the session via migration 011's FK, so one delete is enough.
DELETE FROM tithing_sessions
WHERE (auto_clear_at IS NOT NULL AND auto_clear_at <= now())
   OR (auto_clear_at IS NULL AND created_at <= now() - interval '48 hours');
```

---

## Sacrament Program PDF

### Generation
- Trigger: `POST /api/programs/[id]/generate-pdf` — requires `program.build` and status
  `approved` or `distributed`. A `draft` is refused with a 409: a printable PDF of a document
  nobody has signed off is exactly the artefact somebody would hand to a librarian.
- Server-side render using `@react-pdf/renderer`, from `lib/pdf/renderProgram.tsx` — the only
  file in the app that calls `renderToBuffer`.
- Bifold layout: 4 panels (cover, inside-left contacts, inside-right meeting order, back
  announcements + QR). **Panel order on the sheet is not reading order** — the imposition table
  lives in `lib/pdf/ProgramDocument.tsx`.
- Fonts are the standard PDF base-14 (`Times-Roman`, `Helvetica`, `Courier`), selected by
  `font_family`. Nothing is registered and no font file is committed, so there is no font fetch
  at render time to fail on a cold start.
- Template variables injected from program `draft_data` JSON.

### Storage
- Bucket `programs`, **private** (`public: false`), created by migration 040 with ward-scoped
  policies following migration 032's shape.
- Objects keyed `[ward_id]/[sunday_date].pdf` — ward first, so `(storage.foldername(name))[1]`
  reads it.
- SELECT is ward-wide (a programme is read aloud on Sunday); INSERT and DELETE are narrowed to
  `bishop`, `counselor`, `ward_secretary`. **There is no UPDATE policy** — a regenerated
  programme is replaced by delete-then-upload, so `upsert: true` is not available.
- `programs.pdf_url` holds a **signed URL with a 90-day lifetime**, not a storage key:
  `/public/[slug]` renders that value straight into an `href`. anon holds no policy on the
  bucket.

### Public page slug
- `public_pages` rows are created on demand by the generate-pdf route
  (`ensureProgramPublicPage`). Nothing created them before program-d, which is why
  `/public/[slug]` had never been reachable.
- Slugs are random (`program-` + 16 hex characters), not derived from the ward's name. The public
  page publishes participants' full names, and `noindex` plus an unguessable URL are the only two
  things in front of that.
- The QR code encodes `NEXT_PUBLIC_SITE_URL` + `/public/[slug]`. With no site URL configured the
  programme prints **without** a QR rather than encoding a guess.

### Template Configuration
Stored in `ward.settings`:
```json
{
  "program_template": {
    "ward_name": "Buffalo Ward",
    "church_name": "The Church of Jesus Christ of Latter-Day Saints",
    "cover_image_url": "...",
    "font_family": "serif",
    "primary_color": "#000000"
  },
  "program_distribution_list": ["secretary@example.com", "bishop@example.com"],
  "librarian_email": "librarian@example.com"
}
```

`primary_color` is checked for contrast against white paper (4.5:1) and falls back to the default
with a reported warning if it fails — a programme printed in pale yellow because a setting was
mistyped is a ward-visible failure with no error attached.

### Distribution
- Trigger: `POST /api/programs/[id]/distribute` — requires `program.distribute` (held by
  `ward_secretary` **and** the bishopric), status `approved`, and a non-null `pdf_url`.
- Recipients: `ward.settings.program_distribution_list` (an array of addresses) plus
  `ward.settings.librarian_email`, deduped case-insensitively. Invalid entries are reported, never
  silently dropped. An empty list is a 422 with its own sentence.
- One send per recipient, not one send with every address in `to` — addresses stay private and
  partial failure becomes observable. Resend's `batch.send` is unusable here: it carries no
  attachments.
- **Email is off until `RESEND_FROM_ADDRESS` names an address at a domain verified in Resend.**
  The route still publishes (status moves, the public page lights up, the QR works) and says
  plainly that nothing was emailed. Resend's shared test sender only delivers to the account
  owner, so a send with it configured would report success and reach nobody.
- Marks the program `distributed`, stamps `distributed_at`/`distributed_by`, emits
  `program_distributed` (migration 041), audits the recipient **count and never the addresses**,
  and revalidates `/public/[slug]`.
- Irreversible. `LEGAL_TRANSITIONS` gives `distributed` no exit.

### Leadership Contacts Auto-Population
- Contacts panel populated from `ward.settings.leadership_contacts`
- When a user record changes (name, role), a prompt is shown: "Leadership contacts in the sacrament program may be affected. Update the program template now?"
- Admin confirms or dismisses — no silent auto-update

---

## Agenda PDF & Email

### Generation
- `POST /api/agendas/[id]/publish` generates PDF and triggers email
- PDF stored in Supabase Storage
- Email sent via Resend to all opted-in users
- Each email includes an unsubscribe link that calls `PATCH /api/notification-prefs/agenda_email`
- Scheduled send: a Supabase Edge Function checks for published agendas and sends at the configured time in `ward.settings.agenda_email_send_time`

---

## Audit Log Implementation

Write to `audit_log` from every significant API route handler:
```typescript
await supabase.from('audit_log').insert({
  ward_id,
  user_id: session.user.id,
  action: 'assignment_approved',
  module: 'assignments',
  detail: { assignment_id, sunday_date }
})
```

Log on: login, logout, any POST/PATCH/DELETE to core tables, admin changes, AI generations, message sends.

---

## Future: Discussion Threads

Tables `conversation_threads` and `conversation_messages` are created at launch but no UI is built. When activated:
- Each org gets a thread; ward council gets its own thread
- Messages are real-time via Supabase Realtime
- Access scoped by org membership (RLS)
- Bishopric can read all threads

---

## Environment Variables

```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
ANTHROPIC_API_KEY
OPENAI_API_KEY              # for embeddings only
RESEND_API_KEY              # for agenda/program email
```

---

## Build Order

> **SUPERSEDED 2026-09-20.** The authoritative order is [plans/INDEX.md](plans/INDEX.md):
> phases 0–9 shipped, 10–12 are retired, and everything ahead is the prototype-driven
> **P-track** (P1–P13). The list below is kept as the original plan of record.
>
> Three things in it changed materially: **#15 Goals is retired**, not built; **#22 multi-ward
> scaffolding became P2** and runs early rather than last, because the tile dashboard computes
> visibility from the access model; and the **scheduler** every clock-driven feature was
> waiting on is P12.

### Original plan of record

1. Supabase schema, RLS policies, seed data (hymn table, default topics)
2. Auth — invite flow, registration, login, role assignment
3. Roster — household and member CRUD, LCR paste import
4. Sunday calendar
5. Talk assignment pipeline (full PLAN→COMPLETE flow)
6. Prayer assignments
7. Program builder (static first, then AI editor)
8. Music coordinator + hymn suggestions
9. Visit tracker (bishopric first, then expand to orgs)
10. Youth activity support
11. Tithing calculator
12. Agenda builder + PDF email
13. Knowledge base upload + pgvector search
14. AI settings panel
15. Goals & reminders tracker
16. Notification management UI
17. Audit log viewer
18. Sacrament administration (rotation pools, assignments, public page)
19. Public program page + QR code generation
20. Role-based dashboards
21. Light/dark mode polish
22. Multi-ward scaffolding (ward switcher, isolated data verification)
