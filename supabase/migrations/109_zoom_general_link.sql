-- ITER-071 + ITER-067, migration 109: THE WARD'S GENERAL ZOOM LINK AND WHO IT WAS SHARED WITH.
--
-- The bishopric keeps one GENERAL link per ward: Zoom's own registration page, made to be passed
-- around. Give a Zoom link can hand it to a person, to an EVENT (the Primary program) or to nobody
-- named, and every hand-out is recorded (plans/zoom-general-link-and-event-invites.md).
--
-- ---------------------------------------------------------------------------
-- D1 — AN EVENT USES THE GENERAL LINK, NEVER A POOL LINK
-- ---------------------------------------------------------------------------
-- A pool link (095) is one Zoom registrant's personal link, and a second viewer may drop the first.
-- So an event is the AUDIENCE of a general-link share, not a kind of invitee, and ITER-067's
-- "general invite switch on an invitee" is not built.
--
-- ---------------------------------------------------------------------------
-- A SELECT POLICY AND NO WRITE POLICY, BISHOPRIC ONLY
-- ---------------------------------------------------------------------------
-- Every write is the service role behind /api/zoom/general-link/**, gated on canManageInvitees()
-- (`zoom.manage_invitees` AND a bishopric calling). Do not add a write policy "for convenience"
-- (CLAUDE.md §9, 060-D2). Unlike 095 there is NO ward clerk or executive secretary arm: who was sent
-- the general link is the bishopric's alone.
--
-- ---------------------------------------------------------------------------
-- THE URL IS HIDDEN AT THE COLUMN LEVEL
-- ---------------------------------------------------------------------------
-- 095's `join_url` precedent: `authenticated` may select every column of zoom_general_links EXCEPT
-- `join_url`, the bishop included. The URL is read only with the service role, in
-- lib/zoom/generalLink.ts. `select("*")` through a user's client is a 42501.
--
-- ---------------------------------------------------------------------------
-- VERSIONS, NOT AN OVERWRITE (A4)
-- ---------------------------------------------------------------------------
-- Saving a new link stamps the current row `replaced_at` and inserts a new one; a share points at
-- the version it sent, so changing the link never rewrites history. One current row per ward is a
-- partial unique index, which also makes two concurrent saves fail one rather than leave two.
--
-- ---------------------------------------------------------------------------
-- A SHARE IS NEVER DELETED (D2) AND RECORDS BUTTONS PRESSED (D3)
-- ---------------------------------------------------------------------------
-- Any bishopric member may correct who a share was for (`corrected_by` / `corrected_at`); nothing
-- deletes one. `methods` holds the send buttons pressed — the app cannot see whether a text was
-- actually sent. A typed email address is used once and never stored (A5).
--
-- D4 — saving, changing or turning off the link notifies the other two through the existing
-- `admin_setting_changed` trigger, so no trigger list moves.


-- 109a. zoom_general_links — versions of the ward's one general link ------------------------------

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

comment on table zoom_general_links is
  'Versions of the ward''s general Zoom registration link (ITER-071). authenticated may not SELECT '
  'join_url: name your columns, never select("*").';

create unique index zoom_general_links_one_current
  on zoom_general_links (ward_id) where replaced_at is null;


-- 109b. zoom_general_link_shares — one row per hand-out -------------------------------------------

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
                  check (methods <@ array['text', 'share', 'email', 'qr', 'download', 'copy']::text[]),
  corrected_by    uuid        references users (id) on delete set null,
  corrected_at    timestamptz,
  constraint zoom_general_link_shares_recipient check (
    (recipient_kind = 'nobody' and member_id is null and display_name is null and event_name is null)
    or (recipient_kind = 'person' and display_name is not null and event_name is null)
    or (recipient_kind = 'event' and event_name is not null and member_id is null and display_name is null)),
  foreign key (general_link_id, ward_id) references zoom_general_links (id, ward_id),
  foreign key (member_id, ward_id) references members (id, ward_id) on delete set null (member_id)
);

comment on table zoom_general_link_shares is
  'Each hand-out of the ward''s general Zoom link (ITER-071): who it was for and which send buttons '
  'were pressed. Never deleted; who-for may be corrected.';

create index zoom_general_link_shares_ward_shared_idx
  on zoom_general_link_shares (ward_id, shared_at desc);


-- Grants and policies -----------------------------------------------------------------------------

alter table zoom_general_links       enable row level security;
alter table zoom_general_link_shares enable row level security;

revoke select on zoom_general_links from authenticated;
revoke select on zoom_general_links from anon;
grant select (id, ward_id, created_by, created_at, replaced_at, replaced_by)
  on zoom_general_links to authenticated;

create policy zoom_general_links_select on zoom_general_links
  for select to authenticated
  using (ward_id = current_ward_id() and is_bishopric());

create policy zoom_general_link_shares_select on zoom_general_link_shares
  for select to authenticated
  using (ward_id = current_ward_id() and is_bishopric());

create policy zoom_general_links_module_released on zoom_general_links
  as restrictive for all to authenticated
  using ((select ward_module_released('zoom')))
  with check ((select ward_module_released('zoom')));

create policy zoom_general_link_shares_module_released on zoom_general_link_shares
  as restrictive for all to authenticated
  using ((select ward_module_released('zoom')))
  with check ((select ward_module_released('zoom')));


-- set_zoom_general_link ---------------------------------------------------------------------------
-- Stamps the current version replaced and inserts the new one, in one transaction. Saving exactly
-- the current URL changes nothing and returns its id. A concurrent save loses on the partial unique
-- index (23505), which the route answers with a sentence.

create function set_zoom_general_link(p_ward_id uuid, p_actor uuid, p_url text)
  returns uuid
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_current_id  uuid;
  v_current_url text;
  v_new_id      uuid;
begin
  select id, join_url into v_current_id, v_current_url
    from zoom_general_links
   where ward_id = p_ward_id and replaced_at is null;

  if v_current_id is not null and v_current_url = p_url then
    return v_current_id;
  end if;

  update zoom_general_links
     set replaced_at = now(), replaced_by = p_actor
   where ward_id = p_ward_id and replaced_at is null;

  insert into zoom_general_links (ward_id, join_url, created_by)
  values (p_ward_id, p_url, p_actor)
  returning id into v_new_id;

  return v_new_id;
end;
$$;

revoke all on function set_zoom_general_link(uuid, uuid, text) from public;
revoke all on function set_zoom_general_link(uuid, uuid, text) from anon;
revoke all on function set_zoom_general_link(uuid, uuid, text) from authenticated;
grant execute on function set_zoom_general_link(uuid, uuid, text) to service_role;


-- clear_zoom_general_link -------------------------------------------------------------------------
-- Turning the link off stamps the current version; nothing is deleted, so every share keeps the
-- version it sent. False when nothing was saved.

create function clear_zoom_general_link(p_ward_id uuid, p_actor uuid)
  returns boolean
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
begin
  update zoom_general_links
     set replaced_at = now(), replaced_by = p_actor
   where ward_id = p_ward_id and replaced_at is null;
  return found;
end;
$$;

revoke all on function clear_zoom_general_link(uuid, uuid) from public;
revoke all on function clear_zoom_general_link(uuid, uuid) from anon;
revoke all on function clear_zoom_general_link(uuid, uuid) from authenticated;
grant execute on function clear_zoom_general_link(uuid, uuid) to service_role;
