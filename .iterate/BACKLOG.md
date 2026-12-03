# Backlog

_Last updated: 2026-12-02_

---

## In Progress
Items currently being planned or actively worked.

- [ ] ITER-043 — Keep the screen on while the tithing calculator is open → [scope](.iterate/scopes/ITER-043.md) | [plan](plans/tithing-screen-wake-lock.md)
- [ ] ITER-034 — Youth Support: the module the user actually wants → [scope](.iterate/scopes/ITER-034.md) — **PARKED 2026-08-31**
  _Raised by the user 2026-08-31 after walking 062 and 063, and **this is the destination Phase 8
  has been approximating**. The module is renamed **Youth Support**, because ward and church youth
  activities are a given — this is about the activities OUTSIDE church, and the goal in the user's
  own words is a leader present at **every home game at least**, making contact with the individual
  youth while there. Manual entry becomes the primary path (**automatic school-calendar linking is
  effectively cut**); activities gain a **parent/sub-category** shape (Basketball → Varsity / JV /
  Freshmen) with season and girls/boys on the parent; a **photo of a schedule read by AI into a
  draft form a person confirms**; events **lock once commitments or follow-ups exist**; re-uploading
  a half-season shows a **summary of changes and notifies committed leaders**; seasons are
  **remembered as recurring, never pre-created**; and the overview is organised around **current
  activities** with filters and past seasons hidden by default.
  **The message was INTERRUPTED partway through the navigation section — assume it is incomplete
  and ask.** Not planned, deliberately: it is larger than youth-a…youth-j combined.
  **PARKED on the user's instruction 2026-08-31** — *"let's just kind of let things be the way they
  are for now and move forward with the rest of the build. and then i will work on each tool to
  bring them into my vision."* Phase 8 stays as built and shipped; this is picked up once the
  remaining phases are in and the user has driven the whole app themselves._

  **UNPARKED 2026-09-20 — re-pointed at P4’s youth slice.** The prototype became the source of
  truth, and much of what this item asked for is now planned rather than parked: the module is
  **Youth Support** on the tile dashboard, a profile already IS a team with a roster (`youth-j`),
  and the re-skin plus its two adoptions are scoped in [plans/P4-module-reskins.md](../plans/P4-module-reskins.md).
  **What is still genuinely open and NOT yet planned:** the parent/sub-category shape (Basketball
  → Varsity / JV / Freshmen) with season and boys/girls on the parent; a photo of a schedule read
  by AI into a draft a person confirms; events locking once commitments or follow-ups exist; a
  re-import showing a summary of changes and notifying committed leaders; seasons remembered as
  recurring but never pre-created; and the overview organised around current activities with past
  seasons hidden. **The original message was interrupted mid-sentence — still assume it is
  incomplete and ask before building from it.**

---

## Grouped Work
Items in each group belong together and should be planned and worked in a single session.

_GROUP-01 (ITER-002 + ITER-003) shipped together on 2026-08-22 as one unified plan, which is what
the grouping asked for._

### [GROUP-02] Sacrament planning flow
_Raised 2026-09-30 after the user tested the live site and found picked topics, references and
speakers reached no list at all. One user flow end to end: pick candidates → Prayer Items →
finalize per kind → speakers and prayers to To Do; topics to the music coordinator and back to
the conductor. **Plan in this order** — each builds on the one before — and **ITER-035 depends on
Prayer Items (P7), which is not built.** The paused f3b (assistant / conductor window) sits on top
of ITER-036. Too large for one session; one plan, sliced._
_**NEEDS A FRESH LOOK (2026-10-24).** Both remaining items were planned on the app's own sacrament
hub, which ITER-045 replaced with the Sacrament Planner. The Planner already has its own Pray About
and To Decide lists, and its saves reach no other module (no pipelines are connected). Re-scope
against the Planner before planning either._
- [ ] ITER-035 — Sacrament candidates and Prayer Items → [scope](.iterate/scopes/ITER-035.md)
- ITER-036 — _completed 2026-10-02 (fa 3f4c835, fb 17daa9d)_
- [ ] ITER-037 — Leftover candidates fill the rest of the rotation → [scope](.iterate/scopes/ITER-037.md)
- ITER-038 — _completed 2026-10-04 (ma 1bc33b9, mb 4c0ce53, mc b22aa82)_

### [GROUP-03] Speaker Tracker launch — real data for the bishopric now
_Raised 2026-10-14. Get the bishopric using a speaker/prayer tracker on REAL data while the rest of
the app keeps being built. **Real and test data never share a ward:** the current ward becomes the
test ward (data kept as-is), a new real ward is created, and its roster comes from pasting the
LCR ward list report. The tracker's history is the source of truth from day one; Sacrament
migrates FROM it later, never the reverse. **Plan in this order** — each needs the one before._
- ITER-040 — _completed 2026-10-14 (d20c367)_
- ITER-041 — _completed 2026-10-15 (a234706, 4c1e1fd)_
- ITER-042 — _cancelled 2026-10-23 (the user has other plans)_
- ITER-044 — _completed 2026-10-23 (00cb58d)_
- ITER-045 — _completed 2026-10-24 (48806a6, 6283a6a, 7346f4b)_

