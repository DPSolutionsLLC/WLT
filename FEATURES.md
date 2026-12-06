# Ward Leadership Tools (WLT)
### Feature Specification

---

## Overview

Ward Leadership Tools (WLT) is a mobile-first web application for LDS ward leadership to coordinate, track, and manage the full scope of their responsibilities. Built for the bishopric but extended to all ward organizations, WLT replaces scattered spreadsheets, texts, and memory with a single shared platform.

Initially built for one ward, WLT is architected from the start to support adoption by other
wards — and as of **2026-09-20 that is a phase, not an aspiration**: stakes, a super admin and
ward switching are being built (P2).

**Core design principles:**
- One source of truth for all ward data (roster, calendar, assignments)
- Human oversight on all AI-generated content — nothing sent or saved without approval
- Role-based access — every user sees exactly what's relevant to their calling
- Admin responsibilities shared equally among the full bishopric
- Notifications keep everyone informed; changes are never silent
- **Never destroy what somebody wrote** — unlink and orphan, never cascade over a person's words
- **Computed, never stored** — anything the clock decides goes stale the moment nobody refreshes it
- **Refuse, and name the alternative** — a blocked action always says what to do instead

---

## Module Map

**Restructured 2026-09-20**, when the design prototype became the source of truth. The app is
organised as four sections of a tile dashboard. This table is the authoritative list of what
modules exist; the detailed sections further down describe each one.

### Meetings & Programs

| Module | Status | Detail |
|---|---|---|
| Sacrament — talks, prayers, topics | ✅ Built | Modules 3, 4 below |
| Music | ✅ Built | Module 8 |
| Conducting Sheet | 🔜 P6 | [plans/P6](plans/P6-conducting-and-calendar.md) |
| Program builder | ✅ Built | Module 7 |
| Agendas | ⚙️ Part A built | Module 12 |
| Ward Calendar | 🔜 P6 | A **full ward event calendar** — distinct from the Sunday calendar (Module 2) |

### People & Care

| Module | Status | Detail |
|---|---|---|
| Prayer Roll | 🔜 P7 | [plans/P7](plans/P7-prayer.md) |
| Prayer Items | 🔜 P7 | [plans/P7](plans/P7-prayer.md) |
| Youth Support | ✅ Built | Module 10 |
| Visits | ✅ Built | Module 9 |
| Callings sandbox | 🔜 P9 | [plans/P9](plans/P9-sandboxes-and-requests.md) |
| Ministering sandbox | 🔜 P9 | [plans/P9](plans/P9-sandboxes-and-requests.md) |
| Calling Requests | 🔜 P9 | [plans/P9](plans/P9-sandboxes-and-requests.md) |

### Tasks & Communication

| Module | Status | Detail |
|---|---|---|
| To Do | ✅ P5 | Module 18 — the spine four other modules hang off |
| My Appointments | ✅ P5 | Module 19 — visits, scheduled to-dos and youth sign-ups in one list |
| Message | 🔜 P10 | **Newly in scope 2026-09-20** |
| Zoom | 🟡 ITER-051, ITER-053, ITER-052, ITER-071 | Each leader's stream Remote control, the link pool and invitees, public sign-ups with approvals and emails, and the ward's general link with event invites are built; stream attendance is P10, with a named infrastructure risk |

### Finance & Admin

| Module | Status | Detail |
|---|---|---|
| Receipts | 🔜 P8 | [plans/P8](plans/P8-receipts-account-history.md) |
| Tithing Calculator | ✅ Built | Module 13 |
| Roster | ✅ Built | Module 1 |
| Knowledge Base & AI Settings | ✅ Built | Modules 5, 6 |
| Admin & Access Control | ⚙️ Partial | Module 15, extended by P2 |
| Notification Center | 🔜 P12 | Module 14 |
| Audit Log | 🔜 P12 | Module 16 |
| Sacrament Administration | 🔜 P11 | Module 17 |
| Account | 🔜 P8 | Profile photo, email, password |
| Handbook | 🔜 — | Chat over the handbook, on the existing AI platform |

**Retired:** ~~Goals & Reminders Tracker~~ (Module 11) — superseded by the visit-goal cadence
model. See that section below.

---

## Application Name & Branding

- **Full name:** Ward Leadership Tools
- **Abbreviation:** WLT
- **Theme:** Light and dark mode supported; user-configurable preference

---

## Tech Stack

- **Frontend:** Next.js (React), mobile-first responsive design
- **Hosting:** Vercel
- **Database & Auth:** Supabase (Postgres + Auth + Realtime + Storage)
- **Vector Search:** Supabase pgvector extension
- **AI:** Claude API (`claude-sonnet-5`)
- **PDF Generation:** Server-side (for programs and agendas)
- **Multi-unit:** All records scoped to `ward_id` from day one; wards sit under a generic
  `unit` (area / stake / ward) as of P2

---

## Organizations Supported at Launch

Each organization has its own presidency structure and optional secretary within WLT:

- Bishopric (also fulfills the Young Men presidency role in this ward)
- Elders Quorum
- Relief Society
- Young Women
- Primary
- Sunday School

Organizations are configurable entities — new orgs can be added without code changes.

---

## User Roles

### Bishopric (Bishop + 1st Counselor + 2nd Counselor)
- Full access to all modules across all organizations
- Shared admin authority — any of the three can make admin changes; the other two are notified of every change
- Final approval on sacrament plans, programs, and outgoing communications
- Access to audit log and user management

### Ward Secretary
- Manage the Sunday calendar
- Build and publish sacrament programs and meeting agendas
- Send approved messages and programs via email or native SMS
- View talk pipeline status and assignment details
- No access to visit trackers, tithing calculator, or org-internal data

### Executive Secretary
- Receive ward council agenda flag notifications from visit reports
- Manage ward council and bishopric meeting agendas
- View upcoming Sunday calendar
- No access to visit tracker details, tithing calculator, or org-internal data

### Org President (EQ, RS, YM, YW, Primary, Sunday School)
- Full access to their organization's visit tracker and goals
- Access to youth activity support (YM and YW presidents only)
- View shared visit reports from other orgs (when the bishopric has shared them with yours)
- No access to sacrament planning, tithing calculator, or other orgs' internal data

### Org Counselor
- Same as Org President within their organization

### Org Secretary
- Scheduling and coordination support within their organization
- View their org's visit tracker progress and reports
- No access to other modules

### Music Coordinator
- View upcoming Sunday calendar and assigned speaker topics
- Select hymns for each Sunday (opening, sacrament, closing)
- Log special musical numbers
- Hymn selections feed directly into the program builder

### Ward Council Member (General)
- Access to youth activity support module only
- Enter secular youth activities for youth in their organization
- View the full activity calendar
- Log attendance and post-activity notes for events they attended

### Sacrament Assignment Manager (Youth)
- Logs in via username + PIN (no email required)
- View and adjust the month's sacrament ordinance assignments
- Mark assignments message as sent
- Cannot access any other module

### Stake roles and Super Admin — added 2026-09-20 (P2)

**Stake President, Counselors and Secretary** see the wards in their own stake, as themselves —
narrower than Super Admin, with no role impersonation. They reach another ward by an explicit
**switch**, and while switched they hold no organization in that ward, so anything scoped to an
organization stays closed to them.

**Super Admin** manages the units themselves — stakes, wards, and the users across all of them —
and is the one role that spans everything. It bypasses the access matrix, so assigning it takes
more deliberate confirmation than any other role, and **the last active Super Admin can never be
deactivated**.

**Adding a ward on Stakes & Wards sets up a working ward** (2026-10-15): the ward itself, its seven
organizations (Bishopric, Elders Quorum, Relief Society, Young Men, Young Women, Primary, Sunday
School) and its notification settings — no people, because the roster comes from a paste of the
LCR ward list. **"Give me a calling here"** (ticked by default, Bishop or Counselor) gives the Super
Admin a calling in the new ward, so they can switch into it straight away. Renaming a ward on that
screen renames the ward everywhere the app shows it. A ward unit made before this, with no ward
behind it, says **"No ward set up behind this unit."**

**Released modules** (2026-10-15). On Stakes & Wards the Super Admin can give each ward a list of
the modules it has released — for example Sacrament meeting and Tithing only. Everyone else in
that ward sees only those modules: the other tiles are gone, a typed address to one goes back to
the dashboard, and a quiet line says *"More tools are on the way for {ward}."* The Super Admin
still sees and opens everything there, with a **"Hidden from this ward"** badge on each tile the ward
has not released and an **Admin view** marker in the top bar. A ward with no list has everything.
Notifications, the dashboard and your account are always on.
**Sacrament meeting** releases the Sacrament tile alone (2026-10-23): **Topic history**,
**Program**, **Music** and **Calendar** are separate tickboxes, so a ward can open them one at a
time.

