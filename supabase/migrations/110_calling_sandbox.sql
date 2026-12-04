-- ITER-060, migration 110: THE BISHOPRIC'S CALLING SANDBOX (plans/calling-sandbox.md).
--
-- The prototype's Calling sandbox, started from the REAL ward: every active member with the
-- callings LCR had at the last roster paste (`members.callings`). It is a planning tool only.
-- NOTHING HERE CHANGES A REAL CALLING, A PERMISSION, THE ROSTER OR ANOTHER MODULE. It writes only
-- these two tables, and nothing here is read by any other module.
--
-- ---------------------------------------------------------------------------
-- A SELECT POLICY AND NO WRITE POLICY, BISHOPRIC ONLY, OWNER-PRIVATE (P4)
-- ---------------------------------------------------------------------------
-- No write policy. `lib/callings/sandbox/store.ts` is the only writer, with the service role
-- behind canUseCallingSandbox() (`calling_sandbox.use` AND a bishopric calling). Do not add one for
-- convenience (CLAUDE.md §9, 060-D2). The route validates the whole document with Zod before it is
-- stored, which a write policy would let a client skip.
--
-- ---------------------------------------------------------------------------
-- D1 — EACH BISHOPRIC MEMBER'S SANDBOX IS THEIR OWN; SENDING GIVES A COPY
-- ---------------------------------------------------------------------------
-- A workspace has NO bishopric arm: another bishopric member cannot read yours. Sharing is a
-- deliberate send, which writes a row to calling_sandbox_received. The receiver presses "Add to my
-- scenarios" and saves the copy through their own workspace; it is never a co-edited scenario.
--
-- P3 — a sent copy lives in its own table and is never written into the receiver's document: their
-- open page autosaves that document, so a server-side write into it would race and be lost.
--
-- ---------------------------------------------------------------------------
-- P2 — ONE DOCUMENT PER PERSON, WRITTEN WITH A VERSION CHECK
-- ---------------------------------------------------------------------------
-- The workspace (live scenario, branches, custom callings) is one JSON document per (ward, user).
-- A save names the version it was based on; a stale one changes no row and the route answers 409,
-- so two tabs never silently overwrite each other.
--
-- ---------------------------------------------------------------------------
-- D2 — D4 LIVE IN THE DOCUMENT, NOT IN THE SCHEMA
-- ---------------------------------------------------------------------------
-- D2: a move naming somebody who has since moved out, or a seat a later paste removed, stays in the
-- document and is skipped on replay. D3/D4: the callings offered and their eligibility rules are
-- computed from the roster on read (lib/callings/sandbox/baseline.ts). None of it is stored here.
--
-- User foreign keys are single-column, never `(user, ward_id)` (migration 069).


-- 110a. calling_sandbox_workspaces — one private document per bishopric member ---------------------

create table calling_sandbox_workspaces (
  id         uuid        primary key default gen_random_uuid(),
  ward_id    uuid        not null references wards (id) on delete cascade,
  user_id    uuid        not null references users (id) on delete cascade,
  document   jsonb       not null,
  version    integer     not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (ward_id, user_id),
  check (octet_length(document::text) <= 1000000)
);

comment on table calling_sandbox_workspaces is
  'Each bishopric member''s private calling sandbox (ITER-060): one versioned JSON document. '
  'Planning only; changes no real calling. Written only by lib/callings/sandbox/store.ts.';


-- 110b. calling_sandbox_received — a copy of a scenario sent to another bishopric member ----------

create table calling_sandbox_received (
  id                uuid        primary key default gen_random_uuid(),
  ward_id           uuid        not null references wards (id) on delete cascade,
  -- set null: a deleted account must not delete what the receiver was sent.
  sender_user_id    uuid        references users (id) on delete set null,
  recipient_user_id uuid        not null references users (id) on delete cascade,
  label             text        not null check (char_length(label) between 1 and 200),
  scenario          jsonb       not null check (octet_length(scenario::text) <= 200000),
  sent_at           timestamptz not null default now(),
  added_at          timestamptz,
  dismissed_at      timestamptz,
  check (added_at is null or dismissed_at is null)
);

comment on table calling_sandbox_received is
  'A copy of a calling sandbox scenario sent to another bishopric member (ITER-060, D1). Readable '
  'by its sender and recipient only. Written only by lib/callings/sandbox/store.ts.';

create index calling_sandbox_received_recipient
  on calling_sandbox_received (recipient_user_id, sent_at desc);


-- Policies ----------------------------------------------------------------------------------------

alter table calling_sandbox_workspaces enable row level security;
alter table calling_sandbox_received   enable row level security;

create policy calling_sandbox_workspaces_select on calling_sandbox_workspaces
  for select to authenticated
  using (ward_id = current_ward_id() and user_id = auth.uid() and is_bishopric());

create policy calling_sandbox_received_select on calling_sandbox_received
  for select to authenticated
  using (
    ward_id = current_ward_id()
    and is_bishopric()
    and (recipient_user_id = auth.uid() or sender_user_id = auth.uid())
  );

create policy calling_sandbox_workspaces_module_released on calling_sandbox_workspaces
  as restrictive for all to authenticated
  using ((select ward_module_released('calling_sandbox')))
  with check ((select ward_module_released('calling_sandbox')));

create policy calling_sandbox_received_module_released on calling_sandbox_received
  as restrictive for all to authenticated
  using ((select ward_module_released('calling_sandbox')))
  with check ((select ward_module_released('calling_sandbox')));


-- 110c. The notification trigger for a received scenario (used from cs4) --------------------------
-- 104's backfill shape. The other three copies of the trigger list move in the same change that
-- first emits it.

insert into notification_settings (ward_id, trigger_key, default_roles, is_globally_enabled)
select ward.id, 'calling_sandbox_scenario_received', array['bishop', 'counselor']::text[], true
from wards ward
on conflict (ward_id, trigger_key) do nothing;