### [GROUP-04] Sacrament Planner refinements
_Raised 2026-10-24 by the user while using the Planner (ITER-045). Small changes to the imported
Planner's own screens. Each is a deliberate, user-requested edit to `lib/sacramentPlanner/assets/`,
which is otherwise left untouched. Plan after ITER-045 Slice C is live._
_**COMPLETED 2026-10-30** in one commit (9853e5a), plan `plans/sacrament-planner-refinements.md`._
- ITER-048 — _completed 2026-10-30 (9853e5a)_
- ITER-049 — _completed 2026-10-30 (9853e5a)_
- ITER-050 — _completed 2026-10-30 (9853e5a)_
- ITER-056 — _completed 2026-10-30 (9853e5a)_
- ITER-057 — _completed 2026-10-30 (9853e5a)_

### [GROUP-06] Sacrament Planner refinements, round 2
_Raised 2026-11-15/16 by the user while using the Planner. Deliberate, user-requested edits
to `lib/sacramentPlanner/assets/`, as in GROUP-04. All touch Who's Next, how the Planner shows people,
or the messages it writes to them._
- ITER-061 — _completed 2026-12-02 (e043785)_
- ITER-062 — _completed 2026-12-02 (50f62c8)_
  _Answered in the plan: Fast Sunday and Stake Conference rows name their type and count only what they hold._
- [ ] ITER-064 — Missionaries in the Sacrament Planner → [scope](.iterate/scopes/ITER-064.md)
  _Added 2026-11-16. Larger than the other two: new stored data (missionary units), a unit row on
  Who's Next, and Elder/Sister on the program. If it makes the group too big, plan it on its own._
- ITER-065 — _completed 2026-12-02 (7acb162)_
  _Added 2026-11-16. Shares the program's name/honorific logic with ITER-064; plan them to agree._
- ITER-066 — _completed 2026-12-02 (ccc83ca)_
  _Added 2026-11-16. Small: tab text size plus the speaker-message reference layout. Check on a real phone._

### [GROUP-05] Zoom stream: remote controls and invitees
_Raised 2026-10-27. The Zoom tile — first slice of P10's Zoom module, built without Zoom API
access. Update the Zoom row in `plans/prototype/module-map.md` before planning.
Suggested order: 051 → 053 → 052 → 054. Future (design for, don't build): Zoom API registration and attendance._
- ITER-051 — _completed 2026-10-27 (c096432)_
- ITER-053 — _completed 2026-10-28 (5f092ff + a35db26 + d7c4ca9)_
- ITER-052 — _completed 2026-11-23 (6b8006b + b1bcbbf + 3c0ccc2)_
- [ ] ITER-054 — Weekly Zoom attendance import → [scope](.iterate/scopes/ITER-054.md)
  _Get a real exported Zoom report from the church account before planning._
- [ ] ITER-067 — Save a Zoom QR code as a PNG, and general invites with a ready-made message → [scope](.iterate/scopes/ITER-067.md) | [plan](plans/zoom-general-link-and-event-invites.md)
  _Added 2026-11-16. Wanted for the upcoming Primary program. Assumes one registrant link works for
  many viewers; the user will test it. Plan ahead of ITER-054 (it does not depend on it)._
- [ ] ITER-071 — Share the ward's general Zoom link from the Invitees tab → [scope](.iterate/scopes/ITER-071.md) | [plan](plans/zoom-general-link-and-event-invites.md)
  _Added 2026-12-02. A bishopric-editable general registration link shared from Give a Zoom link,
  each share recorded in a bishopric-only section. Overlaps ITER-067's general invite: plan together._

---

## Standalone Work
Each of these is large or complex enough to tackle on its own.

- [ ] ITER-070 — Invites by email, and a calling the sender chooses → [scope](.iterate/scopes/ITER-070.md)
  _Reason: reverses cr4's "an invite never names a role" (the sender's calling overrides the ward
  list), adds an email-must-match rule with a hand-link fallback and an LCR to-do, and reconciles both
  on the next roster paste. Raised 2026-11-19 walking scenario 105; follows ITER-058._

- [ ] ITER-060 — Callings sandbox on the real roster → [scope](.iterate/scopes/ITER-060.md)
  _Reason: a new module (P9) porting the prototype's scenario engine with branching onto the real
  roster, bishopric-only by RLS. Planning tool only — nothing changes a real calling. Follows
  ITER-058 in priority and shares its LCR calling-text mapping._
- [ ] ITER-059 — Organization event history (fundraisers, joint org access) → [scope](.iterate/scopes/ITER-059.md)
  _Reason: a new module with its own tables and a new sharing boundary (presidency-only, per-org
  read/write, creator handover with acceptance) enforced by RLS. Depends on knowing current
  presidencies, so it should follow ITER-058._

- [ ] ITER-069 — Installable app: one window, and an install option anytime → [scope](.iterate/scopes/ITER-069.md)
  _Reason: app-wide plumbing (manifest, service worker, root layout, middleware matcher) touching
  every shell — app, youth and the Planner frame — plus a new install flow. Raised 2026-11-16; the
  user also wants a global PWA rule written once it ships._

- [ ] ITER-068 — A clear (✕) button in every typing field, app-wide → [scope](.iterate/scopes/ITER-068.md)
  _Reason: touches the shared field primitives, ~40 hand-written inputs, ~26 text areas across every
  module, and the imported Planner. Broad and mechanical; may split by area. Raised 2026-11-16._

- [ ] ITER-063 — Fill in a past Sunday from the Planner's Meetings tab → [scope](.iterate/scopes/ITER-063.md)
  _Reason: besides a user-requested edit to the imported Planner (filling in prayers, a speaker,
  the conductor and hymns on Report a change), it opens the bishopric-only Planner to the
  executive secretary for past Sundays only, a security boundary that must hold at the save route
  and RLS. Raised 2026-11-15. Check ITER-046's status when planning._