**A leader who belongs to one ward never sees any of this.** No stake picker, no ward picker,
nothing — the same logic already applied to roles, one layer up.

> A calling is `role × organization × position`, not a separate role name per organization.
> "Elders Quorum President" is `org_president` in the Elders Quorum; "Bishopric 1st Counselor"
> is `counselor` in position 1. An assignment carries the **ward**, which is what lets somebody
> hold different callings in different wards.

---

## Module 1: Ward Roster

The single source of truth for all ward member data. Every module that references members draws from this roster — there are no separate lists.

### Household & Member Structure
- Members are grouped into households
- Roster can be viewed as a flat list or grouped by household
- All assignment and activity modules browse members through the household view

### Member Record
- First name, last name
- Household link
- Category: `Adult`, `Youth`, `Child`
- Gender
- Status: `Active`, `Moved Out`, `Do Not Contact`
- Phone number
- Home address
- Organization memberships (which orgs they belong to — filters roster views per org)
- Notes (bishopric-visible only)

### Roster Import & Maintenance
- Load and refresh by **pasting the LCR ward list report**: select the whole table in LCR, copy it and paste it into the import box. Columns are matched by header name in any order, and a missing required column (Preferred Name, Full Name, Birth Date, Head of House and Spouse) is named along with how to add it in LCR
- Every paste is reviewed as a **checklist** before anything is saved: new people, changed people (each field before → after), changed household addresses, and people no longer listed. Untick anything you do not want; nothing is edited in the checklist itself. No longer listed starts unticked, and ticking it marks the person `Moved Out`; nobody is ever deleted. A paste missing a large part of the ward raises a warning first
- Callings, class assignment and ministering columns are stored silently with each paste, for future modules
- **Calling changes on a paste** (ITER-058 cr3). When the pasted list disagrees with the app about a linked account's calling, the checklist lists the change, unticked. The ward list text always updates, but the app calling moves only when it is ticked. Releases are ticked one at a time. For somebody the paste leaves off, the release sits inside their "No longer listed" row: one checkbox marks them moved out and ends their calling. You cannot apply your own calling. Somebody who may import but is not in the bishopric is told changes are waiting on Admin → Users and sees none of them
- Ongoing: new members added manually; departing members marked `Moved Out` (records retained for history)
- Address data used by visit tracker map view

---

## Module 2: Sunday Calendar

### Sunday Record
- Date
- Type: `Standard`, `Fast Sunday`, `Stake Conference`, `General Conference`, `Holiday/No Meeting`, `Special`
- Notes (e.g. "High Council Visit", "Stake Youth Fireside")
- Conducting counselor (auto-populated from rotation, editable)
- Number of speaking slots (default: 3, editable)
- Slot lengths (e.g. 5-min youth, 15-min adult)

### Conducting Rotation
- Rotates: Bishop → 1st Counselor → 2nd Counselor by default
- Fully editable by any bishopric member (with notification to the other two)

### Calendar View
- Monthly view showing Sunday type, assignment pipeline status, and speaker names
- Color-coded by pipeline stage

---

## Module 3: Sacrament Talk Management

*Bishopric access only.*

### Assignment Types
Each speaking assignment is tagged to determine rotation eligibility:

| Type | Counts Toward Rotation |
|---|---|
| Sacrament Talk | ✅ Yes |
| Organizational Assignment | ❌ No |
| Returning Missionary | ❌ No |
| New Member / Convert | ❌ No |
| Youth Speaker | Separate youth rotation |
| High Council | ❌ No |

### The Topics screen — one Sunday

The Sacrament hub's **Topics** and **Talks** pills both open one Sunday's **"What still needs to happen"** screen:

- **Speakers this week** — − / + / Save. − stops at a slot with a speaker in it ("Clear one speaker slot to go lower."). If a change would cancel work, the screen says what and asks before applying it. After a save, somebody who manages the ward is offered to make the new number the default for Sundays added from then on.
- **One row per talk.** The speaker line and the topic line each open their own window and carry their own tag — *Needs speaker / Speaker selected / Ask sent / Accepted / Declined*, and *Needs topic / Topic selected* — with **Clear** beside each. Clearing or saving on a talk that has approvals first says who approved and that their approvals will be reset.
- **The speaker window** lists who to ask next — members who have never spoken first, then whoever spoke longest ago — each with "last spoke …" and any reliability flags (youth for a youth speaker). The bishopric also gets **History** beside each name: their past talks and topics, and their declined asks with the reasons. A name not on the roster can be used as typed, with an optional title, for a visiting speaker. Anybody else planning sees the list alphabetically, without speaking history.
- **Details** opens a window with the talk's slot length, approvals, contacting the speaker and comments.
- **Delete** cancels the talk (kept as a record), moves the later talks up one, and gives the Sunday one fewer speaker. Whoever asked the speaker is left to let them know. A Sunday's only talk cannot be deleted — clear it instead.
- **Finalize topics** at the bottom tells the music coordinator the day is ready; any change un-finalizes it.
- **Comments on this Sunday**, and **View the full program for this date →**.

Without talk-planning permission the screen reads the same, with nothing to press.

### Talk Assignment Pipeline

```
PLAN → REVIEW → APPROVE → REQUEST → CONFIRM → NOTIFY → SPEAK → APPRECIATE → COMPLETE
```

**PLAN** — Conducting counselor drafts speakers, topics, and prayer assignments for the month. Views reliability flags and rotation history while planning.

**REVIEW** — Plan submitted to other counselor and bishop. Comment threads open for discussion at month and assignment level. All three must approve before advancing.

**APPROVE** — Bishop's approval is the final gate. Status moves to `Planned`.

**REQUEST** — Counselor contacts each speaker personally. Logs date, who contacted, and outcome (Accepted / Declined / Pending). A decline asks **why** (Not available / Other); the reason reaches speaker history, and the slot reopens.

### Asking the speakers — from the Sacrament hub
**Finalizing the speakers** means "I've prayed about it and decided" — separately from finalizing topics and references. It is a checkmark attached to the Talks pill on the hub, and a **Finalize speakers** panel at the bottom of the Topics screen. The confirm says where the asks go (*"The 3 asks go to Peter Nakamura's To Do."*). Each speaker not yet asked becomes an **"Ask ___ to speak"** to-do on the list of whoever is **conducting** that Sunday, carrying the speaker's phone (or "No contact on file"), the Sunday, the topic and the references. A visiting speaker is asked too, marked *"Not on the roster — no contact on file"*. References do not have to be decided first: the ask card shows the talk's references as they are now, so one added later still shows. With nobody conducting, finalizing is refused with a sentence saying to choose who conducts first.
- The answer is recorded **on the to-do**: **Accepted**, or **Declined** with a reason and an optional note. There is no checkbox on an open ask, and it cannot be deleted until it is answered.
- The ask card shows the **topic and the contact details** on its face, read live from the talk, so a hallway conversation has what it needs. **Schedule this** shows them too and starts with the speaker as the person you are meeting. On **My Appointments** a scheduled ask carries the same details and its own **Accepted / Declined**, so the answer can be recorded at the meeting.
- A speaker change also clears the old speaker's decline note from the talk.
- The answer reaches the talk itself: a decline reopens the slot, clears the speaker and — for a ward member — goes into speaker history with its reason.
- An answered ask is marked done, never deleted. Its timeline says "Accepted" or "Declined — Not available".
- **Changing a speaker after finalizing un-finalizes the speakers.** The old person's ask is removed if nobody worked on it, closed with "Speaker changed" if somebody did, and **kept** (as an ordinary to-do, with its time) if an appointment was booked to ask them. Finalizing again asks only the new person — nobody already asked is asked again. A decline does **not** un-finalize.
- **Un-finalizing** removes the asks that are only on To Do (deleted if untouched, closed if worked on). An ask with an appointment booked stays.
- **Before any change that affects somebody already scheduled or already accepted** — un-finalizing, changing the speaker, or changing their topic — the screen warns first, naming them: *"You have an appointment with Maria Lopez on Sat, Sep 26, 2026, 7:00 PM to ask them to speak."* / *"Tomas Reyes has already accepted — you'll need to let them know they're no longer speaking."* The change still goes ahead if you confirm.
- **The asks follow the conductor.** Change who conducts a Sunday — by hand, or when a change of Sunday type re-shifts the rotation on later Sundays — and its open asks move to the new conductor. They get a clean copy built from the talk; the old copy closes on the old conductor's list with "Handed over to ___", keeping whatever they wrote on it, and leaves their My Appointments. If nobody is conducting, the asks stay where they are. The new copy's timeline says **"Taken over from ___"**, and the calendar's warning says in advance how many open asks will move and to whom. **A time the old conductor had set does not move with it** — nobody inherits somebody else's appointment. The new conductor's card says instead *"Peter Nakamura had this set for Sat, Sep 26, 7:00 PM with Maria Lopez"*, so they can fit it in or reach out to reschedule; the note goes once they set their own time.
- **When a Sunday's work is cancelled** — the Sunday becomes a stake conference (or anything else without a sacrament meeting), becomes Fast Sunday, or loses a speaking slot — the lost work is **released and kept as a cancelled record**, never deleted: the talks, and when the meeting itself goes, the prayers, hymn choices and musical number too. The Sunday's topics and references decisions are cleared, and it reads as empty. The calendar's warning says what will be cancelled and who will be told before you apply it. Whoever asked each person gets a **"Let ___ know it's cancelled"** to-do with a **Cancelled** marker and a **Told them** button — the asker for a talk or an asked prayer, the person making the change for a musical number, nobody for a hymn. A ward member's speaking history shows **"Cancelled · Talk"**, which never counts as having spoken or as being asked recently. If the Sunday holds a meeting again, planning starts over; unfinished "let them know" to-dos stay open.
- The Talks pill's check shows where the asks stand: "N to ask" until the speakers are finalized, **Asks sent** (gold), all accepted (green), or **N declined** (rust). It is dimmed with its reason when there is no speaker yet, or nobody conducting.