- [ ] ITER-046 — Module access by title, set by the super admin → [scope](.iterate/scopes/ITER-046.md)
  _Reason: rebuilds the access model (replaces per-ward release, ward self-service and access
  requests with title × module → none/view/full, an app-wide baseline and per-ward overrides) — a
  security boundary touching `can()`, layouts and RLS. Raised 2026-10-23. Plan ITER-044 with it in
  mind; ITER-045 ships bishopric-only before it._

- [ ] ITER-025 — Should being there earn the right to comment? → [scope](.iterate/scopes/ITER-025.md)
  _Raised by the user 2026-08-29: "anyone should be able to click on the event and add their comment
  after they confirm that they were present." **A policy decision, not a bug** — ITER-021 was right
  to make the screen match the database; the question is whether the database rule should change.
  Two things were verified and are NOT the problem: several leaders can already commit to one event,
  and `activity_logs_one_per_author unique (event_id, logged_by)` already gives each of them their
  own follow-up. The only obstacle is the organization gate. Against changing it: migration 057c's
  reasoning that writing is where coordination becomes misrepresentation, and that attendance is
  **self-asserted**, so "anyone who says they were there may write" is "anyone may write" reached in
  two steps. **Sequence after ITER-024** — if an occasion can hold rows from two organizations, the
  young person a leader wants to write about may simply be a row their own organization owns, and
  the problem partly dissolves without widening anything. **DONE 2026-08-29:** `youth-g` shipped
  cross-organization occasions and an RLS test asserts one, so that dissolution is now true and
  testable — and no policy was widened to get it. Private notes do not move either way._

- [ ] ITER-026 — A leader's own page: what I committed to, what I owe → [scope](.iterate/scopes/ITER-026.md)
  _Raised by the user 2026-08-29. Every youth screen is organised around the youth or the event;
  nothing is organised around the leader reading it. `FollowUpPanel` is **half of this already** —
  it names what is waiting rather than counting it, and since ITER-021 counts only what that reader
  can act on — but it holds nothing about the FUTURE, which is the half that changes behaviour, and
  it lives below the activity list on `/youth`. **ITER-022 item 3 folds into this** and should be
  closed by it rather than worked separately; it was parked precisely because the page might move.
  **Open:** youth-only page or a personal dashboard, given `/dashboard` exists and visits raise the
  same need. If both this and `/youth` render the waiting list, both must read ONE computation._

- [ ] ITER-027 — Who else is in that gym → [scope](.iterate/scopes/ITER-027.md) — **UNBLOCKED 2026-08-29** by Phase 8 slice `youth-g`
  _Raised by the user 2026-08-29, and the most human idea in the batch. Two halves. **Before:** you
  committed to see Ethan on Friday; three other ward youth are at the same game, so tell you, to
  "help them feel seen and loved". **After:** you were there, you may well have spoken to them —
  offer to record it rather than lose it. Both need "which other young people share this occasion",
  which is exactly what ITER-024 decided — and slice `youth-g` shipped it, so the input now exists:
  `activity_events.occasion_id`, and `app/(app)/youth/events/[id]/` already composing the list.
  **It was deliberately NOT built there**; both halves are their own scope. **Two things
  to hold on to now that it is unblocked:** the "after" half must OFFER and never write on its own (a
  recorded pastoral contact that did not happen is rule 3 broken), and it must read as a prompt
  rather than a checklist of people you failed to greet — the module exists so a young person is
  seen, not so a leader is measured. The "before" half fires from the clock, which would make
  **seven** clock-driven things deferred to Phase 11; computing it on read avoids an eighth._

- [ ] ITER-029 — Browsing the activity list for your own → [scope](.iterate/scopes/ITER-029.md)
  _Raised by the user 2026-08-29 reviewing the scenario 049 walk: the ownership label "makes it
  obvious", but the list "could be more easily browsed for your own if the labels were colour
  coded", plus "maybe a filter to show only your own organization's youth". **Not a defect** — the
  page answers the question it was walked for; this is about browsing forty rows instead of four.
  **The colour half is NOT the small change it looks like.** `ORGANIZATION_TYPE_TONES` already
  exists and already colours the visits feed, but it shares the seven `CONTEXT_TONES` with
  `ACTIVITY_TYPE_TONES`, which is ALREADY on every card: `sport` and `young_men` are both **teal**,
  so *Varsity basketball* would carry two teal chips meaning different things. That map's own
  comment ("two contexts sharing a hue is a smaller cost than a seventh hue") was written assuming
  one tone map per card, and this would be the first screen rendering two. The cheapest option that
  answers the actual ask is to mark only the rows you own rather than colour all seven.
  **The filter half is cheap and has a shipped precedent** — `ReportFeed`'s organization filter with
  `allContextsLabel` — and `ActivityProfileList` has no search or filter at all today. Its one trap
  is the module-wide one: a ward-wide activity belongs to no organization and `ward_council_member`
  has none, so "only my organization" resolves to empty for the widest role in the app. Reading off
  `canManageActivityProfile()` instead — a filter labelled **"Only what I can change"** — is correct
  by construction for every account, and is probably the whole item._

- [ ] ITER-017 — Token counts are redacted out of every AI audit row → [scope](.iterate/scopes/ITER-017.md)
  _Found 2026-08-24 walking scenario 027 for `ai-d`. Every AI route logs `outputTokens` so spend is
  traceable; the audit log stores the string `"[redacted]"` instead of the number, every time.
  `writeAuditLog`'s sensitive-key filter matches the substring `token` in the FIELD NAME
  `outputTokens` — unlike `\bkey\b`, that alternative has no word boundary. **Failing safe, not
  leaking**, but the one signal these rows exist to carry is silently gone. **Pre-existing and
  wider than the route that found it:** `ai-c`'s topic and message routes log the same field and
  have been redacting it since they shipped, so there is no usable record of AI spend anywhere in
  this app — and nobody noticed because the rows look populated. The over-broad pattern is
  deliberate and must NOT be weakened (it catches `note`, which CLAUDE.md rule 5 depends on); the
  narrow truth is that a token COUNT is not a token. Three options in the scope, leaning
  "never redact a number" since a key or hash is always a string and a count never is. **Open:**
  does usage belong in the audit log at all, or in its own table? That log records who did what;
  cost is a different question._

- [ ] ITER-015 — API routes redirect instead of answering 401 → [scope](.iterate/scopes/ITER-015.md)
  _Found 2026-08-24 probing the deployed app right after the `ai-b` push — a bare `curl` at
  `/api/knowledge/search` returned `307 → /login`, not `401`. `middleware.ts` deliberately refuses
  to redirect API routes ("a 401 the caller can handle" versus "an HTML login page it cannot"), and
  then `requireSessionUser()` does it anyway from inside the handler. **Pre-existing and systemic:**
  from `auth-a`, and **41 route files** call it identically. The visible symptom is a wrong message
  — an expired session makes `fetch` follow the redirect, receive the login page as 200 HTML, pass
  `response.ok`, and fail on `.json()`, so the reader is told to check their network connection.
  The fix is a sibling guard that throws for `respondToRouteError` to turn into a 401, leaving
  `requireSessionUser` redirecting for pages. **No test could have caught it:** route tests use an
  authenticated mocked client and `tests/routes/` contains no 401 assertion at all — the same
  fixture blind spot that hid the plural bug._

- [ ] ITER-016 — Citations the model invented → [scope](.iterate/scopes/ITER-016.md)
  _Found 2026-08-24 walking scenario 024 for `ai-c`. Two of fifteen suggested conference talk
  citations were wrong and confirmed so — a real speaker on a shifted date, and a real speaker on
  a title that is not theirs — while others in the same batch were correct. **That mixture is the
  problem:** an all-wrong batch gets noticed, a mostly-right one teaches the bishopric to trust the
  rest. **Uploading real talks does not fix it on its own,** and the reasons are all in shipped
  code: `CITATION_INSTRUCTION` never says "only cite what you were given", `preferKnowledgeBase`
  renders as *"Prefer talks… over ones you recall"* which is explicit permission to fall back, and
  `suggestedTalks` is free text the route inserts unchecked. CLAUDE.md §9 also keeps the conference
  corpus deliberately thin, so most topics will have no relevant talk in it at all. **Scripture is
  probably already fine** — the standard works are ingested in full; this is about talks. The cheap
  half is a deterministic verification pass against `knowledge_documents` before insert, which is
  also the only thing that makes this a testable property rather than a hope. **Sequence after
  ITER-011**, which adds the speaker and date fields such a pass would match on. **Open:** drop the
  unverifiable ones, or flag them and leave the judgement to a person?_
  _**Unblocked 2026-08-24 (d96b83d).** ITER-011 shipped `speaker`, `speaker_role` and
  `conference_date` on `knowledge_documents`, so the deterministic verification pass now has
  columns to match a citation against._

- [ ] ITER-014 — A global reference library, with a curator → [scope](.iterate/scopes/ITER-014.md)
  _Raised 2026-08-24 reviewing the scenario 022 walkthrough, thinking ahead to more than one ward.
  Standard works and conference talks shared by every ward; ward uploads staying private; a curator
  who promotes ward submissions into the shared library, where they become locked. **The UI is
  post-v1 but one decision is not:** whether `knowledge_documents.ward_id` is nullable. Deciding it
  now costs one migration and no interface; retrofitting it means a data migration plus re-scoping
  every RLS policy on that table, with live ward rows in it. It also breaks CLAUDE.md rule 1
  (`hymns` is currently the sole ward-less table) and needs the first **app-wide** role in a model
  where RLS resolves a ward from `users.ward_id`. **Open:** copyright posture on redistributing
  conference talks to every ward — freely readable is not the same as licensed to redistribute._

- [ ] ITER-013 — Retry the passages that failed to embed → [scope](.iterate/scopes/ITER-013.md)
  _Raised 2026-08-24 from Q2 of the scenario 022 walkthrough. `ai-b` reports a partial embedding
  failure honestly — "6 passages, 5 embedded — 1 not searchable" — and then offers no way to act on
  it; the document stays permanently incomplete with Delete as the only lever. **Cheaper than it
  looks:** the failed chunk's text is already in `document_chunks.content` and only the vector is
  missing, so a retry re-embeds existing rows rather than re-uploading, re-parsing or re-chunking.
  The failure is usually a rate limit, which is exactly what a retry fixes.
  `ingestStandardWorks.ts` has the same gap and shares the pipeline, so both close together.
  **Open:** how a chunk that fails twice is reported, so the control does not become a button that
  always fails._

- [ ] ITER-012 — Show how often a talk has been suggested → [scope](.iterate/scopes/ITER-012.md)
  _Raised 2026-08-23 alongside ITER-011. Last-suggested date, plus "appeared in 8 of your last 20
  generations" once it has come up more than once — a diagnostic that the corpus is too narrow, not
  decoration. Already an idiom here: the topic library orders by staleness and `lastPrayed` does the
  same for prayers, and `talks-c`'s render-nothing-rather-than-"Never" rule applies unchanged.
  **The logging half has now SHIPPED** (ITER-011, d96b83d) — `retrieval_suggestions` is written on
  every retrieval with a `run_id` per call, because suggestion history cannot be backfilled and
  every week without the write is permanently missing from the denominator. History accumulates
  from 2026-08-24. **This scope is the display only**, it is now unblocked, and it can still wait
  indefinitely — but every week it waits is a week of history it will have to show._