### Asking for the prayers
**Finalizing the prayers** works the same way, from a checkmark on the hub's **Prayer** pill or a **Finalize prayers** button on each Sunday of the Prayers board. Each person not yet asked becomes an **"Ask ___ to give the opening prayer"** (or closing prayer) on the conductor's To Do, with their phone and the Sunday.
- **Accepted** moves the prayer to **Confirmed** on the Prayers board. **Declined** needs no reason: the prayer is open again for somebody else.
- Moving a prayer to Confirmed on the board — because they said yes in the hallway — closes its ask as Accepted, so nobody is asked twice.
- **Choosing somebody else un-finalizes the prayers** and starts that prayer over at Assigned; finalizing again asks only the new person. The old ask is removed, closed or kept by the same rules as a speaker's. The timeline line reads *"Somebody else was chosen — this ask is no longer needed"*, for a talk or a prayer.
- Before replacing somebody who already confirmed, or who has an appointment booked to be asked, the board warns first, naming them.
- Prayer asks follow the conductor and are told about a cancellation exactly like talk asks.

**CONFIRM** — On acceptance, app generates an AI-assisted confirmation message with the topic and the scriptures chosen for that talk in References. Counselor reviews, edits, and approves before sending.

**NOTIFY** — Approved message opened via native SMS with recipient and text pre-filled. Counselor or secretary sends and marks as sent.

**SPEAK** — Day after the meeting, app sends in-app confirmation prompt to all bishopric. Any issue flagged opens a comment thread.

**APPRECIATE** — Bishopric members submit brief personal comments about each speaker, in the comment thread on that assignment. Those comments are what the thank-you is built from, and both the AI draft and the plain template draw on them. **With no comments recorded, no message is offered at all** — by this stage the speaker has usually been thanked in person, and a generic text afterwards subtracts from that rather than adding to it; the stage can still be marked done. Conducting counselor reviews, approves, and sends (or delegates to secretary).

**COMPLETE** — Thank you sent and Sunday confirmed. Assignment closed.

### Prayer Rotation
- Opening and closing prayer assignments tracked alongside talks
- Simplified pipeline: Assign → Ask → Confirm → Done
- Rotation tracked to ensure variety
- Names feed into the program builder

### Speaker Reliability Profile
Each member has an assignment history tab visible to the bishopric:
- Date, assignment type, outcome (a decline with its reason, e.g. "Declined — Not available · Talk"), cancellation notice given, counselor notes
- Pattern flags: declined 2+ times, cancelled within 1 week, not asked in 18+ months, not spoken in 2+ years
- Flags are informational only

---

## Module 4: Topic History

**There is no topic library** (decided 2026-09-29). A talk's topic is simply the words typed for it. What the ward keeps is a **history** of the topics it has used.