- [ ] ITER-010 — Per-leader AI settings, applied when it is their turn → [scope](.iterate/scopes/ITER-010.md)
  _Raised 2026-08-23 walking scenario 020, alongside ITER-009. `ai-a` shipped ONE configuration per
  ward; the working pattern is that the bishop and both counselors rotate conducting and do not
  write alike, so drafts for a counselor's Sunday should sound like that counselor — with nothing
  to remember and nothing to press. Architectural rather than a settings-screen addition. Three
  things make it real work: "the ward's settings" becomes two layers and the merge rule is a
  product decision (`mergeRoleAccess` is the precedent for storing a delta rather than a
  replacement); the settings that apply belong to whoever conducts **the Sunday being planned**,
  not to whoever is logged in, so it must READ the conducting rotation rather than re-derive it;
  and it needs a new RLS shape — readable by the bishopric, writable only by its owner — which no
  table in this schema has yet. **Open:** can a counselor read the bishop's settings? Shared
  bishopric authority says yes, and a secretary drafting on the bishop's behalf needs it._

- [ ] ITER-009 — Name a settings version → [scope](.iterate/scopes/ITER-009.md)
  _Raised 2026-08-23 walking scenario 020. The history reads "Saved by Mark Andersen on 12 August
  2026" — a complete audit record and a poor recall tool. Six versions means six dates and no way
  to find the one that was right for thank-you notes. Wants a default name and a custom override.
  Small but not trivial: it needs a migration (`ai_settings` has no `label` column, and `ai-a`
  deliberately shipped without one), and the append-only rule means a rename is a NEW version
  rather than an UPDATE — `lib/ai/queries.ts` has no update function on purpose. **Open:** what is
  the default — a sequence, the date, or something derived from what changed? Worth doing before
  ITER-010, which will want to point at a named thing rather than a timestamp._

- [ ] ITER-008 — Sort the roster by what you are assigning → [scope](.iterate/scopes/ITER-008.md)
  _Raised 2026-08-22 reviewing the `talks-c` walkthrough. Picking somebody for a prayer should let
  you sort the roster by when they last prayed; picking a speaker, by when they last spoke — date
  first, then name, search intact. `talks-c` put the date **on screen** via the picker's new
  `annotations` prop, but the order is still household-then-name, so finding who is overdue means
  reading every row and comparing months in your head. Not prayer-specific: the same control
  belongs on speakers now and on Phase 7 visits and Phase 10 ordinances later, which is why it is
  its own item rather than a `talks-c` addendum. Three things make it real work — the annotation
  carries formatted words rather than a sortable date, `MemberPicker`'s interface is deliberately
  frozen and a sort control is a second raised addition, and "last spoke" is a new query over
  `assignment_history` with no existing equivalent to `listLastPrayed()`. The comparator itself is
  already solved: `compareTopicsByStaleness` does exactly this for topics. **Open:** does sorting
  collapse the household grouping while active?_

- [ ] ITER-007 — `calendar.manage_org_conducting` is unreachable by every role that holds it → [scope](.iterate/scopes/ITER-007.md)
  _Found walking scenario 015 step 13 on 2026-08-22. `org_president` and `org_counselor` hold the
  permission that lets a presidency set who conducts their own meeting, but not `calendar.view` —
  and the only UI exposing it sits behind `calendar.view`. Signing in as `eqpres` shows no Calendar
  nav link and "Not permitted" by direct URL, so the permission is dead in the app. Pre-existing
  since calendar-c; missed because scenario 011 was never walked and the route test calls the
  handler directly, bypassing the page gate. **The real question is narrower than "grant
  calendar.view": is `sundays.notes` bishopric-private?** If yes, the fix is an org-scoped view
  rather than a blanket grant. Three options weighed in the scope._

- [ ] ITER-006 — A rotation change does not apply to already-generated future months → [scope](.iterate/scopes/ITER-006.md)
  _Found during the scenario 015 walkthrough on 2026-08-22. Saving a rotation "effective from
  2027-11-01" leaves an already-generated November 2027 untouched — the form says saved and nothing
  moves. Not the forward-only rule working: that rule protects the PAST, and this is a failure to
  apply to the FUTURE. Pre-existing since calendar-c, but GROUP-01 sharpened it — a Sunday **type**
  change now re-resolves later Sundays behind a confirm dialog, while a **rotation** change still
  does not, and that inconsistency is not defensible to a user. Most of the machinery already
  exists (`seriesFor`, `applyConductingReshift`, the confirm gate); the real work is the larger
  blast radius, since a rotation change can rewrite many months at once and storage IS the
  override. Consider `conducting_source` as part of this rather than deferring it a third time._

- [ ] ITER-001 — Per-organization calendars and cross-organization sharing → [scope](.iterate/scopes/ITER-001.md)
  _**Refined 2026-08-22.** Every role gets a calendar view; role decides what is on it. Adds: the
  bishopric can filter organization layers off; the bishopric owns items too and some are
  bishopric-only (youth lesson planning); quorum Sunday meeting planning is a named consumer of the
  Sunday-shaped item; visit accountability is opt-in by the group and must never reach
  `visit_private_notes`. **Open:** does "only the bishopric sees sacrament meeting plans" mean view
  or manage? The music coordinator plans against the calendar and Phase 6 depends on it._
  _Reason: architectural. Adds a fourth date-bearing model to the schema, a new sharing/audience
  boundary enforced by RLS, and will realistically split into three or four plans of its own._

---

## Deferred
_Items that need testing or further exploration before scoping. Each entry should include enough context to restart the conversation in a future session._

- **Carry out a sandbox calling plan** — Once the bishopric settles on a plan in the Callings sandbox (ITER-060), start it from the sandbox and have the app walk it through in the right order per standard procedure: releases before the next call, a call extended before sustaining, released over the pulpit before the replacement is sustained, set apart, and finally "updated in LCR". When carried through, **the app records the new callings as done, ahead of LCR**, reminding leaders along the way to make the LCR updates; the gap is shown in the app until the next roster paste, and the paste then highlights any discrepancies to resolve (ITER-058 gains a note that the app's calling record may lead LCR). Also held here from the prototype: the "From the Agenda" queue, sending a scenario to the agenda (visible then to the ward clerk and executive secretary, which the user is fine with), Calling Requests as a source (P9), and auto-filing a finished plan's scenarios into a history. Long-term hope: direct church integration, where changes made here reach LCR itself. **Key considerations:** needs pipelines that do not exist yet — calling to-dos and appointments (the user expects to wake these up fairly soon), agenda work (the user is holding that off), and the conducting sheet's post-meeting confirmation (P6) for sustain/release checkpoints. **Action needed:** ITER-058 and ITER-060 shipped, plus the To Do/appointment and agenda connections, then a discovery conversation of its own.

- **Pause / resume a Zoom stream link** — Temporarily or permanently block one invitee's personal Zoom join link, and later turn it back on (GROUP-05). No Zoom API access; the web portal offers approve / deny / cancel on registrants. The app can mark someone paused in its own records, but that does not stop a URL the person already holds — only Zoom can. **Key considerations:** unknown whether a cancelled registrant can be re-approved, and if so whether their join link stays the same. **Action needed:** the user tests with one placeholder registrant in the ward's Zoom account (cancel, then try to re-approve; compare the link) before this is scoped.
- **Per-person email alerts on/off, app-wide** — Each leader chooses whether app notifications also arrive by email (SMS later, not now). Raised 2026-10-27 during the Zoom discussion (new-registration emails). Partial precedent exists: `notification_user_prefs.email_enabled` for the two music triggers, toggled on `/music`; its known limit is one row per (user, trigger), not per ward. **Key considerations:** bigger than Zoom — touches every notification trigger; where the switch lives (account settings vs. per module). **Action needed:** a discovery conversation of its own.
- [ ] ITER-032 — The date input still reads the reader's clock → [scope](.iterate/scopes/ITER-032.md)
  _Found 2026-08-30 walking scenario 050 (`050-D2`), and **deferred by the user the same day, on a
  correct reading**: "another ward in another timezone is not going to be even interacting with a
  ward's data." `c24d52b` moved the DISPLAY half of a turn-up-at time to the ward's zone and left
  the INPUT half in the reader's. With the ward on `Pacific/Honolulu` and the browser on
  `America/Denver` the card read `Fri, Jan 15, 2027, 4:30 PM` while the edit field prefilled
  `19:30`; on the create path a leader typed 19:30 and the card came back 4:30 PM — the hour on the
  card is not the hour they typed. Cause: `lib/youth/eventInstant.ts` resolves the zone from ambient
  process state (`new Date()` + `getTimezoneOffset()`) and takes no zone parameter, which was
  correct under the rule `c24d52b` reversed. **A save left untouched is idempotent** (byte-identical
  across three writes, since prefill and submit share the same wrong zone), so it is a
  wrong-number-on-screen bug, not drift. **Unreachable today:** every ward is `America/Denver`,
  `FALLBACK_WARD_TIMEZONE` is `America/Denver`, and there is no UI to change it. **What makes it
  live — and both are on the roadmap:** a Phase 11 admin screen for `wards.settings.timezone`, or
  Phase 12 multi-ward. Whoever builds either must fix this in the same change or ship a control that
  makes another screen wrong. **Do not confuse this with the rule it came from** — `c24d52b` fixed a
  bug about the SERVER having no zone (Vercel is UTC; production served this ward's own 7:30pm game
  as 2:30 AM), which is not reopened. **One piece worth doing sooner and independently:**
  `tests/lib/explicitTimeZone.test.ts` matches `Intl.DateTimeFormat` and `.toLocale*` but not
  `getTimezoneOffset`, so it guards only the read half of the round trip; widening it is cheap and
  is the only thing that stops a third instance._

---

## Completed

- [x] ITER-066 — Messages window: tabs that fit on a phone, references grouped with their links _(completed 2026-12-02, ccc83ca — GROUP-06 H1)_
- [x] ITER-065 — Drop middle names, and use goes-by everywhere in the Planner _(completed 2026-12-02, 7acb162 — GROUP-06 H2; Who's Next also searches plain first + last, defect 107-D1, in 50f62c8)_
- [x] ITER-061 — Place on Sunday from the person window on Who's Next _(completed 2026-12-02, e043785 — GROUP-06 H3; the refusal stands out in amber since 50f62c8)_
- [x] ITER-062 — Sunday fill summaries in the Planner's Sunday/month picker _(completed 2026-12-02, 50f62c8 — GROUP-06 H4: one Sunday list for all four pickers. Walked by Claude as scenario 107; the user's hands-on test is still to come, and two follow-ups are undecided: a full-width When button on a phone, initials for same-name people in a follow-up)_
- [x] ITER-052 — Public Zoom self-registration with bishopric approval _(completed 2026-11-23, 6b8006b + b1bcbbf + 3c0ccc2 — a public sign-up page reached from the programme QR code, auto-approve from the ITER-053 pool, a private status page behind a hashed token, unanimous bishopric approval with Let's talk first and Not this time, roster-matching to-dos, and emails to the registrant and the bishopric sent after the write. z3c's emails still to be seen arriving on production)_
- [x] ITER-039 — Move the app to wardleadershiptools.com and send email from it _(completed 2026-11-22, d075b8e — www and the old wlt-iota.vercel.app both 308 to the new domain with the path kept; Supabase SMTP and `RESEND_FROM_ADDRESS` send from noreply@wardleadershiptools.com, so a reset reaches any inbox and the app's own email is on. Dashboard-only)_
- [x] ITER-055 — Bishopric Visits: the ward-wide visiting effort _(completed 2026-11-20, 73749b9 — eight slices: bv1 per-organization sharing 393a98c, bv2 the sub-view machine 280b9aa, bv3 partly reached cd8823b, bv4 sweep goals and Past goals 9b1dcf8, bv5 assigning households fecc891, bv6 companions and invites 65fcc38, bv7 follow-ups and bishopric discussion 69ded73, bv8 group by street 73749b9)_
- [x] ITER-058 — The ward roster decides who holds which calling _(completed 2026-11-19, 1ee1382 — four slices: cr1 links each account to its ward list record, cr2 the Calling review, cr3 calling changes on a roster paste, cr4 invites name a person (one live link each; "No, this isn't me" cancels it and tells the sender). Follow-up backlogged as ITER-070)_
- [x] ITER-047 — The light/dark button on the top bar _(completed 2026-10-30, f40ea65 — a Sun / Moon / Monitor icon button on the chrome bar between Help and the bell, still three states; the ☰ menu lost its Appearance row; the back link shows only "←" below sm. Measured at 375px: no overflow, every control 44×44)_
- [x] ITER-057 — Who's Next selection panel hides the bottom of the list on a phone _(completed 2026-10-30, 9853e5a — the list keeps room for the floating panel, which folds to one line and is remembered per device)_
- [x] ITER-056 — Place on Sunday straight from Who's Next _(completed 2026-10-30, 9853e5a — every ticked person placed in one save and one Undo; do-not-ask and full slots skipped and named)_
- [x] ITER-048 — Fast & Testimony Sundays start with no speakers _(completed 2026-10-30, 9853e5a — a type switch adds or removes only empty slots; saved Sundays untouched)_
- [x] ITER-049 — Pray About shows open slots before you place someone _(completed 2026-10-30, 9853e5a — fill line, full warning with Add a speaker anyway, + / − slots, See the month. Scenario 096 walked by Claude; open: three cosmetic defects ("Open Open", a doubled no-slots line, a small fold glyph) and four human-eye questions)_
- [x] ITER-050 — Calls history: look back at past Sundays _(completed 2026-10-30, 9853e5a — Past Sundays view with window, sort and name search; editable for 9 days, read only after or once in the agenda history)_
- [x] ITER-053 — Zoom link pool, visit hand-out, and invitee list _(completed 2026-10-28, 5f092ff + a35db26 + d7c4ca9 — the bishopric pastes placeholder Zoom join links into a Link pool (migration 095, join_url hidden by a column grant), gives the next free one from a phone with Text it / Share / QR, and sees everyone holding one on an Invitees tab. An empty pool saves the person as waiting with a "Give ___ a Zoom link" to-do that closes itself. Scenario 095 machine checks all pass (Claude-driven); six human-eye items still to review, including Give link sitting below the fold at 375px. GROUP-05 next: ITER-052)_
- [x] ITER-051 — Zoom tile with each leader's stream remote-control button _(completed 2026-10-27, c096432 — the Zoom tile opens each leader's own stream-remote link through a redirect; the bishop and counselors paste and turn off the five positions' links on a Remote links tab, status only. Migration 094, holder-only reads, and a calling change turns stale links off. Zoom must be ticked for Buffalo Ward under Edit released modules. Open: no screen changes a counselor's number; reinstating a released calling does not work)_
- [x] ITER-045 — Sacrament Planner replaces what is behind the Sacrament tile _(completed 2026-10-24, 48806a6 + 6283a6a + 7346f4b — the bishopric's Planner runs unchanged behind the Sacrament tile on migration 093, its member list checked against the app's (all 353 names matched; household phone now goes to a man first) and its 273 records and 922 history lines imported into Buffalo Ward and verified. No pipelines connected; GROUP-02 needs re-scoping against the Planner. Open: a super admin cannot change their own calling)_
- [x] ITER-044 — Release the Sacrament tile on its own _(completed 2026-10-23, 00cb58d — "Sacrament meeting" now releases the Sacrament tile alone; Topic history, Program, Music and Calendar are their own tickboxes and Speakers & Prayers is gone (migration 092, NOT YET APPLIED). Scenario 092 walked; the hub's links to unreleased Program/Music accepted until ITER-045. GROUP-03 next: ITER-045)_
- [x] ITER-041 — Released modules per ward, and a ward you can create _(completed 2026-10-15, a234706 + 4c1e1fd — adding a ward on Stakes & Wards provisions a real ward and can give the super admin a calling there; each ward gets a super-admin-only released-modules list that narrows `can()`, bounces unreleased pages and refuses their tables (migration 091). Scenarios 090 and 091 walked; a phone-width pill overflow and an off-screen created message fixed. Slice c (onboarding Buffalo) is a runbook in the retro: deploy first. GROUP-03 next: ITER-042)_
- [x] ITER-040 — Roster import: paste the church's ward list report _(completed 2026-10-14, d20c367 — the CSV upload is replaced by a paste of the LCR ward list report, rebuilt by tab count, matched on full name + birth date, and reviewed as a checklist (new / changed / addresses / no longer listed, move-outs unticked, partial-paste guard). Migration 090 adds the member fields and `apply_roster_paste`, which never deletes. Scenario 089 walked; two small defects fixed. GROUP-03 next: ITER-041)_
- [x] ITER-038 — Music coordinator handoff and conductor approval _(completed 2026-10-04, 1bc33b9 + 4c0ce53 + b22aa82 — `ma` made the chorister and organist real fields on migration 089's `sunday_music` (SELECT-only; every write through `lib/music/`), `mb` added submit → conductor review → approve or send back with a note, reopening on any change, and `mc` made finalizing topics hand the Sunday to every music coordinator (To Do, notification, opt-in email), reopening submitted music when the topics change. Scenarios 087 and 088 walked. Not built: roster-derived chorister/organist defaults. GROUP-02 now has ITER-035 and ITER-037, both waiting on P7 Prayer Items)_
- [x] ITER-036 — Finalize hands speakers and prayers to To Do _(completed 2026-10-02, 3f4c835 + 17daa9d — `fa` replaced Send asks with **Finalize speakers** and `fb` gave prayers the same finalize on migration 088. A change of person un-finalizes and withdraws the old ask (deleted / closed / kept-and-unlinked if scheduled); a decline never un-finalizes. `fb` also made a change of who prays start the prayer over at Assigned, and fixed `listToldPrayerIds()` to count only stamped rows. Suggested next in GROUP-02: ITER-038)_
- [x] ITER-033 — A team has one schedule and a roster, not one schedule per young person _(completed 2026-08-31, df25b40 — migration 062's `activity_roster` and `activity_event_participation`, one window function (`memberIsExpectedAt`) folding the leave, the join and the closed season into one rule, and **migration 063 held back until the deploy**. Closes the `ActivityCalendar` `closed_at` leak BY CONSTRUCTION; an empty roster stays LOUD. Scenario 062 walked with **six clean judgements and no copy defect — a first for Phase 8** — and the one defect it found was fixed in BOTH places it lived)_
- [x] ITER-030 — Nobody could have gone: recording that the youth missed it _(completed 2026-08-31, df25b40 — the fourth exclusion in `carriesCoverageExpectation()` shipped in `youth-i` (6529004), which said in its own message that this item was **not** closed by it; `youth-j` moved the fact off the event onto a (youth, event) row and reshaped the control as an exception. The user confirmed that in their own words walking scenario 062: *"an exception you may record"*)_
- [x] ITER-028 — Closing out a season, and the history that outlives it _(completed 2026-08-31, 637cfbc — migration 060's nullable `closed_at`, `/youth/history/[member_id]` with the final number **recomputed against `closed_at`**, and a fully-closed young person who stays on `/youth` with a named `· Finished` pill. **REVERSES CLAUDE.md §9's "no season boundary"**; the ward-wide historical overview was CUT)_
- [x] ITER-031 — Removing an activity destroys a cascade nobody was warned about _(completed 2026-08-31, 637cfbc — `Remove` renders only at zero events and the server answers **409 naming Close**, disclosing neither the count nor any content; audit detail now records what was lost. The "unlink from the occasion" reading was NOT built — `youth-g` already ships that where it belongs)_
- [x] ITER-024 — One event, one youth, or one occasion, many youth? _(completed 2026-08-29, 43a10c9 — Option A′: an explicit stored occasion, identity only, plus `/youth/events/[id]`. **Completes ITER-020's parked event-detail half**, unblocks ITER-027, answers ITER-025's sequencing question)_
- [x] ITER-020 — The youth module needs two views it does not have _(completed 2026-08-29, 5cb14a2 — the UNBLOCKED half; the **event-detail view shipped separately in ITER-024**, 43a10c9)_
- [x] ITER-021 — "Say how it went" is offered on another organization's event _(completed 2026-08-29, 17032a9)_
- [x] ITER-022 — The follow-up form communicates by appearance alone _(completed 2026-08-29, 17032a9 — items 1 and 2; **item 3 moved to ITER-026**, not built)_
- [x] ITER-023 — A third hand-maintained copy of the notification trigger keys _(completed 2026-08-28, b2b8aab)_
- [x] ITER-019 — Stewardship: which households are even ours _(completed 2026-08-27, 10197b3)_
- [x] ITER-018 — Visit goals should be a cadence, not a dated period _(completed 2026-08-27, 8f71f90)_
- [x] ITER-004 — Speakers who are not members of the ward _(completed 2026-08-25, be4ea6e)_
- [x] ITER-011 — Choose which conference talks count as reference _(completed 2026-08-24, d96b83d)_
- [x] ITER-002 — No conductor on Sundays with no meeting, and skip them in the rotation _(completed 2026-08-22)_
- [x] ITER-003 — Ward conference Sunday type _(completed 2026-08-22)_
- [x] ITER-005 — Ward role-access overrides ignored by 25 of 62 permission checks _(completed 2026-08-22)_

---

## Cancelled

- [-] ITER-042 — Speakers & Prayers: a standalone tracker for the bishopric _(cancelled 2026-10-23: the user has other plans; its placeholder comes off the release list in ITER-044)_