- **Topic history** (its own dashboard tile, and a link on the Sacrament hub, bishopric only): every topic a talk has carried, with its date and who gave it. It shows the last **6 months** by default — type another number of months and press **Show** to look further back or less far. Search by topic or speaker; sort newest first, oldest first, topic A–Z or speaker A–Z. The window and the sort are remembered. A topic already on the calendar for a future Sunday is marked **Coming up**. A cancelled talk's topic is not listed — it was never given.
- **The topic window** (on a Sunday's Topics screen): type any topic, up to 200 characters. While you type, **"Used before, most recent first"** shows similar topics from the last year of the history, plus any already planned. **Check topic** says whether anything similar has been used. **Suggest topics** asks AI for ideas that avoid the ward's recent and upcoming topics; suggestions are drafts, and nothing is saved until you press Save.

---

## Module 5: Knowledge Base

A library of reference documents that AI draws from when generating topic suggestions, scripture references, and conference talk recommendations.

### Pre-loaded at Setup
- Old Testament, New Testament, Book of Mormon, Doctrine & Covenants, Pearl of Great Price

### Additional Documents (uploaded by bishopric)
- General Conference talks (added after each conference)
- Any other reference material (ward theme documents, First Presidency letters, etc.)

### How It Works
- Documents are chunked and embedded using pgvector at upload time
- At query time, the app performs semantic search to retrieve the most relevant passages
- Only retrieved excerpts are sent to Claude — not full documents
- Suggestions cite their source (e.g. "Alma 32:21", "Elder Holland, April 2024")

### Document Management
- Upload, tag, activate/deactivate, and delete documents
- Accessible by all three bishopric members
- Tags: `Standard Works`, `General Conference`, `Other`
- A **General Conference** upload also records the speaker, the calling they held **at the time
  of the talk**, and which conference it came from. These are required for that tag and hidden
  for every other, because they are what the scoping controls below filter on.
- A conference talk missing them is badged **"Not filterable"** — no scope can narrow it, so it
  is searched every time however tightly the ward has scoped things. That is the opposite of what
  the words suggest, so the list says what it means.
- A whole conference can be loaded at once from the command line with
  `npm run knowledge:ingest-conference`, which fills the speaker and date for every talk. This is
  **human-triggered only** — there is no scheduled fetch, and nothing is downloaded from anywhere
  (see CLAUDE.md §9).

### Choosing Which Conference Talks Count as Reference

Five volumes of scripture need no management. A hundred and fifty conference talks do, and
activating them one at a time is not a lever anybody would use.

The bishopric sets a scope **once** and every suggestion from then on respects it, with nothing
further to press:

- **How far back to look** — a single choice: no limit, or the last 2, 5, or 10 years.
- **Callings** — checkboxes. **None ticked means no restriction**, and the panel says so; an empty
  checkbox group that silently means "everything" is a trap.
- **Saved filters** — filters the ward taught the app in its own words (below), ticked on and off.

Everything narrows **together**: a ticked filter applies on top of the callings and the period,
not instead of them.

Under the three controls sits the sentence that makes the whole feature honest:

> Currently scoped to 47 of 152 conference talks. The standard works are always included.

**The standard works are never filtered.** A recency setting narrows conference talks and nothing
else — scripture, stake letters and anything untagged are always searched. That sentence is the
only place a person can see it, and it is the difference between a bishopric that trusts the panel
and one that quietly wonders whether it broke their suggestions.

A scope matching **no** talks is a legitimate choice, not an error. The panel says what will
happen: suggestions fall back to the standard works alone.

### Teaching It a Filter

Type what you are after in plain words — *"talks by President Nelson"*, *"anything from the last
five years"* — and the app works out a filter, **shows you the sentence it produced**, and saves
nothing until you accept it. The phrase you typed is kept alongside the filter, because six months
later it is the only thing that explains what the filter is for.

Two things it will refuse, and both refusals teach rather than block:

- **A subject** — *"talks about the temple"*. Searching by subject is what already happens on
  every single search. A filter would narrow nothing and mislead.
- **Anything it cannot turn into a speaker, a calling, or a period.**

Saved filters are created and deleted, never edited: editing one would silently change what every
past suggestion meant.

### Trying a Search

The retrieval tester shows exactly what the AI receives. By default it searches **using the ward's
scope**, which is the honest preview; untick that to search everything, which is more useful while
deciding what the scope should be.

---

## Module 6: AI Settings & Behavior Configuration

*Accessible by all three bishopric members.*

A plain-English configuration panel defining how Claude behaves throughout the app. Settings are assembled into a system prompt prepended to every API call.

### Configuration Sections
- **Tone & Voice** — how messages should feel
- **Doctrinal Emphasis** — priorities and guardrails
- **Scripture Preferences** — canon priority, quantity, relevance notes
- **Conference Talk Preferences** — recency, quantity, knowledge base priority.
  **This is guidance to the AI about what to prefer among the talks it was given.** Which talks
  are searchable in the first place is set separately, in the Knowledge Base (Module 5) — the two
  are different things, and each screen says so.
- **Topic Generation Preferences** — standing guidance for topic suggestions
- **Ward Context** — demographic and cultural context for the ward
- **Thank You Message Preferences** — style and length guidance

### Preview & Test Panel
Bishop or counselor can run a test prompt to see how current settings affect AI output before going live.

### Settings History
Each save creates a timestamped snapshot. Any prior version can be restored.

---

## Module 7: Sacrament Program Builder

Once speakers, prayers, and hymns are finalized for a Sunday, the app generates the sacrament meeting program as a PDF.

### Program Layout
Based on the standard bifold format (Buffalo Ward template):
- **Cover (outside right):** Church name, ward name, configurable image (e.g. temple silhouette), date
- **Meeting Order (inside right):** Full meeting order with all roles and hymn numbers
- **Leadership Contacts (inside left):** Auto-populated from ward settings; updates when callings change (with confirmation prompt before any auto-update propagates)
- **Back Panel (outside left):** Missionary information and announcements

### Meeting Order Fields
| Field | Source |
|---|---|
| Date | Sunday calendar |
| Presiding | Bishop by default; editable per Sunday |
| Conducting | Conducting rotation |
| Organist | Music coordinator or manual entry |
| Chorister | Music coordinator or manual entry |
| Opening Hymn | Music coordinator selection |
| Invocation | Prayer assignment |
| Ward/Stake Business | Free text (secretary) |
| Sacrament Hymn | Music coordinator selection |
| Special notes | Free text (e.g. "Under direction of Stake Presidency") |
| Musical Number | Music coordinator (if applicable) |
| Closing Hymn | Music coordinator selection |
| Benediction | Prayer assignment |
| Announcements | Free text (secretary) |

### AI-Assisted Program Editing
- Secretary or bishopric member can make program modifications through a conversational AI interface
- User describes the change in plain English; AI updates the program draft accordingly
- All changes visible in the draft before finalizing

### Approval & Distribution
1. Secretary (or bishopric) finalizes the draft
2. PDF sent in-app to bishopric for approval
3. Once approved, secretary sends PDF by email to ward distribution list and librarian
4. Bishopric can complete this entire process if secretary is unavailable

### Public Program Link
- The ward has a persistent public URL — no login required to view. The slug belongs to the **ward**, not to a Sunday: it always shows the most recent program that has been distributed
- **Distribution is what publishes a program**, not approval (`program-c`). An approved program the bishopric has signed off and not yet sent is not yet the congregation's, so the public page shows nothing until it goes out
- Reopening a distributed program as a draft takes the public page **dark** until it is approved and distributed again, rather than showing a version somebody is midway through changing. It does not update in place — the earlier wording said it did, and that was never how the status machine worked (`lib/program/queries.ts`)
- A QR code linking to this URL is embedded in the printed program PDF
- Members without a physical program, visitors, or anyone following along digitally can scan or use a previously shared link
- Design is clean and mobile-optimized

### Template Configuration (Admin)
- Ward name, image, fonts, and layout configurable in ward settings
- Default template matches Buffalo Ward bifold format

---

## Module 8: Music Coordination

### Music Coordinator Capabilities
- View upcoming Sundays and assigned speaker topics
- Search the pre-loaded hymn database (all standard hymns with numbers and titles)
- Receive AI-suggested hymns based on the week's assigned topics
- Select or override suggestions
- Log special musical numbers (performer, piece title)
- Choose the chorister and organist — somebody on the roster, or a typed name
- All selections feed into the program builder

### Being Told the Topics Are Ready
- When the bishopric finalizes a Sunday's topics, every music coordinator gets "Choose the music
  for …" on their To Do, with the topics in its notes
- If the topics change after the music was submitted, the music goes back to draft with a "topics
  changed" banner; when the topics are finalized again the coordinator gets "Topics changed —
  check the music for …"
- A coordinator can tick **Email me when topics are ready or the music is sent back** on the Music
  page; the To Do item is there either way
- Whoever finalizes sees one line saying who was told, or why nobody was

### Submitting the Music for Review
- Once a Sunday's topics are finalized and its music is complete (three hymns, a chorister, an
  organist, and the musical number if there is one), the coordinator **submits** it
- The conductor gets "Review the music for …" on their To Do; any member of the bishopric
  **approves** it or **sends it back with a note** — never somebody who submitted it themselves
- Sending it back reopens the coordinator's "Choose the music" to-do with the note on it
- Any change after submitting or approving returns the music to draft, with a banner saying why,
  and the conductor's review to-do closes
- Each Sunday's card shows how much is picked and where the music stands: Draft, Pending approval,
  Approved or Sent back
- The programme is never blocked: it shows a quiet "Music not approved yet" line until it is

### AI Hymn Suggestions
- Based on topic(s) assigned for that Sunday
- Pulls from knowledge base where relevant
- Suggestions shown with a one-line note explaining the connection to the topic
- Music coordinator can accept, modify, or ignore suggestions

---

## Module 9: Visit Tracker

Available to all organizations. Each org manages its own visit goals and logs independently. The bishopric can see all orgs' data; org members see only their own, plus any organization the bishopric has shared with theirs.

### Visit Goal Configuration
- Each org sets its own visit goal: **"visit every household once every X"**, where X is an amount
  and a unit — days, weeks, months or years
- **A goal has no start and end date.** Progress is measured from *each household's own last
  completed visit*, not from a shared period. There is no period boundary, so a household never
  reads "visited" above a count that says otherwise
- A **warning window** says how far ahead of a household's due date it starts reading
  *Approaching*. It must be shorter than the cadence
- An optional **deadline** — "we would like to have got round everybody by Christmas" — is shown
  on the dashboard and changes no number
- **Goals are editable in place.** Changing your mind is an edit, not a second goal stacked on the
  first
- **A particular family can be given its own cadence**, per organization. The same household can be
  on a 3-month cadence for the Elders Quorum and a 12-month one for the Relief Society at the same
  time. Set from the dashboard row, under the same permission as the goal itself
- Bishopric: bishop or either counselor can configure any organization's
- Other orgs: org president or counselors can configure their own. An org **secretary** can see the
  goal and cannot change it

### Household Visit Records
- Date, visit type (`In-Home Visit`), conducted by, shared notes, private notes
- **Shared notes** — visible to the organization, the bishopric, and organizations the bishopric shares them with
- **Private notes** — visible only to the individual who wrote them, always

### Flagging for Ward Council
- Any visit entry can be flagged for ward council discussion
- Flag sends a notification to the executive secretary with a one-line agenda item: "[Org] — [Family Name] — requested for ward council discussion"
- Executive secretary adds it to the next ward council agenda

### Progress Dashboard
- The Visits page has tabs — **Households**, **Feed**, and for the bishopric **My visits**,
  **All orgs**, **Past goals** and **Sharing** — and reopens on the tab and sort you left it on
- All orgs shows each household's last done visit by any organization and, when somebody has
  tried since, **Last attempted** with the date — an attempt, a call, or a visit that still needs
  another
- Households is one card per household, in priority order (or sorted by name, last visited, last
  attempted, due date or conducted by), with small **Contact**, **Log visit** and **Cadence** buttons; the
  visit goal, which households are ours, and appointments each open in their own window and
  follow the organization selected
- **Group by street.** A switch above the household list groups the cards under each street, A to Z,
  with "No street on file" last; the chosen sort still orders each street. The street is read from
  the address with its house number and unit dropped, so "15 Maple St" and "22 Maple Street Apt 3"
  are one street — but a misspelling is its own street, never a guess. The page remembers the
  switch, and while it is on the bishopric's **Assign** window is grouped the same way, each street
  with **Choose unassigned**
- **A priority scale, not a set of buckets.** Every household reads one of four bands — `Never
  visited`, `Overdue`, `Approaching`, `On track` — together with how far through its own interval
  it is, so a family at 95% and one at 10% no longer look the same. No cell reads "Visited"
- `Never visited` outranks `Overdue`: a family nobody has ever been to is a different problem from
  one visited thirteen months ago
- **Attempts are a mark beside the band, not a band.** A household somebody has knocked on three
  times reads *Attempted ×3* alongside whatever its urgency is — the reason no longer displaces
  the position
- **Visited, but still needs a visit.** Recording a visit has three answers: *Visited*, *Visited —
  still needs a visit* (with a reason: someone wasn't home, spouse absent, asked us to come back,
  other) and *Attempted*. A visit that still needs another does **not** reset the household's
  clock; the card says "Partly reached Oct 25 — spouse absent" beside the band until a full visit
  is recorded
- **Contact** on each card opens the household's phone numbers as links that dial, a way to log a
  call that did not connect (no answer, left a message, couldn't leave a message) and a way on to
  scheduling an appointment. A phone call is only ever an attempt — a done visit is in person
- Map view (optional toggle): households plotted with color-coded pins by band
- **A goal is one of two kinds.** *Visit every household once* (a sweep) has a start date and a
  finish line: the banner reads "4 of 10 done · 2 partly reached · 4 not yet", and each card says
  *Done*, *Partly reached* or *Not yet*. Only visits on or after the start count, and a household
  once done stays done for that sweep. *Keep visiting on a schedule* is the cadence goal below
- **One active goal per organization.** A goal is ended as *Completed* or *Set aside* and is never
  deleted: the bishopric's **Past goals** tab lists every ended goal with its dates and its numbers
  as of the day it ended
- The **Bishopric** is one of the organizations on the Households tab, measured from the
  bishopric's own visits
- **The bishopric divides its households among the bishop and the two counselors.** On the
  Bishopric's Households tab, **Assign** picks households and who will visit them; each card then
  says who holds it, and the banner adds each person's share — "Bishop 3 of 12 · 1st Counselor 2 of 9
  · 2nd Counselor 4 of 10". Moving a household somebody else holds says so first, and names any visit
  they already scheduled (it stays on their appointments). Assigning needs an active goal
- Each assignment puts **Visit the ___ family** on that person's **To Do**, with no checkbox: a
  finished bishopric visit closes it, and so do reassigning, unassigning or ending the goal, each with
  a line saying why. A visit that still needs another keeps it open and adds the reason. Each member's
  **My visits** tab lists only the households given to them
- **Booking a visit can bring companions.** A leader with an account is **invited** and accepts or
  declines; a member of the ward or somebody typed by name is just noted on the visit. Invites wait at
  the top of **My Appointments** and above the tabs on **Visits**, and a notification is saved for the
  bell (which shows nothing until the notifications screen is built). An accepted visit
  joins the companion's My Appointments; a declined one disappears from their screens, and the person
  who booked it sees "can't come" beside the name. Companions are listed leaders first, then everyone
  else, each A to Z. **Schedule** on a *Visit the ___ family* to-do books the visit itself, so it shows
  once on My Appointments; the window stays open to say whether the invites went out. The to-do names
  the soonest booked visit (and how many more), and reads Upcoming, Do today or Overdue from it. A
  second visit can be booked for the same family after the card asks "Book another visit?" — the first
  one stays. Times are the ward's clock
- **Sending a visit onward** (the bishopric only). On a visit under Recent visits, **Add a follow-up**
  puts a to-do on a bishopric member's To Do (yourself by default, with an optional due date), reading
  "From a visit to the ___ family"; it is an ordinary to-do once given. **Discuss in bishopric
  meeting** puts one line — "Visit — ___ family — to discuss", never the report — under **Visits to
  discuss** on the next **bishopric** agenda: straight onto an upcoming draft if there is one,
  otherwise onto the next one somebody creates. No agenda is made for it, a ward council agenda never
  carries it, and publishing the agenda marks the visit discussed. **Don't discuss** takes it back off;
  **Discuss again** raises it once more
- The banner states the goal **in words** first — "Every household, every year. Warning 2 months
  ahead." — then the four counts, then the percentage on track. The numbers are read against their
  own definition rather than against an assumption

### Households a Ward Has Been Asked Not to Contact
- A household can be marked **do not contact** from the roster
- It stays on the roster and stays **visible on the visit dashboard**, plainly marked, with its
  visit history intact — the record of what happened before the decision is what the next
  presidency needs
- It is counted in **nothing**: no numerator, no denominator. The dashboard says so out loud rather
  than letting the total quietly shrink

### Sharing Visits Between Organizations
- Each organization's visits are its own by default
- The bishopric decides, organization by organization, who else may see them — e.g. let the Elders
  Quorum see the Bishopric's visits — on the Visits page
- Sharing lets other leaders READ visits, goals and progress; never edit them, and never a private note
- The bishopric always sees every organization's visits
- The "Every organization at once" view is the bishopric's
- (The old ward-wide switch now covers youth follow-ups only)

### Return & Report Feed
- Tile-based feed of all visit reports
- Each tile shows: org, household/individual, date, who visited, one-line preview of shared note
- Unread tiles visually distinct from read tiles
- Tapping a tile opens the full report and marks it as read
- "Next Unread" button navigates through the unread queue
- Flag icon bookmarks a report for future reference
- "Mark All as Read" option
- Read/unread and flag state are per-user

### Future: Org Discussion Threads
- Data model built to support org-level and ward council discussion threads at launch
- No UI exposed in v1 — framework only, to be activated in a future iteration

---

## Module 10: Youth Activity Support

A tool for tracking secular youth activities (school sports, performances, academic events, community activities) and ensuring someone from the bishopric or ward council shows up to support the youth.

### Youth Activity Profiles
Each youth can have multiple activity profiles:
- Youth (linked from roster), activity/org name, school/organization, activity type, season/schedule, notes, linked calendar

### Calendar Import
- ICS/iCal file upload
- Google Calendar URL sync
- Manual event entry
- Events tagged as `Home`, `Away`, or `TBD` based on location data (editable)

### Coverage Model
- **Home events** — priority for in-person support; bishopric assigns or anyone self-adds as attendee; flagged as uncovered if within 7 days with no one assigned
- **Away events** — awareness only; surfaced in a weekly Monday digest: *"This week: Jake is in Billings for a basketball tournament (Fri–Sat)."*

### Post-Activity Follow-Up
- Attendees prompted after event to confirm attendance and log a brief pastoral note
- Shared notes visible to all bishopric; private notes visible only to the author
- Flag option sends agenda item to executive secretary (same as visit tracker)

### Reporting
- Same return and report feed model as visit tracker
- Tile-based, tap to read, auto-mark read, next unread navigation, flag for later

---

## Module 11: ~~Goals & Reminders Tracker~~ — RETIRED 2026-09-20

**Superseded by the visit-goal cadence model in Module 9.** It was built in Foundation as
"ministering and visit goals" (migration 010); Phase 7 and ITER-018 then built the same idea
properly, and nobody removed the first one.

| | Goals (retired) | Visit goals |
|---|---|---|
| Cadence | whole months only | amount + unit (day/week/month/year) |
| Status | a **stored** column refreshed by a job that never ran | four bands computed on read, plus a fraction |
| Measured from | a dated period | each household's own last completed visit |

The dated-period model produced a row reading "✓ Visited" directly above a banner counting it as
unvisited — both numbers correct, disagreeing, at the start of every period. The prototype has no
Goals module at all, and the user confirmed the intent was always for goals to live inside
Visits.

**Retired in P4's visits slice.** One capability genuinely goes away and should be confirmed
rather than assumed unwanted: goals could target a **member, org or ad-hoc group**, where visit
goals are per-organization only.

The original examples this module existed for — *each quorum presidency speaks once per year, a
youth speaker twice per quarter, no member goes two years without being asked* — are **speaker
rotation**, not visiting, and they are served by Module 3's rotation and speaker history.

---

## Module 12: Meeting Agenda Builder

### Supported Meeting Types
- **Bishopric Meeting** — weekly (configurable)
- **Ward Council** — every other week (configurable)

### Agenda Template Structure
Standing sections (configurable per meeting type):
- Opening / Prayer
- Approval of previous minutes
- Flagged ward council items (auto-populated from visit tracker and youth activity flags)
- Org reports
- Action items (carried forward from previous meeting until marked complete)
- New business
- Closing / Prayer

### Building & Publishing
- Secretary (or bishopric) fills in agenda items for each meeting
- Action items from prior meetings carry forward automatically
- Secretary publishes when ready — triggers email PDF distribution
- Bishopric can build and publish agendas if secretary is unavailable

### Email Distribution
- Each user opts in by default; unsubscribe link in every email
- Admin (any bishopric member) can re-enable a user's subscription
- Scheduled send: PDF emailed at a configured time the day/night before the meeting
- Recipients can also access the agenda in-app at any time

---

## Module 13: Tithing Calculator

*Bishopric access only. Session-based — no data persists beyond the current day.*

A counting worksheet for use during tithing counting sessions. Not a record-keeping tool — official records are maintained in the church's system (MLS/LCR).

### Session Flow
1. One person enters all submissions; second person verifies the summary totals
2. Each envelope is entered as a separate submission with an auto-incremented entry number
3. Entry number can be written on the corresponding slip for traceability

### Entry Form
- **Checks:** repeating rows of check number + amount
- **Bills:** quantity entry per denomination ($100, $50, $20, $10, $5, $2, $1)
- **Coins:** quantity entry per denomination (dollar, half dollar, quarter, dime, nickel, penny)
- Live subtotals shown per section; grand total shown at bottom

### Session Summary
Running totals across all submissions:
- Count of every denomination
- Check total, cash total, coin total, grand total

### Controls
- Save Entry, Edit Entry, Delete Entry
- Clear Current Entry (with confirmation)
- Clear All Entries (with confirmation and warning) — this discards the shared worksheet,
  including entries someone else typed
- Auto-clear 48 hours after the first entry of a worksheet is saved. Later entries do not
  extend the window

### On the Phone
While the calculator is open and on screen, the phone's screen stays on. It goes back to
sleeping normally when you leave the calculator or switch apps. Phones that cannot do this
behave as before.

### One Shared Worksheet
The bishopric shares a single in-progress count per ward — there is no per-person worksheet.
Entries appear live on every open device, so one person can enter submissions while a second
verifies the totals on their own phone. The count survives a refresh, a logout, and a move to
another device; it ends only when someone clears it or the 48 hours run out.

---

## Module 14: Notification Center

### In-App Only
All notifications are in-app. No email or SMS sent by the app except agenda PDFs and approved program/message distributions.

### Notification Management (Admin)
- Any bishopric member can access the notification management page
- Lists all notification triggers with current recipient configuration
- Toggle any notification on/off globally
- Adjust default recipients per trigger

### User-Level Control
- Each user can opt themselves out of any individual notification
- Opt-out is personal — does not affect other users of the same role
- Admin can re-enable a user's subscription to any notification

---

## Module 15: Admin & Settings

All admin capabilities are shared equally by the bishop and both counselors. Any admin change notifies the other two with a description of what changed and who changed it.

### Ward Settings
- Ward name, meeting times, template image, program layout preferences
- Conducting rotation order and current month
- Organization list (add/configure orgs)
- Meeting schedule configuration (bishopric meeting frequency, ward council frequency)
- Agenda email send time

### User Management
- View all users, roles, and organizations
- **Invite a person on the ward list** (ITER-058 cr4). Pick the person; the app names the calling
  their ward list record gives them (there is no role to choose) and refuses somebody with no calling
  it recognises or who already has a linked account. The person opens the link, reads *You're invited
  as {name}, {calling}*, ticks **Yes, this is me**, and their account lands with that calling, already
  linked. **No, this isn't me** asks once, then cancels the link and tells whoever sent it.
  Each person has one live link: reopening their invite window shows the link still waiting, and
  **Create new invite link** replaces it. If their calling
  changed to one the app does not recognise before they register, the link says so and asks for a
  new invite
- **Callings with no linked account** (cr4). A collapsed list on Admin → Users of everybody the ward
  list gives a calling whose record no account is linked to, each with **Invite**, or *Invited — not
  registered yet* or *Said this invite wasn't them* with **Invite again**. When an existing account has that person's roster email the
  row says the account may be them, to be linked on its row, and offers no invite
- Deactivate accounts (never your own). **Roles are no longer set here** (ITER-058 cr2): see the
  Calling review below
- Re-enable notification subscriptions
- **Link each account to its person on the ward list** (ITER-058). An account whose login email is
  on exactly one person's ward-list record is asked **"Is this you?"** on its dashboard; anyone else
  presses **Ask the bishopric to link me** and waits. On Admin → Users, requests wait at the top and
  each row says whether the account is linked; a bishopric member links, declines or unlinks with a
  ward-list picker. **Nobody can link their own account** except by confirming their own email
  match. Linking alone changes nobody's calling (from cr2 on, the ward list decides it after review)
- **Calling review** (ITER-058 cr2). Above the user list, for every linked account where the ward
  list and the app disagree: *Aaron Pike: from 1st Counselor to 2nd Counselor*, a calling to give, a
  release (moved out, or no calling the app recognises), or a calling that cannot be applied here.
  **Nothing changes until it is ticked**; releases are ticked one at a time. Each row says what it
  set aside and which LCR titles were not recognised. You cannot apply your own calling. Each row on
  the list shows where its calling came from: *From the ward list*, *Set by hand*, or *Overridden —
  differs from the ward list*
- **Override a calling** — the super admin only. The override is marked and comes back on every
  Calling review until it is cleared
- Somebody whose only calling is released sees a plain page — *You no longer hold a calling in
  {ward}* — with Sign out

### Role Access Summary Page
- Visual table of all roles and their module access
- Editable in-app by any bishopric member
- Changes notify the other two bishopric members

### Notification Management
- See Module 14

### Leadership Contacts
- Maintained in ward settings; auto-populates the sacrament program
- When a contact changes, a confirmation prompt asks whether to update the program template

### Missionary Information
- Names and addresses of current missionaries (displayed in program back panel)
- Maintained in ward settings

---

## Module 16: Audit Log

Visible to all three bishopric members.

- Timestamped record of every significant action taken in the app
- Fields: user, date/time, action description, module affected
- Filterable by user, date range, and module
- Login and logout events included
- Read-only — cannot be edited or deleted

---

## Module 17: Sacrament Administration

A tool for the assigned youth (priest or teacher quorum member) to manage and distribute sacrament ordinance assignments for each Sunday of the month. Bishopric retains oversight and approval authority.

*Note: The Young Men presidency is fulfilled by the bishopric in this ward. YM is not a separate organization.*

### Access
| Role | Capabilities |
|---|---|
| Bishop / Counselor | Configure rotation patterns, manage youth roster pool, view all assignments, receive notifications |
| Assigned Youth Manager | View and adjust monthly assignments, mark message as sent |
| Public (no login) | View current assignments via public link |

### Youth Account Authentication
Youth accounts use **username + PIN** instead of email + password:
- Username assigned by bishopric admin (e.g. first initial + last name)
- PIN is a 6 digit code set at account creation. (Originally specified as 4–6. Supabase Auth
  enforces a six-character minimum on the password-update call, so a shorter PIN could be
  created but never reset — and a reset is the only way to unblock a locked-out youth. Six
  digits is also the default iPhone passcode length, so it is a familiar shape.)
- No email required — account created entirely by bishopric admin
- PIN resets handled by bishopric admin directly (no email flow)
- Email field is optional on youth accounts

### Assignment Manager Role
- One youth is designated as the active assignment manager at a time
- Designation is open-ended — stays assigned until the bishopric manually changes it
- Bishop or counselor can rotate this responsibility to a different youth at any time
- The designated youth logs in and manages assignments for their active period

### What Gets Assigned Each Sunday
Three rotating assignment types:

| Assignment | Pool | Rule |
|---|---|---|
| Bread blessing | Priests only | Always a different priest than water blessing |
| Water blessing | Priests only | Always a different priest than bread blessing |
| Setup & takedown | Teachers (configurable) | Assigned as a pair |
| Bread provider | Configurable youth pool | Rotated separately |

### Rotation Pattern Configuration (Bishopric)
- Bishop or counselor defines the rotation pool for each assignment type by filtering the youth roster and selecting eligible members
- A rotation order is established (can be alphabetical, by age, or manually ordered)
- The pattern auto-generates a full month of assignments based on the configured order
- Special overrides can be inserted for any Sunday without disrupting the overall rotation (e.g. a newly baptized adult given an opportunity to bless)
- Pattern changes and overrides require no approval flow — bishopric makes them directly

### Assignment Manager Workflow
1. Manager logs in with username + PIN
2. Views the auto-generated month of assignments
3. Makes any needed adjustments (swaps, overrides for unavailability, special circumstances)
4. Sends a message to the youth group via native SMS handoff — message includes the public assignments link
5. Taps "Message sent" to confirm in the app
6. Bishopric notified: *"Sacrament assignments message sent by [Name]"*

### Deadline Reminder
- Bishopric configures a send-by deadline (e.g. "by Thursday, two weeks before the first Sunday")
- If no "message sent" confirmation is logged by the deadline, bishopric receives an in-app alert: *"Sacrament assignments have not been sent yet — follow up with [Manager Name]"*

### Public Assignments Page
- A persistent, publicly accessible URL generated per ward
- No login required — anyone with the link can view
- Always displays the **current** assignments — any edits made in the app are reflected immediately
- Eliminates confusion from multiple versions being texted around
- When assignments change, manager sends a new text noting what was updated; recipients tap any link they have (old or new) and see the latest version

### Public Program Page
- The sacrament meeting program also has a persistent public URL
- Displays the most recently **distributed** program — see Public Program Link above for why distribution rather than approval is the gate
- Editing it again means reopening it as a draft, which takes the page dark until it is re-approved and re-distributed
- A QR code linking to this URL is printed on the physical program
- Visitors, members without a physical program, or anyone who wants to follow along digitally can scan or use a previously shared link
- Both the assignments page and the program page share the same public-facing design — clean, mobile-optimized, no login prompt

### Bishopric Visibility
- Bishopric can view all current and past assignments
- Can see who the active assignment manager is and when they last logged in
- Receives notifications for: message sent confirmation, missed deadline alert
- Can make direct edits to assignments at any time (overriding the manager's view)

---

## Modules 18–29: From the Prototype

Twelve modules the design prototype added. Each is summarised here in plain language; the
build detail lives in its phase file, and the design rationale in
[plans/prototype/build-notes-raw.md](plans/prototype/build-notes-raw.md).

---

## Module 18: To Do

A general-purpose task list that agenda assignments and speaker asks feed into — never two
mechanisms. Separate *do* date and *due* date. Optional steps, with progress always **computed**
from steps done over total; zero steps behaves as a plain item and adding the first one makes it
a project with no mode switch. One combined timeline where automatic step lines and the owner's
own notes interleave by time.

**Two-key completion with agendas:** the agenda item is removed immediately regardless — never
waiting on a leader — but a linked todo is *flagged* for review rather than silently deleted.
Assigning someone an agenda item creates their todo; unassigning deletes it only if untouched.

**Private to its owner.** Nobody but the owner can read a to-do — not the bishopric, and not
whoever assigned it; an assigner sees only the review flag on their own agenda item. And a leader
can add to-dos only to their **own** list: someone else's work arrives only through a source that
owns the assignment (an agenda item, a speaker ask, a Zoom referral), never typed onto their list
directly.

*Status: built in P5 — the list, steps and timeline (p5-a), the agenda link and two-key
completion (p5-b), and "Schedule this" (p5-c), which gives a to-do a day and time on the ward's
clock and, optionally, the member it is with. The agenda's assignee **picker** is P4's Agendas
slice — until then an item is linked to a person only through the API; see
[plans/todo-and-my-appointments.md](plans/todo-and-my-appointments.md).*

---

## Module 19: My Appointments

One chronological list of everything a leader has personally committed to — confirmed visit
appointments, scheduled todos, and youth events they signed up for. Past items collapse behind a
toggle rather than disappearing. Cancel and unschedule work inline.

A meeting invite is addressed to a **role**, so a calling changing hands carries the invitation
with it; deferring an invite moves it from one role's list to another's, whoever initiates it.

*Status: built in P5 (p5-c) for the three sources that exist today — visit appointments you
booked, to-dos you scheduled, and youth events you signed up for. Times read on the ward's clock.
The list is grouped by day, with every other day shaded; each day collapses, and Expand all /
Collapse all sit at the top. An item stays with its day until the day is over — greyed once its
time has passed — and then moves behind "Show past" rather than disappearing. Cancelled items are
left off. The page reopens exactly as you left it, on any device. Meeting invites and the soft conflict check arrive with the Ward
Calendar (P6), as a fourth source in the same list. Google Calendar is shown as a disabled card:
connecting one needs Google sign-in, which the app does not have.*

---

## Module 20: Conducting Sheet

The run-of-show for a meeting, read-only while it is happening. Invocation, benediction and each
speaker are individually placeable anywhere in the sequence — a real sacrament meeting does not
cluster prayers together, so a section you can only reorder *within* cannot represent one.

Values are pulled live from the modules that own them (hymns from Music, speakers from Sacrament),
never copied. Text size reflows in four steps for reading from the stand. After the meeting's
computed end time passes, a confirmation prompt appears for any callings announced that day.

---

## Module 21: Ward Calendar

One central calendar for the whole ward — **not** one per organization, because separate
calendars mean a youth activity and a ward event can double-book the same room with nobody able
to see it. Events carry multiple organization tags, so a shared activity appears for both without
being duplicated.

Any leader creates events; only the creator edits or deletes theirs, while everyone else can
attach a note. Ward Secretary and Admin get a separate, narrower authority: putting an event on
an agenda or the program, not editing someone else's event.

Room reservation with soft same-day conflict notices — informational, never blocking. Recurring
series keep a history of their own pattern, so changing "every Wednesday" to "every Thursday"
leaves past dates resolving correctly and can be scheduled weeks ahead. A stable public link
always shows what is actually coming up.

---

## Module 22: Prayer Roll

A rolling list of who the ward is praying for, in three tiers. **Stewardship** and **visitor**
entries carry a name and a description of what they are facing, are attributed to whoever added
them, and can be renewed. **Quiet** entries are a name only, fall off silently after two weeks,
and are submitted anonymously by default with an optional private note.

Nothing survives expiry — there is no history surface — **except private notes**, which persist
so they resurface if the person comes back onto the roll. On an agenda, quiet names drop into
their own compact group: acknowledged together, not read one by one.

---

## Module 23: Prayer Items

Council-scoped and commitment-centric, distinct from the people-centric roll. An item is either
**linked** to an agenda item — in which case it has no separate resolve action anywhere, because
it reads the agenda item's own status — or **personal**, added directly.

Per-user private notes on either kind, never shared with the council.

---

## Module 24: Callings Sandbox

A scenario tool for working through calling changes before anything is real: propose a move, see
the vacancy it creates, fill that, and watch the chain. Branch a scenario to compare whole plans
side by side. Everything is an event log replayed over the real roster — nothing touches live
data until a decision is made.

A queue of callings and people raised in bishopric meeting feeds it directly.

**Built (ITER-060, plans/calling-sandbox.md).** The **Callings** tile opens it for the bishop and his
counselors only, and each has their own sandbox that nobody else can read. It starts from the real
ward: every active member with the callings LCR had at the last roster paste, plus the standard ward
callings so vacant ones show. **Step 1** picks starting points — callings to fill, people whose next
calling is known, and pairs already decided. The sandbox then shows two pools (vacant callings and
members without a calling) and the moves so far; filling a calling ripples (a new bishop releases his
counselors). Any move can be cut — discarding what followed, or saving the whole timeline as a branch
first — and saved branches nest in a **Scenarios** browser. A finished scenario is finalized and
locked until unlocked. Someone who holds two callings keeps both when given a third. A move naming
someone who has since moved out stays in the scenario, struck through, until it is changed or cut.
The sandbox saves itself and survives a reload. A bishopric member can **send a copy** of a scenario to
one of the other two: it arrives under **Sent to you**, and **Add to my scenarios** makes it a branch
of their own to change freely — the sender's original never changes. The notification says only who
sent it, never which callings or people it is about. **Nothing in it changes a real calling, the
roster or any other module.** Not built yet: the agenda queue above, sending a scenario to the agenda, and
carrying a plan out.

---

## Module 25: Ministering Sandbox

The same scenario mechanism applied to ministering assignments, for the Relief Society, Elders
Quorum and bishopric. The ward's export only records "who ministers to me", so the reverse view —
who a companionship is responsible for — is compiled, with any unresolvable name flagged rather
than dropped.

**Separate from the Visit Tracker**, which is a quorum's own goal to reach every household, not
the formal ministering program.

---

## Module 26: Calling Requests

How an organization asks the bishopric to fill or release a calling. A fill request can name a
suggested person — non-binding — or describe a calling that does not exist yet. A release request
is strictly about the release; wanting it refilled spins off a separate linked request, so each
resolves on its own.

The pipeline runs submitted → under review → decision pending the organization's acknowledgement
→ awaiting the meeting → resolved, with resolution happening through the Conducting Sheet's
post-meeting confirmation rather than a mechanism of its own.

---

## Module 27: Message

Group messaging between callings. **Groups hold roles, never people** — when a calling changes
hands the new person picks up the conversation and nothing is re-created. Each message keeps the
name of whoever actually sent it, recorded at the time, so history stays true.

Whether a new member sees prior history is set per group. Everyone sees a plain notice that a
group is not private once a calling changes hands. Joining, leaving and removal are posted into
the conversation itself rather than happening silently, and anyone in a group can remove anyone,
including themselves.

---

## Module 28: Zoom Stream Attendance

For wards streaming sacrament meeting: a recipient list, self-service opt-out, and a record of
who attended which stream. Opting out never deletes anyone. A manual entry can later be merged
with a roster member without losing attendance history. Correcting someone's contact details
raises an alert that the ward's own records are stale.

Detects one login being watched from several places at once. A viewer can request a missionary
visit from an unauthenticated link, and the request shows who spoke on the dates they actually
watched.

**Much of this module depends on infrastructure that does not exist yet** — see Out of Scope.

### Remote control — built (ITER-051)

The ward's stream is run from a separate remote-control app, and each leader has their own link
into it. The **Zoom** tile opens on one large **Remote control** button that opens the reader's own
link in a new tab. Five positions have one: the bishop, the 1st and 2nd counselors, the ward clerk
and the executive secretary. Anyone else with the tile sees "Your calling has no stream remote."

The bishop and counselors also see a **Remote links** tab listing the five positions, who holds
each, and the link's state. They paste or replace a link in a small window, and can **Turn off** a
link straight away (a lost phone, a leaked link). **A pasted link is never shown again** — not to
the bishopric, not to anyone but the leader it belongs to.

A link belongs to the **position, held by that person**. Releasing someone, changing their role, or
swapping the counselors' numbers turns the link off at once; the row then reads "Needs a new link"
until a fresh one is pasted. Nobody is notified — the tab says so. Every set, replace and turn-off
is in the audit log, without the link.

### Handing a person their link — Text it, Share, Email it, QR (ITER-053)

A text cannot hide a link, so **Text it** is two texts: a greeting, then the link **on its own**,
which most phones show as a tidy preview card. **Share** passes the link separately from the
greeting for the same reason. **Email it** sends the person an email from the app with a **Watch
sacrament meeting** button and the link behind it; it is off, with a sentence, when there is no
email address on file or the app's email is not set up. Every message points straight at Zoom, so
moving the app to a new domain changes none of them. Under every **Show QR code** a **Download PNG**
saves a print-quality image named after the person (ITER-067).

### The ward's general link — built (ITER-071)

Besides each person's own link, the ward keeps one **general link**: Zoom's own registration page,
made to be passed around. Any member of the bishopric saves, changes or turns it off in the
**General link** section of the Invitees tab, and the other two are told in the app. While one is
saved, **Give a Zoom link** asks first: *Their own link* or *The ward's general link*.

The general link can go to **a person** (from the roster or a typed name, with a phone or email
used to send it and not kept), to **an event** such as the Primary program, or to **nobody named**.
It has the same Text it, Share, Email it and Show QR code buttons. For an event, Show QR code comes
first, and a ready-made message — "Scan to watch the Primary Program on Zoom…" — sits in a box to
edit and **Copy** for a printed invite. An event always uses the general link, never a person's own,
because a personal link can be dropped when a second person uses it.

Every hand-out is listed under **General link shared**, newest first, ten at a time: who it was for,
which buttons were pressed ("Texted · Showed QR code" — the app cannot see whether a text was really
sent), who did it and when. A share made on a link that has since been changed says **Earlier link**.
A share is never deleted; **Fix who for** corrects who it was for. Only the bishopric sees this
section — not the ward clerk or the executive secretary.

### Sign-ups — built (ITER-052)

A **public page**, reached by a QR code or a shared link, where anyone can ask for a link to watch
the stream. They give their name, phone, an optional email, say whether they are a member of the
ward, and answer a few questions the ward chooses (by default: "Would you welcome a visit from the
missionaries?" for non-members, and — only if they say **Yes** — "What's your address?", which they
must then answer). A question can be a **follow-up** like this to any yes/no question, so a detail is
asked only of the people it is needed from. They land on their own **private status page** — keep it, add it
to the home screen — which shows "waiting", their personal **Join the stream** link once approved,
or a kind "we weren't able to give you a link right now" with no reason. **Share with a friend**
shares the sign-up page with their referral code, never their own link.

With **Approve automatically** on, the link appears at once from the same pool the bishopric hands
out on visits. A phone number seen before, or more than ten automatic approvals in a day, is held
for a person instead, and more than forty sign-ups in a day are turned away until tomorrow. An empty
pool still approves the person, and every member of the bishopric gets "Give ___ a Zoom link".

The **Sign-ups** tab on Zoom lists the requests — waiting first, then recent — with each person's
answers, who referred them, and flags such as "Same phone as an earlier request". The bishopric
opens or closes the page and chooses how sign-ups are approved in **Settings**, where the link and a
printable QR code live. The bishopric, the ward clerk and the executive secretary edit the
**Questions** (turned off, never deleted).

With **approvals on**, a request waits until **every serving member of the bishopric** approves it.
Each card says who has approved, who wants to talk first, and who is still waited on; the last
approval gives the person their link. **Let's talk first** shows only on the card. **Not this time**
declines on one member's word, with an optional private note only the bishopric can read; the person
sees the kind sentence and may sign up again. If a member of the bishopric is released while a
request waits on them, **Finish approval** approves it. A person who says they are a member of the
ward puts **Match ___ to the roster** on each bishopric member's To Do; matching them on the card
closes every copy. The clerk and executive secretary see the same cards without the buttons.

**Emails.** A person who gave an address is emailed when their request arrives (with their status
page), when they are approved (their own join link, or "your link is on its way" if the pool is
empty), and when they are declined (the same kind sentence, no reason). Every serving member of the
bishopric is emailed about each request that needs their approval, and — if **Email the bishopric**
is on in Settings — about each one approved automatically. That email names the person and nothing
else: no phone, no email, no answers. An email that cannot be sent never undoes the sign-up or the
decision; the card says so, and the person's status page has it either way.

---

## Module 29: Receipts & Account

**Receipts** — a lean intake and audit trail for ward expenses: submitted, entered by a clerk,
reconciled. No reimbursement tracking and no budget maths; it never replaces LCR. Photographing
a receipt produces a draft the submitter checks and corrects. A reconciliation session can be
shared with a helper by link, giving them that one session and nothing else.

**Account** — a leader's own profile photo, email address and password.

**Handbook** — ask a question and get an answer grounded in the handbook, on the AI platform
Module 5 already provides.

---

## Out of Scope

- Two-way SMS tracking or delivery receipts
- LCR API integration — the ward list paste and manual entry only, until the church offers one
- Google Calendar sync — one-way ICS import only
- Public-facing member portal beyond the existing public pages and the single-purpose token
  links (receipts join, Zoom opt-out, Zoom referral, program, agenda guest, recurring series)
- Area- and district-level admin **screens** — P2 builds the data shape that anticipates them,
  and nothing more

### Three guardrails lifted 2026-09-20

These were out of scope for v1 and are now phases. Recorded here because the reversal matters
more than the absence did:

| Was out of scope | Now |
|---|---|
| Multi-ward UI — "data model supports it; interface does not" | **P2** — stakes, super admin, ward switching |
| Org discussion threads and ward council messaging — "data model built; UI deferred" | **P10** — Message |
| Email/push notifications beyond agenda and program PDFs | **P10** — Zoom distribution, and **P12**'s scheduler |

**Zoom keeps a named risk.** Most of its value needs infrastructure that does not exist — Zoom
OAuth, a webhook receiver, a scheduled job, email sending, and an OBS agent on a dedicated
machine. The recipient list, opt-out, referral and concurrency detection are real without any of
it; the rest is a separate infrastructure decision.
