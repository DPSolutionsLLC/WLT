// MUST STAY IN STEP WITH THE `users.role` AND `invites.role` CHECK CONSTRAINTS — one list, three
// copies, all free to disagree (the `notification-trigger-drift` shape). Migration 002 defines
// the CHECK twice and its own comment warns about it; migration 065 widened both, and
// tests/lib/permissions.test.ts reads 065 from disk and asserts the lists match.
//
// The last five landed in migration 065. THREE stake values, not the prototype's four, because
// `users.counselor_position` already collapses a 1st and 2nd counselor exactly as it does for the
// bishopric. A stake role is assigned through `unit_assignments`, never through a ward's invite
// form — see INVITABLE_ROLES below.
export const ROLES = [
  "bishop",
  "counselor",
  "ward_secretary",
  "executive_secretary",
  "org_president",
  "org_counselor",
  "org_secretary",
  "music_coordinator",
  "ward_council_member",
  "sacrament_manager",
  "stake_president",
  "stake_counselor",
  "stake_secretary",
  "super_admin",
  "resource_center_specialist",
] as const;
export type Role = (typeof ROLES)[number];

// Every role name a user will ever see. Kept beside ROLES so a role added there fails to
// compile until someone decides what to call it on screen.
export const ROLE_LABELS: Record<Role, string> = {
  bishop: "Bishop",
  counselor: "Counselor",
  ward_secretary: "Ward Secretary",
  executive_secretary: "Executive Secretary",
  org_president: "Organization President",
  org_counselor: "Organization Counselor",
  org_secretary: "Organization Secretary",
  music_coordinator: "Music Coordinator",
  ward_council_member: "Ward Council Member",
  sacrament_manager: "Sacrament Manager",
  stake_president: "Stake President",
  stake_counselor: "Stake Counselor",
  stake_secretary: "Stake Secretary",
  super_admin: "Super Admin",
  resource_center_specialist: "Resource Center Specialist",
};

// ---------------------------------------------------------------------------
// THE ORGANIZATION HALF OF A CALLING'S NAME
// ---------------------------------------------------------------------------
//
// ROLE_LABELS alone says "Organization President", which the walk of scenario 066 found too vague
// to be useful and the user confirmed on 2026-09-21: a calling in an organization must NAME the
// organization. "Relief Society President", not "Organization President".
//
// It matters more under the calling model than it did before. Somebody may hold an org calling in
// one ward and a different calling in another, so the chrome line is what tells them which of
// their callings is active — and "Organization President" answers that question only halfway.
//
// A FULL Record, with explicit nulls, rather than a Partial. That is ROLE_LABELS' own rule one
// line up ("a role added there fails to compile until someone decides what to call it on screen")
// and `role-access-overrides`' rule about letting the compiler enumerate: a new org-scoped role
// must force a decision here rather than silently inheriting the generic label.
export const ORG_SCOPED_ROLE_SUFFIXES: Record<Role, string | null> = {
  bishop: null,
  counselor: null,
  ward_secretary: null,
  executive_secretary: null,
  org_president: "President",
  org_counselor: "Counselor",
  org_secretary: "Secretary",
  music_coordinator: null,
  ward_council_member: null,
  sacrament_manager: null,
  stake_president: null,
  stake_counselor: null,
  stake_secretary: null,
  super_admin: null,
  resource_center_specialist: null,
};

// What this session's calling is CALLED on screen.
//
// Falls back to the plain role label whenever the organization is unknown — a calling with no
// organization (a bishop, a ward secretary), or one whose organization name could not be read.
// A failed read must degrade to "Organization President" rather than to a blank or a raw id: the
// generic label is worse than the specific one and better than nothing, and the header is chrome
// on every page in the app.
export function describeCalling(role: Role, organizationName: string | null): string {
  const suffix = ORG_SCOPED_ROLE_SUFFIXES[role];
  if (suffix === null || !organizationName) return ROLE_LABELS[role];
  return `${organizationName} ${suffix}`;
}

// Roles a WARD may hand out — an emailed invite, and the admin user list's role dropdown. This is
// deliberately NARROWER than ROLES, and each exclusion has its own reason:
//
//   sacrament_manager — a youth account authenticated by username and PIN with no email at all,
//     so it is created by its own flow in auth-c rather than by an invite link.
//
//   the three stake roles — a stake officer's authority comes from a `unit_assignments` row over
//     a unit, not from a ward's invite form. A ward that could invite a stake president would be
//     granting authority over itself that it does not own.
//
//   super_admin — it bypasses the access matrix entirely (CLAUDE.md §7), so it must never be a
//     value in an ordinary dropdown. lib/validation/adminUser.ts filters it out of the role-change
//     schema for the same reason, and lib/auth/adminUsers.ts guards the last one. Assignment gets
//     its own explicit path, with friction, in proto-d.
//
// resource_center_specialist stays invitable: it is an ordinary ward-scoped calling that simply
// has no module to reach yet.
const NON_INVITABLE_ROLES: readonly Role[] = [
  "sacrament_manager",
  "stake_president",
  "stake_counselor",
  "stake_secretary",
  "super_admin",
];

export const INVITABLE_ROLES: readonly Role[] = ROLES.filter(
  (role) => !NON_INVITABLE_ROLES.includes(role),
);

// ---------------------------------------------------------------------------
// The unit hierarchy
// ---------------------------------------------------------------------------
//
// `units` is area | stake | ward with a parent reference (migration 065). The type covers three
// levels because real church structure also has missions and districts as stake-equivalents and
// how far up this goes is genuinely uncertain — BUILD NO AREA OR DISTRICT SCREENS. The shape
// anticipates them; nothing else does.

export const UNIT_TYPES = ["area", "stake", "ward"] as const;
export type UnitType = (typeof UNIT_TYPES)[number];

// One row of `units` (migration 065a). It lives here rather than in lib/units/queries.ts because
// BOTH the read path and the service-role write path in lib/units/writeUnit.ts need it, and
// queries.ts imports the server client — which a service-role module cannot import without
// dragging next/headers in behind it.
export type Unit = {
  id: string;
  type: UnitType;
  parentId: string | null;
  // The REAL church-assigned number, never an app-invented id. Null until a human knows it.
  unitNumber: string | null;
  name: string;
};

// The roles a `unit_assignments` row may carry. NOT the same list as the stake values in ROLES:
// `super_admin` is assignable over every unit (unit_id null) and is not a stake officer, and the
// `unit_assignments_scope` CHECK in migration 065 is what makes the two shapes unrepresentable
// the wrong way round.
export const UNIT_ASSIGNMENT_ROLES = [
  "stake_president",
  "stake_counselor",
  "stake_secretary",
  "super_admin",
] as const;
export type UnitAssignmentRole = (typeof UNIT_ASSIGNMENT_ROLES)[number];

// The stake officers, without super_admin. Read-only across the stake — see
// STAKE_OFFICER_PERMISSIONS in lib/auth/permissions.ts for why.
export const STAKE_ROLES = [
  "stake_president",
  "stake_counselor",
  "stake_secretary",
] as const;
export type StakeRole = (typeof STAKE_ROLES)[number];

// ---------------------------------------------------------------------------
// Access requests (migration 073)
// ---------------------------------------------------------------------------
//
// A ward asking for a permission its roles do not hold by default, and somebody else answering.
// An approval writes an ordinary add-delta into `wards.settings.role_access` — this is the
// conversation, not a second permission engine.

export const ACCESS_REQUEST_STATUSES = [
  "pending",
  "approved_ward",
  "approved_app_wide",
  "denied",
] as const;
export type AccessRequestStatus = (typeof ACCESS_REQUEST_STATUSES)[number];

// The two approvals are separate statuses rather than one `approved` plus a flag, because they
// are two different acts with two very different blast radii — one ward, or every ward in the
// app — and the audit trail must never be ambiguous about which one happened.
export const ACCESS_REQUEST_STATUS_LABELS: Record<AccessRequestStatus, string> = {
  pending: "Waiting for a decision",
  approved_ward: "Approved for your ward",
  approved_app_wide: "Approved for every ward",
  denied: "Not approved",
};

// THE WORDS THE REQUESTER READS. Kept beside the labels rather than in a page file because both
// admin screens are client components, and a "use client" component importing a constant out of
// a route or a lib module with a server dependency pulls next/headers into the browser bundle —
// which only `npm run build` catches (youth-b, youth-c).
//
// A DENIAL MUST READ AS A DECISION SOMEBODY MADE, not as the app refusing. The prototype shipped
// this flow without outcome visibility at all and caught the gap itself; a denial nobody can read
// teaches leaders that asking does nothing.
export const ACCESS_REQUEST_STATUS_DESCRIPTIONS: Record<AccessRequestStatus, string> = {
  pending: "Nobody has answered this yet.",
  approved_ward: "This is now turned on for your ward.",
  approved_app_wide:
    "This was approved for every ward. It stays off for yours until you turn it on.",
  denied: "Someone reviewed this and decided against it. Their note is below.",
};

// The prototype's three levels. `F` and `Q` are the only ones its own matrix ever uses; `R`
// exists in its vocabulary and is never used anywhere (decisions.md §2.3), so it is accepted and
// means nothing yet. WLT's own view/manage split already covers what `R` would express.
export const ACCESS_LEVELS = ["F", "R", "Q"] as const;
export type AccessLevel = (typeof ACCESS_LEVELS)[number];

export const ACCESS_LEVEL_LABELS: Record<AccessLevel, string> = {
  F: "Full",
  R: "Read only",
  Q: "Their own organization only",
};

export type AccessRequest = {
  id: string;
  wardId: string;
  requestedBy: string | null;
  role: Role;
  // An ACCESS_MODULES key (lib/access/accessModules.ts), NOT a permission. With `level` it expands
  // to the permissions an approval writes — which is what stops a grant arriving inert.
  module: string;
  level: AccessLevel;
  reason: string;
  status: AccessRequestStatus;
  decidedBy: string | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
};

// THE RELEASED-MODULE KEYS (ITER-041, migration 091) — the values `ward_release_settings` may
// hold. Here beside ROLES because it is an enum the harness and the app both compile; what each
// module CONTAINS (permissions, routes, tables, labels) is lib/access/releasedModules.ts, which
// checks at load that it describes exactly these keys.
export const RELEASED_MODULE_KEYS = [
  "sacrament",
  "topic_history",
  "program",
  "music",
  "calendar",
  "agendas",
  "roster",
  "visits",
  "youth",
  "tithing",
  "personal_tools",
  "knowledge",
  "ai_settings",
  "admin",
  "sacrament_ordinances",
  "zoom",
  "calling_sandbox",
] as const;
export type ReleasedModuleKey = (typeof RELEASED_MODULE_KEYS)[number];

// The five positions that hold a stream remote-control link (ITER-051, migration 094). The order is
// the order the Remote links tab lists them.
export const REMOTE_LINK_POSITIONS = [
  "bishop",
  "counselor_1",
  "counselor_2",
  "ward_clerk",
  "executive_secretary",
] as const;
export type RemoteLinkPosition = (typeof REMOTE_LINK_POSITIONS)[number];

// How a person came to hold a Zoom join link (ITER-053, ITER-052). Mirrors the CHECK on
// zoom_invitees.source, which migration 096d widened; the two move together.
export const ZOOM_INVITEE_SOURCES = ["visit", "self_registration"] as const;
export type ZoomInviteeSource = (typeof ZOOM_INVITEE_SOURCES)[number];

// A public Zoom sign-up (ITER-052, migration 096e). Each list mirrors a CHECK on the table.
export const ZOOM_REGISTRATION_STATUSES = ["pending", "approved", "declined"] as const;
export type ZoomRegistrationStatus = (typeof ZOOM_REGISTRATION_STATUSES)[number];

// Why a request was held rather than approved automatically (plan P7).
export const ZOOM_REGISTRATION_HELD_REASONS = ["approvals_on", "daily_limit", "same_phone"] as const;
export type ZoomRegistrationHeldReason = (typeof ZOOM_REGISTRATION_HELD_REASONS)[number];

export const ZOOM_REGISTRATION_QUESTION_KINDS = ["yes_no", "short_text"] as const;
export type ZoomRegistrationQuestionKind = (typeof ZOOM_REGISTRATION_QUESTION_KINDS)[number];

export const ZOOM_REGISTRATION_QUESTION_AUDIENCES = ["everyone", "members", "non_members"] as const;
export type ZoomRegistrationQuestionAudience =
  (typeof ZOOM_REGISTRATION_QUESTION_AUDIENCES)[number];

// The ward's general Zoom link (ITER-071, migration 109). Each list mirrors a CHECK on
// zoom_general_link_shares; the two move together. A method is a send button pressed, not proof
// that anything was sent (D3).
export const ZOOM_GENERAL_LINK_SHARE_METHODS = ["text", "share", "email", "qr", "download", "copy"] as const;
export type ZoomGeneralLinkShareMethod = (typeof ZOOM_GENERAL_LINK_SHARE_METHODS)[number];

export const ZOOM_GENERAL_LINK_RECIPIENT_KINDS = ["nobody", "person", "event"] as const;
export type ZoomGeneralLinkRecipientKind = (typeof ZOOM_GENERAL_LINK_RECIPIENT_KINDS)[number];

export const ORGANIZATION_TYPES = [
  "bishopric",
  "elders_quorum",
  "relief_society",
  "young_men",
  "young_women",
  "primary",
  "sunday_school",
  "other",
] as const;
export type OrganizationType = (typeof ORGANIZATION_TYPES)[number];

// The tone scale behind the --tone-* tokens in app/globals.css, where the contrast ratios for both
// themes are recorded. Named for the HUE rather than for a meaning, because the same scale labels
// organizations here and will label activity kinds in Phase 8 — a tone carries no semantics of its
// own, unlike --success or --warning.
export const CONTEXT_TONES = [
  "slate",
  "blue",
  "violet",
  "magenta",
  "teal",
  "amber",
  "rose",
] as const;
export type ContextTone = (typeof CONTEXT_TONES)[number];

// Assigned by organization TYPE, so the Relief Society is the same colour on every screen in the
// app rather than taking whatever hue the set on screen happened to leave free. A Record rather
// than a lookup with a fallback, for the same reason ROLE_LABELS is one: an organization type
// added later must be given a tone deliberately instead of silently rendering as the default.
//
// `bishopric` and `other` share slate, and that is deliberate: neither is an organization whose
// work fills a report feed. A bishopric-authored visit carries `org_id = null` and reads
// "Bishopric" (lib/visits/reportTiles.ts), and `other` is the catch-all. The chip always carries
// the name, so two contexts sharing a hue is a smaller cost than a seventh hue nobody can tell
// from the sixth.
export const ORGANIZATION_TYPE_TONES: Record<OrganizationType, ContextTone> = {
  bishopric: "slate",
  elders_quorum: "blue",
  relief_society: "violet",
  young_men: "teal",
  young_women: "magenta",
  primary: "amber",
  sunday_school: "rose",
  other: "slate",
};

export const PIPELINE_STAGES = [
  "plan",
  "review",
  "approve",
  "request",
  "confirm",
  "notify",
  "speak",
  "appreciate",
  "complete",
] as const;
export type PipelineStage = (typeof PIPELINE_STAGES)[number];

// Beside PIPELINE_STAGES for the same reason ROLE_LABELS sits beside ROLES: a stage added there
// fails to compile until somebody decides what it is called on screen. The matching colour tokens
// are --stage-<name> in app/globals.css and use these same nine keys.
export const PIPELINE_STAGE_LABELS: Record<PipelineStage, string> = {
  plan: "Planning",
  review: "In Review",
  approve: "Approved",
  request: "Requested",
  confirm: "Confirmed",
  notify: "Notified",
  speak: "Speaking",
  appreciate: "Appreciation",
  complete: "Complete",
};

export const THEME_PREFERENCES = ["light", "dark", "system"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export const MEMBER_CATEGORIES = ["adult", "youth", "child"] as const;
export type MemberCategory = (typeof MEMBER_CATEGORIES)[number];

export const MEMBER_GENDERS = ["male", "female"] as const;
export type MemberGender = (typeof MEMBER_GENDERS)[number];

export const MEMBER_STATUSES = ["active", "moved_out", "do_not_contact"] as const;
export type MemberStatus = (typeof MEMBER_STATUSES)[number];

export const ROSTER_VIEW_MODES = ["household", "list"] as const;
export type RosterViewMode = (typeof ROSTER_VIEW_MODES)[number];

export const SUNDAY_TYPES = [
  "standard",
  "fast_sunday",
  "stake_conference",
  "general_conference",
  "holiday",
  "ward_conference",
  "special",
] as const;
export type SundayType = (typeof SUNDAY_TYPES)[number];

// A Record, not a lookup with a fallback, for the same reason ROLE_LABELS is one: a type added
// to SUNDAY_TYPES fails to compile until somebody decides what it is called on screen.
export const SUNDAY_TYPE_LABELS: Record<SundayType, string> = {
  standard: "Standard",
  fast_sunday: "Fast Sunday",
  stake_conference: "Stake Conference",
  general_conference: "General Conference",
  holiday: "Holiday",
  ward_conference: "Ward Conference",
  special: "Special",
};

// A Sunday of one of these types cannot BE Fast Sunday, so Fast Sunday moves past it. That is
// the ONLY question this list answers. It used to answer a second one — "does this Sunday hold a
// sacrament meeting" — because the two sets happened to coincide; NO_MEETING_SUNDAY_TYPES below
// now owns that question, and neither list may be read for the other's meaning.
//
// `ward_conference` is the type that proved the split was needed: it is the first type that
// cannot be Fast Sunday while still holding an ordinary sacrament meeting, with a conductor,
// speakers and organization meetings. Adding it to a list that meant both things would have
// cancelled its meeting.
//
// `special` is deliberately absent: a special meeting still holds a fast and testimony meeting
// unless somebody says otherwise. 03-calendar.md §Step 2 defines the set.
export const FAST_SUNDAY_DISPLACING_TYPES: readonly SundayType[] = [
  "stake_conference",
  "general_conference",
  "holiday",
  "ward_conference",
];

// A Sunday of one of these types holds NO sacrament meeting at all: no conductor, no speakers,
// no organization meetings, and it costs nobody a turn in the rotation.
//
// `holiday` is absent on purpose. A ward that marks Christmas Sunday as a holiday still meets,
// often with a shortened or music-focused service — it simply cannot be Fast Sunday. Treating
// `holiday` as a cancelled meeting warned bishoprics that their speakers were being orphaned
// when nothing of the sort was happening.
//
// `ward_conference` is absent for the same kind of reason: it holds a completely normal meeting
// and is only barred from being Fast Sunday.
export const NO_MEETING_SUNDAY_TYPES: readonly SundayType[] = [
  "stake_conference",
  "general_conference",
];

// The predicate call sites read. Prefer it over the array everywhere except a filter that
// genuinely needs the list itself — a named question is harder to point at the wrong list than
// an `includes` call is.
export function holdsSacramentMeeting(type: SundayType): boolean {
  return !NO_MEETING_SUNDAY_TYPES.includes(type);
}

export const ROTATION_POSITIONS = [1, 2, 3] as const;
export type RotationPosition = (typeof ROTATION_POSITIONS)[number];

// How fast a rotation advances. 03-calendar.md Step 3 describes the weekly cycle, which is the
// default and what every existing ward runs; monthly hands over at the month boundary, one
// person taking every Sunday in a month.
export const ROTATION_CADENCES = ["weekly", "monthly"] as const;
export type RotationCadence = (typeof ROTATION_CADENCES)[number];

// Sentences, not the words "Weekly" and "Monthly". This is the control most likely to be set
// wrong by somebody who has not read a plan, and "Monthly" alone does not distinguish "one
// person per month" from "the rotation restarts monthly".
export const ROTATION_CADENCE_LABELS: Record<RotationCadence, string> = {
  weekly: "A different person each Sunday",
  monthly: "One person for the whole month",
};

// The organization types that hold a presidency and may therefore run their own conducting
// rotation. `bishopric` is absent because its rotation IS the sacrament-meeting one, keyed by a
// NULL org_id (migration 024, Part 2); `other` is absent because it has no presidency to rotate.
export const ROTATION_ELIGIBLE_ORG_TYPES: readonly OrganizationType[] =
  ORGANIZATION_TYPES.filter((type) => type !== "bishopric" && type !== "other");

export const TOPIC_CATEGORIES = [
  "doctrinal",
  "scriptural",
  "conference_talk",
  "seasonal",
  "custom",
] as const;
export type TopicCategory = (typeof TOPIC_CATEGORIES)[number];

export const TOPIC_SOURCES = ["ai_generated", "manual", "library"] as const;
export type TopicSource = (typeof TOPIC_SOURCES)[number];

export const TOPIC_STATUSES = ["active", "archived"] as const;
export type TopicStatus = (typeof TOPIC_STATUSES)[number];

// A Record rather than a lookup with a fallback, for the same reason ROLE_LABELS is one: a
// category added to TOPIC_CATEGORIES must not silently render as its snake_case column value.
export const TOPIC_CATEGORY_LABELS: Record<TopicCategory, string> = {
  doctrinal: "Doctrinal",
  scriptural: "Scriptural",
  conference_talk: "Conference talk",
  seasonal: "Seasonal",
  custom: "Custom",
};

// The AI accept/reject queue (migration 028). A candidate is a PROPOSAL: it is not a topic, it
// is not in the topic library, and nothing moves it there but an explicit accept by a person
// (CLAUDE.md rule 3). Phase 5 writes `pending` rows here and never touches `topics` at all.
export const TOPIC_CANDIDATE_STATUSES = ["pending", "accepted", "rejected"] as const;
export type TopicCandidateStatus = (typeof TOPIC_CANDIDATE_STATUSES)[number];

export const ASSIGNMENT_TYPES = [
  "sacrament_talk",
  "organizational",
  "returning_missionary",
  "new_member",
  "youth_speaker",
  "high_council",
  "other",
] as const;
export type AssignmentType = (typeof ASSIGNMENT_TYPES)[number];

// A Record rather than a lookup with a fallback, for the same reason PIPELINE_STAGE_LABELS is
// one: a type added to ASSIGNMENT_TYPES must not render as its own snake_case key.
//
// Moved here from AssignmentModal when talks-d's speaker history became a second reader
// (conventions.md §Components: a thing used by two modules moves, it is not copied).
export const ASSIGNMENT_TYPE_LABELS: Record<AssignmentType, string> = {
  sacrament_talk: "Sacrament talk",
  organizational: "Organizational",
  returning_missionary: "Returning missionary",
  new_member: "New member",
  youth_speaker: "Youth speaker",
  high_council: "High council",
  other: "Other",
};

// Whether an assignment TYPE counts toward the ward's member speaking rotation
// (04-talks-pipeline.md §Step 2). A Record rather than a lookup with a fallback, for the same
// reason ROLE_LABELS is one: a type added to ASSIGNMENT_TYPES must not silently default to
// counting.
//
// This is NOT a "cancelled" flag. A cancelled or reverted assignment is excluded by its STAGE,
// never by this record. Reusing it to mean "cancelled" would be a bug nobody could see.
export const COUNTS_TOWARD_ROTATION: Record<AssignmentType, boolean> = {
  sacrament_talk: true,
  organizational: false,
  returning_missionary: false,
  new_member: false,
  youth_speaker: false,
  high_council: false,
  other: false,
};

// The one stage that means the talk actually happened. Every speaker-history and "who has
// spoken recently" query filters on it (04-talks-pipeline.md §Step 2, rule 1). Filtering on a
// row's mere existence instead counts a talk that was never given, quietly suppresses that
// member from the rotation for months, and produces no symptom until somebody asks why a
// family has not been asked to speak in a year.
export const COMPLETED_STAGE: PipelineStage = "complete";

// Who is speaking in a slot. `external` is ITER-004 — a visiting stake leader or a missionary
// reporting home, who is not on the ward roster. `empty` is a real state, not a missing one: an
// assignment at stage `plan` has no speaker yet, and a decline or a calendar revert returns a
// filled one to exactly that.
export const SPEAKER_KINDS = ["member", "external", "empty"] as const;
export type SpeakerKind = (typeof SPEAKER_KINDS)[number];

export const MAX_EXTERNAL_SPEAKER_NAME = 120;
export const MAX_EXTERNAL_SPEAKER_TITLE = 60;

// A talk's topic is the words typed for it (migration 086's CHECK holds the same number).
export const MAX_TOPIC_TITLE = 200;

export const REQUEST_OUTCOMES = ["accepted", "declined", "pending"] as const;
export type RequestOutcome = (typeof REQUEST_OUTCOMES)[number];

export const ASSIGNMENT_HISTORY_OUTCOMES = [
  "accepted",
  "declined",
  "cancelled",
  "completed",
] as const;
export type AssignmentHistoryOutcome =
  (typeof ASSIGNMENT_HISTORY_OUTCOMES)[number];

export const COMMENT_LEVELS = ["month", "assignment"] as const;
export type CommentLevel = (typeof COMMENT_LEVELS)[number];

export const PRAYER_TYPES = ["invocation", "benediction"] as const;
export type PrayerType = (typeof PRAYER_TYPES)[number];

export const PRAYER_TYPE_LABELS: Record<PrayerType, string> = {
  invocation: "Invocation",
  benediction: "Benediction",
};

export const PRAYER_STAGES = ["assign", "ask", "confirm", "done"] as const;
export type PrayerStage = (typeof PRAYER_STAGES)[number];

export const PRAYER_STAGE_LABELS: Record<PrayerStage, string> = {
  assign: "Assigned",
  ask: "Asked",
  confirm: "Confirmed",
  done: "Done",
};

// The one prayer stage that means the prayer was actually given. Every "last prayed" lookup
// filters on it, for the same reason COMPLETED_STAGE exists for talks: counting a prayer that
// was only ever ASKED suppresses that member from the rotation with no symptom at all
// (04-talks-pipeline.md §Step 2, rule 1).
export const PRAYER_COMPLETED_STAGE: PrayerStage = "done";

export const HYMN_TYPES = ["opening", "sacrament", "closing"] as const;
export type HymnType = (typeof HYMN_TYPES)[number];

// A Sunday's music submission (`sunday_music`, migration 089, ITER-038). MUST STAY IN STEP WITH
// the table's CHECKs. lib/music/musicReview.ts is the only writer of `status`.
export const MUSIC_REVIEW_STATUSES = ["draft", "submitted", "approved"] as const;
export type MusicReviewStatus = (typeof MUSIC_REVIEW_STATUSES)[number];

// Why a submission went back to draft: the conductor sent it back with a note, the music was
// edited after it was submitted, or the topics changed under it.
export const MUSIC_RETURNED_REASONS = ["sent_back", "music_changed", "topics_changed"] as const;
export type MusicReturnedReason = (typeof MUSIC_RETURNED_REASONS)[number];

// A chorister or organist: a roster member (with the name read from the record) or a typed name
// for somebody the roster does not have. Never both — migration 089a's CHECK.
export type MusicPerson = { memberId: string; name: string } | { memberId: null; name: string };

// Which side of the music workflow a linked to-do is (`todos.music_role`, migration 089b): the
// coordinator's "Choose the music for …" or the conductor's "Review the music for …".
export const MUSIC_TODO_ROLES = ["choose", "review"] as const;
export type MusicTodoRole = (typeof MUSIC_TODO_ROLES)[number];

export type SundayMusic = {
  sundayId: string;
  chorister: MusicPerson | null;
  organist: MusicPerson | null;
  status: MusicReviewStatus;
  submittedAt: string | null;
  submittedByUserId: string | null;
  approvedAt: string | null;
  returnedAt: string | null;
  returnedReason: MusicReturnedReason | null;
  returnNote: string | null;
};

export const PROGRAM_STATUSES = [
  "draft",
  "pending_approval",
  "approved",
  "distributed",
] as const;
export type ProgramStatus = (typeof PROGRAM_STATUSES)[number];

// Beside PROGRAM_STATUSES for the same reason ROLE_LABELS sits beside ROLES: a status added
// there fails to compile until somebody decides what it is called on screen.
//
// "Waiting for approval", not "Pending" — the secretary who submitted it is waiting on a person,
// and the label should say so rather than describe a column value.
export const PROGRAM_STATUS_LABELS: Record<ProgramStatus, string> = {
  draft: "Draft",
  pending_approval: "Waiting for approval",
  approved: "Approved",
  distributed: "Distributed",
};

// The CLOSED set of things a program draft can report as absent.
//
// A closed set rather than free text, because program-b renders one written sentence per key
// instead of interpolating a raw field name into "X is missing" — "sacrament_hymn is missing" is
// a column name leaking onto a bishop's screen, which is calendar-b's raw-uuid rule again.
//
// This is NOT an error list. A program built on Thursday with six entries here is the normal
// case (06-program-music.md §Step 2). Absent is null in the draft, and this names it; no field
// is ever the string "TBD" or "Not yet assigned", because program-d would print that as though
// somebody had typed it.
//
// `organist` and `chorister` have no upstream table in this schema — 06-program-music.md sources
// them from "music coordinator entry or manual", and neither exists until program-e. They
// therefore assemble as null and appear here every time, until somebody types them in program-b.
export const MISSING_FIELD_KEYS = [
  "presiding_unconfirmed_ward_conference",
  "opening_hymn",
  "sacrament_hymn",
  "closing_hymn",
  "invocation",
  "benediction",
  "speaker_slot",
  "organist",
  "chorister",
  "announcements",
] as const;
export type MissingFieldKey = (typeof MISSING_FIELD_KEYS)[number];

// The sentence a person reads. A Record rather than a lookup with a fallback, for the same
// reason PROGRAM_STATUS_LABELS is one.
//
// Each says what to DO, not what is null. "Nobody is assigned to a speaking slot yet" is a fact
// about the meeting; "speaker_slot is missing" is a fact about a database column.
export const MISSING_FIELD_LABELS: Record<MissingFieldKey, string> = {
  presiding_unconfirmed_ward_conference:
    "A ward conference usually has a visiting presiding officer. Confirm who is presiding.",
  opening_hymn: "No opening hymn has been chosen.",
  sacrament_hymn: "No sacrament hymn has been chosen.",
  closing_hymn: "No closing hymn has been chosen.",
  invocation: "Nobody has been asked to give the invocation.",
  benediction: "Nobody has been asked to give the benediction.",
  speaker_slot: "A speaking slot has no confirmed speaker.",
  organist: "No organist has been named.",
  chorister: "No chorister has been named.",
  announcements: "No announcements have been written.",
};

// One value in v1. FEATURES.md §Module 9 names exactly one kind of visit, and migration 044's
// CHECK constraint holds the same single value — so adding a second is a decision taken in two
// places at once rather than a string that appeared in a form.
//
// `phone` joined in ITER-055 bv3 (migration 101) for CONTACT ATTEMPTS ONLY: a call is never a done
// visit (decided with the user 2026-11-04), so the log form offers VISIT_LOGGABLE_TYPES and the
// contact panel is the only place a call is recorded.
export const VISIT_TYPES = ["in_home", "phone"] as const;
export type VisitType = (typeof VISIT_TYPES)[number];

export const VISIT_LOGGABLE_TYPES = ["in_home"] as const satisfies readonly VisitType[];

// A Record rather than a lookup with a fallback, for the same reason ROLE_LABELS is one: a type
// added to VISIT_TYPES must not silently render as its own raw column value.
export const VISIT_TYPE_LABELS: Record<VisitType, string> = {
  in_home: "In-home visit",
  phone: "Phone call",
};

// "Visited, but still needs a visit" (ITER-055 D6, D7). A completed visit with a flag and one of
// these reasons; the notes say more. It does not reset the household's clock.
export const VISIT_NEEDS_ANOTHER_REASONS = [
  "not_home",
  "spouse_absent",
  "asked_to_return",
  "other",
] as const;
export type VisitNeedsAnotherReason = (typeof VISIT_NEEDS_ANOTHER_REASONS)[number];

export const VISIT_NEEDS_ANOTHER_REASON_LABELS: Record<VisitNeedsAnotherReason, string> = {
  not_home: "Someone wasn't home",
  spouse_absent: "Spouse absent",
  asked_to_return: "Asked us to come back",
  other: "Other",
};

export const VISIT_PARTLY_REACHED_LABEL = "Visited — still needs a visit";

// What a visit goal measures (ITER-055 D5, migration 102). A sweep is every household once — a
// finish line. A cadence is the rolling interval every goal was before.
export const VISIT_GOAL_KINDS = ["cadence", "sweep"] as const;
export type VisitGoalKind = (typeof VISIT_GOAL_KINDS)[number];

export const VISIT_GOAL_KIND_LABELS: Record<VisitGoalKind, string> = {
  sweep: "Visit every household once",
  cadence: "Keep visiting on a schedule",
};

// How a goal ended. An ended goal is never deleted; it stays in Goal history.
export const VISIT_GOAL_END_REASONS = ["completed", "set_aside"] as const;
export type VisitGoalEndReason = (typeof VISIT_GOAL_END_REASONS)[number];

export const VISIT_GOAL_END_REASON_LABELS: Record<VisitGoalEndReason, string> = {
  completed: "Completed",
  set_aside: "Set aside",
};

// How a contact attempt went (prototype contact panel). Optional on an attempt.
export const VISIT_ATTEMPT_DETAILS = ["no_answer", "left_message", "no_message_left"] as const;
export type VisitAttemptDetail = (typeof VISIT_ATTEMPT_DETAILS)[number];

export const VISIT_ATTEMPT_DETAIL_LABELS: Record<VisitAttemptDetail, string> = {
  no_answer: "No answer",
  left_message: "Left a message",
  no_message_left: "Couldn't leave a message",
};

// What a visit log RECORDS. An attempt is a first-class outcome rather than a note somebody
// typed into the shared field: a leader who knocked and got no answer changes one control, and
// the household stops being invisible on the dashboard.
//
// visits-b counts `completed` only. An attempt is shown and never counted, which is the whole
// distinction — see 07-visits.md and the Confirmed decisions in
// plans/visits-d-attempts-appointments-and-participants.md.
export const VISIT_OUTCOMES = ["completed", "attempted"] as const;
export type VisitOutcome = (typeof VISIT_OUTCOMES)[number];

export const VISIT_OUTCOME_LABELS: Record<VisitOutcome, string> = {
  completed: "Visited",
  attempted: "Attempted",
};

// One row of `visit_org_sharing` (migration 099): the viewer organization's leaders may read the
// owner organization's visits. Set by the bishopric (ITER-055).
export type VisitSharingGrant = {
  ownerOrgId: string;
  viewerOrgId: string;
};

// Why a household assignment ended (`visit_assignments.end_reason`, migration 103). An assignment is
// ended, never deleted: `visited` is a finished bishopric visit, `goal_ended` is the goal it was
// made under ending (completed or set aside).
export const VISIT_ASSIGNMENT_END_REASONS = [
  "reassigned",
  "unassigned",
  "visited",
  "goal_ended",
] as const;
export type VisitAssignmentEndReason = (typeof VISIT_ASSIGNMENT_END_REASONS)[number];

// One household given to one bishopric member for the current goal (ITER-055 bv5, migration 103).
export type VisitAssignment = {
  id: string;
  orgId: string;
  householdId: string;
  goalId: string;
  assignedTo: string;
  assignedBy: string | null;
  createdAt: string;
  endedAt: string | null;
  endReason: VisitAssignmentEndReason | null;
};

// An invited companion's answer (ITER-055 bv6, migration 104b). Only a leader with an account is
// invited; a roster member or a typed name is recorded and has no status at all.
export const VISIT_INVITE_STATUSES = ["pending", "accepted", "declined"] as const;
export type VisitInviteStatus = (typeof VISIT_INVITE_STATUSES)[number];

export const VISIT_INVITE_STATUS_LABELS: Record<VisitInviteStatus, string> = {
  pending: "invited",
  accepted: "coming",
  declined: "can't come",
};

export type VisitCompanion = {
  id: string;
  appointmentId: string;
  kind: "user" | "member" | "label";
  userId: string | null;
  memberId: string | null;
  displayName: string;
  // Null for a recorded companion, never for an invited one (104b's CHECK).
  status: VisitInviteStatus | null;
};

// A pending invite, as the invitee sees it: what, when, and who asked.
export type VisitInvite = {
  companionId: string;
  appointmentId: string;
  scheduledFor: string;
  householdName: string | null;
  madeByName: string | null;
};

// How a visit names the people who went, and it MUST follow the outcome.
//
// The first build said "Visited by Miguel Cortez" on a row already labelled "Attempted" —
// nobody was home, and the line directly under the word "Attempted" said they had visited.
// Found by walking scenario 044. That is the same quiet untruth this whole slice exists to
// remove, just relocated from a database column into the copy, so the prefix is a lookup on the
// outcome rather than a hardcoded string.
export const VISIT_CONDUCTED_PREFIX: Record<VisitOutcome, string> = {
  completed: "Visited by",
  attempted: "Attempted by",
};

// The empty case, which is a statement about the visit rather than an absence of data — a blank
// where a name goes reads as a page that failed to load. Never a fallback to the RECORDER: the
// person who typed a visit up is frequently not the person who went, and crediting them would
// re-create the exact ambiguity `recorded_by` was split out to remove.
export const VISIT_NOBODY_RECORDED: Record<VisitOutcome, string> = {
  completed: "Nobody recorded as visiting",
  attempted: "Nobody recorded as attempting",
};

// How the visit came about. Recorded on every visit because "we arranged it and they were
// expecting us" and "we knocked on the way past" are different pastoral facts, and a ward
// deciding how to reach a household it keeps missing needs to know which it has been doing.
export const VISIT_ARRANGEMENTS = ["appointment", "drop_in"] as const;
export type VisitArrangement = (typeof VISIT_ARRANGEMENTS)[number];

export const VISIT_ARRANGEMENT_LABELS: Record<VisitArrangement, string> = {
  appointment: "By appointment",
  drop_in: "Dropped in",
};

// STORED statuses only — what a human did. `missed` is deliberately absent: it is a scheduled
// appointment whose time has passed, and storing it would go stale the moment nobody wrote to
// the row (this project has no pg_cron and no triggers).
export const APPOINTMENT_STATUSES = ["scheduled", "kept", "cancelled"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  scheduled: "Scheduled",
  kept: "Kept",
  cancelled: "Cancelled",
};

// The COMPUTED set, named apart from the stored set so nobody writes `missed` to the column.
// lib/visits/appointments.ts is the one place that maps from one to the other.
export const APPOINTMENT_VIEW_STATES = [
  "scheduled",
  "kept",
  "cancelled",
  "missed",
] as const;
export type AppointmentViewState = (typeof APPOINTMENT_VIEW_STATES)[number];

export const APPOINTMENT_VIEW_STATE_LABELS: Record<AppointmentViewState, string> = {
  scheduled: "Scheduled",
  kept: "Kept",
  cancelled: "Cancelled",
  missed: "Missed",
};

// `specific_households` and `custom` are readable but NOT creatable — no table stores which
// households such a goal covers, so its progress denominator is undefined. Migration 008's CHECK
// keeps all three so a row written by a future slice still reads back correctly;
// lib/validation/visit.ts is where CREATION is narrowed to the one that resolves.
export const VISIT_TARGET_TYPES = [
  "all_households",
  "specific_households",
  "custom",
] as const;
export type VisitTargetType = (typeof VISIT_TARGET_TYPES)[number];

// ---------------------------------------------------------------------------
// HOW OFTEN — AN AMOUNT AND A UNIT
// ---------------------------------------------------------------------------
// A visit goal has no period. It has a cadence, and progress is measured from each household's
// OWN last completed visit rather than from a shared period boundary. That is what dissolves the
// contradiction visits-b shipped, where a row could read "✓ Visited" above a banner counting it
// as unvisited (ITER-018 §Decisions).
//
// The unit list is read in THREE places and they must agree: migration 050's CHECK constraints
// on `visit_goals` and `household_visit_cadences`, the Zod enum in lib/validation/visit.ts, and
// the arithmetic in lib/visits/cadence.ts. Adding a fifth unit is a decision taken in the
// migration and here at once, never a string that appeared in a form.
export const CADENCE_UNITS = ["day", "week", "month", "year"] as const;
export type CadenceUnit = (typeof CADENCE_UNITS)[number];

// Both forms, because describeCadence() reads the singular for an amount of 1 and the plural for
// everything else. A single label plus a pasted "s" is how "every 2 days" becomes "every 2 days"
// and "every 3 months" becomes "every 3 months" right up until a unit whose plural is irregular.
export const CADENCE_UNIT_LABELS: Record<CadenceUnit, { one: string; many: string }> = {
  day: { one: "day", many: "days" },
  week: { one: "week", many: "weeks" },
  month: { one: "month", many: "months" },
  year: { one: "year", many: "years" },
};

// ---------------------------------------------------------------------------
// WHERE ONE HOUSEHOLD STANDS AGAINST ITS ORGANIZATION'S CADENCE
// ---------------------------------------------------------------------------
// COMPUTED, never stored. There is no band column and none should be added: a household crosses
// into `overdue` because the clock moved, and a column recording that would be a snapshot of
// whenever somebody last wrote to the row. lib/visits/householdStatus.ts is the one place that
// decides, and it takes `asOf` as a parameter so the answer is a statement about a moment rather
// than about whenever the function happened to run.
//
// HIGHEST PRIORITY FIRST, AND THE ORDER IS THE RANK. priorityRank() reads the index of a band in
// this array rather than carrying a second map that could disagree with it.
//
// `never_visited` OUTRANKS `overdue`, deliberately (ITER-018 Decision 3). A family nobody has
// ever been to is a different problem from one visited thirteen months ago, and it has no anchor
// to measure a fraction from at all — so it is its own top state rather than an overdue row with
// a missing number.
//
// `attempted_never_reached` is NOT here, and its absence is the point. It was a REASON, not a
// position on the scale, and it is now expressible from data the row already carries:
// `attemptsSinceLastVisit >= 1` alongside ANY band. A household somebody has knocked on four
// times is a different problem from one nobody has been to at every level of urgency, so it
// renders as a mark beside the badge instead of replacing it.
export const VISIT_PRIORITY_BANDS = [
  "never_visited",
  "overdue",
  "approaching",
  "on_track",
] as const;
export type VisitPriorityBand = (typeof VISIT_PRIORITY_BANDS)[number];

// A Record rather than a lookup with a fallback, for the same reason VISIT_TYPE_LABELS is one: a
// band added later must not render as its own snake_case key.
export const VISIT_PRIORITY_BAND_LABELS: Record<VisitPriorityBand, string> = {
  never_visited: "Never visited",
  overdue: "Overdue",
  approaching: "Approaching",
  on_track: "On track",
};

// The two kinds of report the return-and-report feed carries. Mirrors migration 008's CHECK on
// `report_read_status.report_type`, which already allowed both before either feed existed —
// adding a third is a decision taken in the migration and here at once, never a string that
// appeared in a request body.
//
// `youth_activity` is Phase 8's, and visits-c builds against it on purpose: the read-status route
// and the ReportFeed component are generic, so that phase adds a mapper and a page rather than a
// second copy of both. lib/reports/types.ts re-exports this type for the client.
export const REPORT_TYPES = ["visit_log", "youth_activity"] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export const ACTIVITY_TYPES = [
  "sport",
  "performance",
  "academic",
  "community",
  "other",
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

// A Record rather than a lookup with a fallback, for the same reason ORGANIZATION_TYPE_LABELS is
// one: an activity type added later must be given a label DELIBERATELY instead of silently
// rendering as the default, or as its raw snake_case column value.
export const ACTIVITY_TYPE_LABELS: Record<ActivityType, string> = {
  sport: "Sport",
  performance: "Performance",
  academic: "Academic",
  community: "Community",
  other: "Other",
};

// The activity counterpart of ORGANIZATION_TYPE_TONES, and it sits beside it because that is
// where a reader looks. CONTEXT_TONES above already anticipates this: "the same scale labels
// organizations here and will label activity kinds in Phase 8."
//
// Slice D's report tiles carry a context chip whose tone comes from the ACTIVITY TYPE, where a
// visit's comes from the organization type — a youth activity feed is read by activity, not by
// which presidency happened to enter it. Added in slice A rather than slice D on purpose: it is
// one line per value, and slice D should not have to reopen this file to add a map slice A
// already knew the shape of.
//
// `other` shares slate with `bishopric` for the reason recorded there — the chip always carries
// the name, so two contexts sharing a hue costs less than a hue nobody can tell from another.
export const ACTIVITY_TYPE_TONES: Record<ActivityType, ContextTone> = {
  sport: "teal",
  performance: "violet",
  academic: "blue",
  community: "amber",
  other: "slate",
};

export const ACTIVITY_SOURCE_TYPES = [
  "ics_upload",
  "google_sync",
  "manual",
] as const;
export type ActivitySourceType = (typeof ACTIVITY_SOURCE_TYPES)[number];

export const EVENT_TYPES = ["home", "away", "tbd"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

// `tbd` IS SPELLED OUT, AND IT NAMES ITS OWN SUBJECT. An initialism read on a phone in a hurry
// looks like a bug, and slice C's whole point is that a `tbd` event is something a PERSON has to
// resolve before anybody can be asked to go to it.
//
// IT WAS "Not yet known", AND THAT FAILED A WALKTHROUGH ON 2026-08-28. Asked what the label meant,
// the reader could not tell: not yet known — whether anybody is going? whether it is home or away?
// something else? A chip carries no field label beside it, so it has to say what it is about. It
// appears standalone on an event card, standalone on every row of the import preview, and as an
// option under a "Home or away" label in two selects — this wording is the one that reads
// correctly in all three.
export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  home: "Home",
  away: "Away",
  tbd: "Home or away not set",
};

// TWO VALUES, AND BOTH ARE FACTS A PERSON KNOWS.
//
// Narrowed to match migration 054c, which removed `covered` and `uncovered`, and then migration
// 056a, which removed `completed`. 054c left that last question open and addressed it to this
// slice by name; the answer is the same argument that removed `covered` — an event in the past is
// completed BY THE CLOCK, and a stored value the clock decides goes stale the moment nobody
// refreshes it. Nothing in this project refreshes anything. Follow-up state ("did somebody go,
// and what happened") is `activity_logs`' business in slice D, which is the table built to hold a
// person's account of an event.
//
// A cancellation is the opposite kind of thing: a fact only a person knows, that nothing else can
// express. Without it the only way off the list is a delete that loses the record the game was
// ever scheduled.
//
// `updateActivityEventSchema` in lib/validation/youth.ts narrows for free, because it reads
// `z.enum(EVENT_STATUSES)` rather than repeating the values — which is the whole point of
// spelling enums this way.
export const EVENT_STATUSES = ["upcoming", "cancelled"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  upcoming: "Upcoming",
  cancelled: "Cancelled",
};

// ---------------------------------------------------------------------------
// WHETHER ANYBODY IS GOING TO AN EVENT
// ---------------------------------------------------------------------------
// COMPUTED, never stored, exactly as VISIT_PRIORITY_BANDS is. Migration 054c removed `covered`
// and `uncovered` from `activity_events.status` for this reason and named the replacement:
// coverage is a pure function of (event_type, event_date, status, attendee count, asOf), and
// lib/youth/coverage.ts is the one place that decides it.
//
// HIGHEST URGENCY FIRST, AND THE ORDER IS THE RANK. coverageRank() reads the index of a state in
// this array rather than carrying a second map that could disagree with it.
//
// TWO PLACEMENTS ARE NOT OBVIOUS AND BOTH ARE DELIBERATE.
//
// `needs_type` OUTRANKS `unassigned`. An event nobody has classified cannot be covered OR
// dismissed — it is a decision that has not been made, and it blocks every other decision behind
// it. Nobody can even be ASKED to go to a game whose location nobody has settled. That is the
// same reasoning that put `never_visited` above `overdue`: a thing with no anchor is its own top
// state rather than a lesser version of the state below it.
//
// `awareness` IS NOT A FAILURE. An away game with nobody going is the DESIGNED outcome
// (08-youth-activities.md §Step 4 — an away event is awareness only, with no coverage
// expectation), so it ranks below `covered` rather than beside `uncovered`. Rendering it in a
// warning tone would train leaders to ignore the tone, which costs the badge its only job.
export const COVERAGE_STATES = [
  "uncovered", // home, upcoming, inside the notice window, nobody going
  "needs_type", // still tbd — nobody can even be asked
  "unassigned", // home, upcoming, beyond the window, nobody going yet
  "covered", // home, upcoming, at least one person going
  "awareness", // away — no coverage expectation, by design
  "not_expected", // cancelled, or already past
] as const;
export type CoverageState = (typeof COVERAGE_STATES)[number];

// A Record rather than a lookup with a fallback, for the same reason ACTIVITY_TYPE_LABELS is one:
// a state added later must be given a label DELIBERATELY instead of rendering as its own
// snake_case key.
//
// `not_expected` IS THE EMPTY STRING AND RENDERS NOTHING AT ALL. That is deliberate and it
// matches talks-c's last-prayed nudge, which renders nothing rather than "Never": a badge on a
// cancelled game reading "not expected" is noise on the one row that already explains itself.
// components/youth/CoverageBadge.tsx returns null for this state, and its test guards the pair.
export const COVERAGE_STATE_LABELS: Record<CoverageState, string> = {
  uncovered: "Nobody going",
  needs_type: "Home or away?",
  unassigned: "Nobody yet",
  covered: "Covered",
  awareness: "Away — awareness only",
  not_expected: "",
};

// The same four-step scale app/(app)/visits/bandStyles.ts uses, named rather than spelled as
// Tailwind classes: a tone carries the MEANING, and the class strings live with the component
// that renders them (Tailwind only emits class names it can see written out in full, so
// `border-${tone}` compiles to nothing).
export const COVERAGE_TONES = ["danger", "warning", "warning_quiet", "success", "neutral", "none"] as const;
export type CoverageTone = (typeof COVERAGE_TONES)[number];

export const COVERAGE_STATE_TONES: Record<CoverageState, CoverageTone> = {
  uncovered: "danger",
  needs_type: "warning",
  // The SAME hue as needs_type, quieter. Nobody has volunteered for a game three weeks out, which
  // is the ordinary state of a schedule rather than a problem — it earns a mark, not a shout.
  unassigned: "warning_quiet",
  covered: "success",
  awareness: "neutral",
  // No tone, because no badge. The label is empty for the same reason.
  not_expected: "none",
};

// Reads the index in COVERAGE_STATES, the way priorityRank() reads VISIT_PRIORITY_BANDS. Lower is
// more urgent, so a plain ascending sort puts the events somebody must act on first.
export function coverageRank(state: CoverageState): number {
  return COVERAGE_STATES.indexOf(state);
}

// ---------------------------------------------------------------------------
// WHETHER A GAME THAT HAS ALREADY HAPPENED IS WAITING ON SOMEBODY'S ACCOUNT OF IT
// ---------------------------------------------------------------------------
// COMPUTED, never stored, and it is the THIRD instance of that rule in this module alone —
// COVERAGE_STATES above, appointmentViewState() and householdVisitPriority() elsewhere. A
// follow-up prompt fires from the CLOCK ("after an event passes"), and nothing in this project
// fires from a clock: pg_cron is not enabled, supabase/functions/ does not exist, and vercel.json
// declares no crons. So `youth_followup_prompt` is emitted NOWHERE, and lib/youth/followUp.ts is
// the one place that decides it (CLAUDE.md §9 — that makes six things waiting on Phase 11's
// single decision about a mechanism, not five).
//
// HIGHEST URGENCY FIRST, AND THE ORDER IS THE RANK, exactly as COVERAGE_STATES is. followUpRank()
// reads the index rather than carrying a second map that could disagree with it.
//
// `did_not_attend` RANKS ABOVE `logged` because it is the only one of the two anybody may need to
// act on: a leader who was down for a game and did not go is a gap somebody may want to close.
// That is the same reasoning that puts "Attempted" on a visit tile and leaves "Visited" off it.
export const FOLLOW_UP_STATES = [
  "awaiting", // past, not cancelled, the reader was down for it, and they have written nothing
  "did_not_attend", // a log exists and its author confirmed they did not go
  "logged", // a log exists
  "not_due", // upcoming, or cancelled, or the reader was never down for it
] as const;
export type FollowUpState = (typeof FOLLOW_UP_STATES)[number];

// SENTENCES A LEADER WOULD SAY, not field names. The youth-c walk is the authority on why: the
// label "Not yet known" failed because it did not say WHAT was not known, and a chip carries no
// field label beside it to explain itself.
//
// `not_due` IS THE EMPTY STRING AND RENDERS NOTHING AT ALL, matching COVERAGE_STATE_LABELS'
// `not_expected`. A chip reading "Not due" is a chip about nothing, on the rows that make up most
// of the list.
export const FOLLOW_UP_STATE_LABELS: Record<FollowUpState, string> = {
  awaiting: "Waiting on your follow-up",
  did_not_attend: "Did not attend",
  logged: "Follow-up recorded",
  not_due: "",
};

// The SAME scale CoverageTone names, reused rather than duplicated. That union is not
// coverage-specific in its members — it is the four-step scale app/(app)/visits/bandStyles.ts
// uses, plus `none` for "render nothing" — and a second identical union would be a second thing
// to keep in step with globals.css.
//
// `awaiting` is `warning` rather than `danger`: a follow-up nobody has written yet is a thing to
// do, not a failure. Reserving the loudest tone for a game NOBODY IS GOING TO is what keeps that
// tone worth reading (the same argument that keeps `awareness` out of the warning tone above).
export const FOLLOW_UP_STATE_TONES: Record<FollowUpState, CoverageTone> = {
  awaiting: "warning",
  did_not_attend: "warning_quiet",
  logged: "success",
  not_due: "none",
};

export function followUpRank(state: FollowUpState): number {
  return FOLLOW_UP_STATES.indexOf(state);
}

export const GOAL_TARGET_TYPES = ["member", "household", "org", "group"] as const;
export type GoalTargetType = (typeof GOAL_TARGET_TYPES)[number];

export const GOAL_STATUSES = ["on_track", "due_soon", "overdue"] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];

export const MEETING_TYPES = ["bishopric", "ward_council"] as const;
export type MeetingType = (typeof MEETING_TYPES)[number];

// Title case, because these head a printed agenda and a page. "Ward council" rather than "Ward
// Council": this codebase sentence-cases everywhere else a role or a meeting is named.
export const MEETING_TYPE_LABELS: Record<MeetingType, string> = {
  bishopric: "Bishopric meeting",
  ward_council: "Ward council",
};

export const AGENDA_STATUSES = ["draft", "published"] as const;
export type AgendaStatus = (typeof AGENDA_STATUSES)[number];

export const ACTION_ITEM_STATUSES = ["open", "complete"] as const;
export type ActionItemStatus = (typeof ACTION_ITEM_STATUSES)[number];

export const KNOWLEDGE_TYPE_TAGS = [
  "standard_works",
  "general_conference",
  "other",
] as const;
export type KnowledgeTypeTag = (typeof KNOWLEDGE_TYPE_TAGS)[number];

export const KNOWLEDGE_STATUSES = ["active", "inactive"] as const;
export type KnowledgeStatus = (typeof KNOWLEDGE_STATUSES)[number];

// A Record rather than a lookup with a fallback, for the same reason ROLE_LABELS is one: a tag
// added to KNOWLEDGE_TYPE_TAGS must not silently render as its raw snake_case column value.
export const KNOWLEDGE_TYPE_TAG_LABELS: Record<KnowledgeTypeTag, string> = {
  standard_works: "Standard works",
  general_conference: "General conference",
  other: "Other",
};

// "Inactive", not "Archived" or "Disabled". A document is excluded from retrieval and nothing
// else — it is still listed, still downloadable, and reactivating it costs one tap.
export const KNOWLEDGE_STATUS_LABELS: Record<KnowledgeStatus, string> = {
  active: "Active",
  inactive: "Inactive",
};

// The upload ceiling, in BYTES. Lives here rather than in lib/knowledge/parseDocument.ts so
// UploadForm — a client component — can check a file before sending it without importing a
// module that pulls in unpdf. parseDocument.ts re-exports it so the server checks the same
// number; two copies of this constant is how a client-side check starts disagreeing with the
// route that actually enforces it.
//
// 10 MB is roughly where a single upload stops finishing inside the route's 60-second budget.
// Anything larger belongs in supabase/scripts/ingestStandardWorks.ts.
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

// What the file picker offers and what the route accepts. Extension → the suffix used to build
// the storage key.
export const SUPPORTED_UPLOAD_EXTENSIONS = ["txt", "md", "pdf"] as const;
export type SupportedUploadExtension = (typeof SUPPORTED_UPLOAD_EXTENSIONS)[number];

// One document in the knowledge base.
//
// `chunkCount` and `embeddedCount` are TWO NUMBERS on purpose. A partial embedding failure is
// recorded rather than swallowed (lib/knowledge/ingest.ts), and "412 passages, 410 embedded" is
// how that reaches a human instead of becoming quietly worse retrieval months later.
//
// `speaker`, `speakerRole` and `conferenceDate` are ALL NULL for everything ingested before
// ai-d, the standard works included, and they stay null for anything that is not a conference
// talk. A `general_conference` document with three nulls is invisible to every filter — which,
// per migration 033's predicate, means it is silently ALWAYS INCLUDED. DocumentList badges that
// document "Not filterable" rather than leaving the silence to be discovered months later.
export type KnowledgeDocument = {
  id: string;
  title: string;
  typeTag: KnowledgeTypeTag | null;
  fileUrl: string | null;
  status: KnowledgeStatus;
  speaker: string | null;
  speakerRole: SpeakerRole | null;
  conferenceDate: string | null;
  uploadedBy: string | null;
  uploadedByName: string | null;
  uploadedAt: string;
  chunkCount: number;
  embeddedCount: number;
};

// ---------------------------------------------------------------------------------------------
// Phase 5 — the AI platform
// ---------------------------------------------------------------------------------------------

// SIX entries. Each one has a route that calls it — a module-instruction block nothing calls
// reads as finished work. `hymn_suggestions` arrived with program-e and is called by
// GET /api/hymns/suggest.
export const AI_MODULES = [
  "settings_preview",
  "topic_suggestions",
  "confirmation_message",
  "thank_you_message",
  "program_edit",
  "hymn_suggestions",
] as const;
export type AiModule = (typeof AI_MODULES)[number];

export const STANDARD_WORKS = [
  "old_testament",
  "new_testament",
  "book_of_mormon",
  "doctrine_and_covenants",
  "pearl_of_great_price",
] as const;
export type StandardWork = (typeof STANDARD_WORKS)[number];

// A Record rather than a lookup with a fallback, for the same reason ROLE_LABELS is one: a work
// added to STANDARD_WORKS must not silently default to its raw snake_case name on screen.
export const STANDARD_WORK_LABELS: Record<StandardWork, string> = {
  old_testament: "Old Testament",
  new_testament: "New Testament",
  book_of_mormon: "Book of Mormon",
  doctrine_and_covenants: "Doctrine and Covenants",
  pearl_of_great_price: "Pearl of Great Price",
};

// ---------------------------------------------------------------------------------------------
// Conference corpus scoping (ai-d)
// ---------------------------------------------------------------------------------------------

// Matches the CHECK constraint on knowledge_documents.speaker_role (migration 033) EXACTLY. A
// value here the constraint rejects is a 400 nobody can diagnose from the UI, so the two lists
// are kept identical on purpose and tests/lib/conferenceMetadata.test.ts asserts the count.
export const SPEAKER_ROLES = [
  "prophet",
  "apostle",
  "seventy",
  "presiding_bishopric",
  "auxiliary",
  "other",
] as const;
export type SpeakerRole = (typeof SPEAKER_ROLES)[number];

// A Record rather than a lookup with a fallback, for the same reason ROLE_LABELS is one: a role
// added to SPEAKER_ROLES must not silently render as its raw snake_case column value.
export const SPEAKER_ROLE_LABELS: Record<SpeakerRole, string> = {
  prophet: "President of the Church",
  apostle: "Apostle",
  seventy: "Seventy",
  presiding_bishopric: "Presiding Bishopric",
  auxiliary: "Auxiliary leader",
  other: "Other",
};

// The three axes a conference talk can actually be filtered on, resolved down to what
// match_document_chunks takes. This is the shape retrieval passes to the database, not the shape
// a ward configures — see ConferenceScopeSettings for that.
//
// NULL MEANS "THIS AXIS IS NOT FILTERED", never an empty array. `= any ('{}')` matches NOTHING,
// so an empty array would silently narrow the corpus to zero while reading exactly like "no
// restriction". Migration 034 refuses to store one; mergeConferenceScope refuses to build one.
export type ConferenceScope = {
  since: string | null;
  speakerRoles: readonly SpeakerRole[] | null;
  speakers: readonly string[] | null;
};

// What a ward configures in the scope panel, stored inside ai_settings.conference_preferences.
//
// `sinceYears` is RELATIVE and stored as a number of years, resolved to a date at retrieval time.
// Storing the absolute date would mean "the last two years" quietly came to mean "since August
// 2026" and drifted further from the truth every month.
//
// `speakerRoles: []` means NO RESTRICTION, not "no roles". That distinction is on screen in
// ScopePanel because an empty checkbox group silently meaning "everything" is the same trap as
// an empty `WHERE ... IN ()`.
export type ConferenceScopeSettings = {
  sinceYears: number | null;
  speakerRoles: readonly SpeakerRole[];
  savedFilterIds: readonly string[];
};

// A filter a ward taught the app once, in its own words, and reuses by ticking a box.
//
// `since` here is ABSOLUTE, unlike ConferenceScopeSettings.sinceYears, and the difference is
// deliberate. A saved filter is a PINNED STATEMENT — "talks since April 2021" means the same
// thing next year as it does today. The panel's recency select is the live, relative control.
// `sourcePhrase` is what the user typed, which is the only durable explanation of why the three
// columns hold what they hold.
export type SavedFilter = {
  id: string;
  label: string;
  sourcePhrase: string;
  speakerRoles: readonly SpeakerRole[] | null;
  speakers: readonly string[] | null;
  since: string | null;
  createdBy: string | null;
  createdByName: string | null;
  createdAt: string;
};

// What the resolver proposes back from a typed phrase. A DISCRIMINATED UNION with three arms,
// and the middle one is the point of the feature.
//
// The corpus can be filtered by WHO SPOKE AND WHEN. It cannot be filtered by what a talk is
// ABOUT — that is what the vector search already does on every single call. Someone typing
// "talks about the temple" is asking for something they are already getting, and building them a
// metadata filter from it would produce a filter matching nothing while looking like it worked.
export type ResolvedFilter =
  | {
      kind: "filter";
      label: string;
      speakerRoles: readonly SpeakerRole[] | null;
      speakers: readonly string[] | null;
      since: string | null;
    }
  | { kind: "semantic"; explanation: string }
  | { kind: "unresolvable"; explanation: string };

// `maxYearsOld: null` means "no recency limit" and is spelled that way in the prose renderer.
// It is NOT zero, and a renderer that treats it as zero silently forbids every conference talk.
//
// `maxYearsOld` AND `scope` ARE TWO DIFFERENT THINGS AND THE PANEL SAYS SO IN WORDS.
// `maxYearsOld` is prose sent to the model — "prefer recent talks when you cite one" — and it
// shapes OUTPUT. `scope` is a SQL filter and it decides which talks are searchable at all, which
// shapes INPUT. Both are legitimate, they live on different screens, and shipping them without
// naming the difference is how a bishopric ends up with two recency controls it cannot tell
// apart. ScopePanel carries that sentence.
//
// `scope` is NULLABLE AND DEFAULTS TO NULL, which is load-bearing rather than lazy: every
// ai_settings row written before ai-d has no `scope` key at all, and lib/ai/queries.ts parses
// stored rows through conferencePreferencesSchema. A required field there would fail the parse
// and silently discard every ward's existing conference preferences.
export type ConferencePreferences = {
  maxYearsOld: number | null;
  maxTalks: number;
  preferKnowledgeBase: boolean;
  scope: ConferenceScopeSettings | null;
};

// `maxReferences: 0` means "do not suggest scriptures" — a real choice, not an unset field.
export type ScripturePreferences = {
  canonPriority: readonly StandardWork[];
  maxReferences: number;
  relevanceNotes: string | null;
};

// One saved version of a ward's AI configuration. `ai_settings` is APPEND-ONLY (migration 014):
// the row with the latest created_at is the active one, and no row is ever updated or deleted.
export type AiSettings = {
  id: string;
  toneVoice: string | null;
  doctrinalEmphasis: string | null;
  scripturePreferences: ScripturePreferences | null;
  conferencePreferences: ConferencePreferences | null;
  topicPreferences: string | null;
  wardContext: string | null;
  thankYouPreferences: string | null;
  savedBy: string | null;
  createdAt: string;
};

export const THREAD_TYPES = ["org", "ward_council"] as const;
export type ThreadType = (typeof THREAD_TYPES)[number];

export const SACRAMENT_ASSIGNMENT_TYPES = [
  "bread_blessing",
  "water_blessing",
  "setup_takedown",
  "bread_provider",
] as const;
export type SacramentAssignmentType =
  (typeof SACRAMENT_ASSIGNMENT_TYPES)[number];

// Mirrors the CHECK on public_pages.page_type; migration 096a added the Zoom sign-up page.
export const PUBLIC_PAGE_TYPES = ["sacrament_assignments", "program", "zoom_registration"] as const;
export type PublicPageType = (typeof PUBLIC_PAGE_TYPES)[number];

export type Permission = `${string}.${string}`;

export type SessionUser = {
  id: string;
  // THE EFFECTIVE WARD — the one this session is ACTING IN, which is what current_ward_id()
  // returns and therefore what every RLS policy in the app compares against. It keeps its name
  // deliberately: every one of the ~200 existing `user.wardId` reads —
  // resolveRoleAccess(supabase, user.wardId), writeAuditLog({ wardId }), every query filter —
  // keeps compiling and starts meaning the switched ward, which is exactly right. Renaming it
  // would touch every route in the app to achieve the same thing.
  //
  // It is read from the database (session_context()), NEVER recomputed as `activeWardId ??
  // wardId`. current_ward_id() re-validates the switch on every read and can fall back; an app
  // that recomputed would render ward B's page frame around ward A's rows.
  wardId: string;
  // The ward this person's ACCOUNT belongs to — users.ward_id, unaffected by any switch. It is
  // where they land when no switch is active, and it is not privileged in any other way: a
  // calling in the home ward and a calling in a second ward carry exactly the same authority in
  // their own wards.
  homeWardId: string;
  // The raw column. Null means "not switched". Distinct from `wardId`: a switch whose calling has
  // since ended leaves this set while the session has already fallen back to the home ward,
  // because current_ward_id() re-validates on every read (migration 070b).
  activeWardId: string | null;
  // THE CALLING THIS SESSION IS ACTING UNDER — `ward_role_assignments.id`. The three fields below
  // are ITS role, ITS organization and ITS counselor position, not the person's: somebody who is
  // Relief Society president in ward A and ward secretary in ward B reads as an org_president
  // here and a ward_secretary there, from the same account.
  //
  // It is here so a screen can say WHICH CALLING you are acting under rather than only which
  // ward, which is the question a person with two of them actually has.
  callingId: string;
  role: Role;
  // The organization of the calling IN THE WARD BEING ACTED IN (migration 070b). Null when that
  // calling has none — a bishop or a ward secretary — never null merely because a switch is
  // active, which is what migration 066 got backwards.
  orgId: string | null;
  // The TYPE of that organization, from the same round trip (migration 072). The permission
  // matrix is organization-aware from P2 on — an org_president in Young Women may manage youth
  // activities, one in Sunday School reaches them not at all — and that rule keys on the type,
  // never on the id. Null exactly when orgId is null.
  //
  // It is not resolved in TypeScript from orgId. Reading it in a second query would let the app
  // and RLS disagree about which organization this session is in, which is the failure 070e
  // exists to prevent.
  orgType: OrganizationType | null;
  counselorPosition: 1 | 2 | null;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  themePreference: ThemePreference;
  isActive: boolean;
  // THE MODULES THE WARD BEING ACTED IN HAS RELEASED (migration 091), from session_context() in
  // the same round trip as the role, so can() and RLS read one answer (070e). NULL MEANS
  // EVERYTHING — the ward has no list. REQUIRED, with no default anywhere: a default is how an
  // access check silently opts out (ITER-005).
  releasedModules: readonly ReleasedModuleKey[] | null;
  // is_super_admin(), from the same round trip. A super admin sees every module in every ward,
  // so can() skips the release narrowing for them — exactly as ward_module_released() does.
  isSuperAdmin: boolean;
};

// ---------------------------------------------------------------------------
// A calling
// ---------------------------------------------------------------------------
//
// One row of `ward_role_assignments` (migration 068): this person holds this role, in this ward,
// in this organization. It is the source of truth for current_user_role(), current_org_id() and
// is_bishopric() from migration 070 on.
//
// A PERSON MAY HOLD ONE ACTIVE CALLING PER WARD AND SEVERAL ACROSS WARDS. The partial unique
// index `ward_role_assignments_one_per_ward` is what enforces the first half — two simultaneous
// callings in one ward is a state the session could not resolve, because current_user_role()
// would have two answers.
//
// `isActive` false is a RELEASED calling, kept for the record. `startedOn` and `endedOn` are
// record-keeping and drive no arithmetic anywhere: `isActive` is the column every query reads,
// which is the same role `users.is_active` already has.
export type Calling = {
  id: string;
  userId: string;
  wardId: string;
  role: Role;
  orgId: string | null;
  counselorPosition: 1 | 2 | null;
  isActive: boolean;
  startedOn: string | null;
  endedOn: string | null;
  createdAt: string;
  source: CallingSource;
  overrideBy: string | null;
  overrideAt: string | null;
};

// WHERE A CALLING CAME FROM (migration 105b, ITER-058). `manual` is typed in by hand and is every
// calling that existed before the roster decided them; `roster` was applied from a reviewed LCR
// calling; `override` was set by the super admin and is put back on every review.
export const CALLING_SOURCES = ["manual", "roster", "override"] as const;
export type CallingSource = (typeof CALLING_SOURCES)[number];

// ---------------------------------------------------------------------------
// The login ↔ roster link (migration 105a, ITER-058)
// ---------------------------------------------------------------------------
// Which roster member an app account IS, per ward. Written only by lib/callings/memberLinks.ts on
// the service role; nobody links their own account except through the email match.
export const MEMBER_LINK_STATUSES = ["pending", "active", "declined", "ended"] as const;
export type MemberLinkStatus = (typeof MEMBER_LINK_STATUSES)[number];

export const MEMBER_LINK_METHODS = ["email_match", "admin", "invite"] as const;
export type MemberLinkMethod = (typeof MEMBER_LINK_METHODS)[number];

export type MemberLink = {
  id: string;
  userId: string;
  wardId: string;
  memberId: string | null;
  status: MemberLinkStatus;
  method: MemberLinkMethod | null;
  requestedAt: string | null;
  decidedAt: string | null;
  endedAt: string | null;
  createdAt: string;
};

// ---------------------------------------------------------------------------
// Cross-org visit report visibility
// ---------------------------------------------------------------------------
//
// The ward setting that decides whether one organization's leaders may READ another
// organization's visit reports. `ward_allows_cross_org_visibility()` (migration 019) is what
// enforces it; these are the words the app uses about it.
//
// ONE COPY OF THE SCOPE NOTE. The confirmation the bishopric reads before flipping the switch and
// the notification the other two read afterwards say the same thing because they are the same
// string. The line matters: 07-visits.md calls this "a significant setting" precisely because it
// changes what several dozen people can see, and the fear it raises — "am I giving the Elders
// Quorum the run of Relief Society records?" — is answered by the half of the sentence about
// management, which is the half that never changes.
export const CROSS_ORG_VISIBILITY_SCOPE_NOTE =
  "Management stays inside each organization either way: turning this on lets other leaders READ " +
  "these reports, and never edit, create or delete them.";

// The visit-report labels that used to sit here were removed in ITER-055: visits no longer read
// this switch (migration 099 — each organization's visits are shared by the bishopric, one
// organization at a time, on /visits). The switch now governs youth follow-ups only, so the admin
// toggle and its route use the youth labels below.

// THE SAME SETTING, SAID ABOUT FOLLOW-UPS. A second Record rather than a reworded first one,
// because the pair above names VISIT REPORTS in both branches and a sentence about visits on
// /youth/feed would answer the wrong question.
//
// The "off" sentence has an extra clause the visits one does not need, and it is the whole reason
// this exists: migration 057 narrows follow-ups while the CALENDAR stays ward-wide, so a leader
// who can see every organization's games and only some organizations' follow-ups is looking at an
// apparent contradiction. Saying it out loud is the mitigation for that narrowing — "why can I
// see the Young Women's activities but not their follow-ups?" is a question the page answers
// rather than one a leader takes to a counselor.
// WHO CAN READ THIS, said on the SHARED note field itself.
//
// visits-a moved this emphasis off the private field and onto the shared one, and the reason is
// the whole point: a leader hesitating over the private box has it backwards — that one is safe.
// The SHARED note is the one other people read, and after migration 057 the set of those people
// depends on a ward setting, so the field cannot say "be careful" and has to say WHO.
//
// Both sentences must be true in their own mode; neither is a hedge that covers both. "Whoever
// wrote it" is left out of the "off" sentence deliberately — the person reading the label IS the
// author, and telling somebody they can read their own note is noise.
export const YOUTH_SHARED_NOTE_AUDIENCE: Record<"on" | "off", string> = {
  on:
    "Every organization's leaders and the bishopric can read this — this ward has " +
    "cross-organization visibility turned on.",
  off: "This activity's own organization leaders and the bishopric can read this.",
};

export const YOUTH_CROSS_ORG_VISIBILITY_STATE_LABELS: Record<"on" | "off", string> = {
  on: "Every organization's leaders can read every organization's activity follow-ups.",
  off:
    "Follow-ups are visible to their own organization's leaders, to the bishopric, and to " +
    "whoever wrote them. The activity calendar itself stays open to everybody.",
};

// ---------------------------------------------------------------------------
// A LEADER TELLING US SOMETHING IS WRONG (migration 076)
// ---------------------------------------------------------------------------
//
// `pagePath`, `role` and `callingId` are taken from the SESSION and the browser, never from
// anything the reporter types. That is the whole feature: a report carries where they were and
// what they were acting as, so nobody has to reconstruct it from a text message a day later.
//
// CAPTURE ONLY IN P3. Nothing in the app reads these rows; P12 owns the review screen. The type
// exists in full so that screen inherits a shape rather than inventing one.
//
// `reportedBy` is nullable ONLY because `on delete set null` must be able to fire — a report
// outlives the account that made it. It appears in no policy predicate, which is the `talks-d`
// hole and is why migration 076b's SELECT does not mention the column.
export type IssueReport = {
  id: string;
  wardId: string;
  reportedBy: string | null;
  pagePath: string;
  role: string;
  callingId: string | null;
  body: string;
  createdAt: string;
};

// WHAT HELP SAYS, AND IT SAYS PLAINLY THAT THERE IS NONE YET.
//
// Per-page help has not been written for any page in this app. Fabricating it is worse than
// admitting it: help that describes a screen somebody has not read is help that will be wrong,
// and a leader who follows it will do the wrong thing confidently. The phase file and build note
// §issue-reporting both insist on this. When real help arrives it replaces this constant; until
// then the honest answer is the one that points at the button beside it.
export const HELP_NOT_WRITTEN_YET =
  "There is no written help for this page yet. If something here is confusing or looks wrong, " +
  "use Report an issue — it records which page you were on and what calling you are acting " +
  "under, so you do not have to explain any of that.";

// ---------------------------------------------------------------------------
// THE REFERENCES A TALK IS GIVEN (migration 079)
// ---------------------------------------------------------------------------
//
// `other` arrives from SEARCH alone — a ward-uploaded letter or handbook excerpt. The manual
// entry offers Scripture and Talk only, which is the prototype's own `<select>`.
export const REFERENCE_KINDS = ["scripture", "talk", "other"] as const;
export type ReferenceKind = (typeof REFERENCE_KINDS)[number];

// A `talk` is always a GENERAL CONFERENCE talk — the only talks the corpus holds and the only
// ones a bishop may type in by hand (decided with the user, 2026-09-23).
export const REFERENCE_KIND_LABELS: Record<ReferenceKind, string> = {
  scripture: "Scripture",
  talk: "Conference talk",
  other: "Document",
};

export const MANUAL_REFERENCE_KINDS = ["scripture", "talk"] as const;
export type ManualReferenceKind = (typeof MANUAL_REFERENCE_KINDS)[number];

// The words in the manual-entry picker, where there is room to say it in full.
export const MANUAL_REFERENCE_KIND_LABELS: Record<ManualReferenceKind, string> = {
  scripture: "Scripture",
  talk: "General conference talk",
};

export const REFERENCE_SOURCES = ["search", "manual"] as const;
export type ReferenceSource = (typeof REFERENCE_SOURCES)[number];

// Two timestamp columns on `sundays` collapse to this one value in referencesDecisionOf()
// (lib/calendar/queries.ts) and nowhere else. `null` is OPEN — nobody has decided.
export type ReferencesDecision = "finalized" | "skipped" | null;

export type TalkReference = {
  id: string;
  assignmentId: string;
  kind: ReferenceKind;
  citation: string;
  documentId: string | null;
  source: ReferenceSource;
  createdAt: string;
};

// One talk as the References modal lists it: only talks WITH a topic, ordered by slot.
export type ReferencesTalk = {
  assignmentId: string;
  slotNumber: number | null;
  topicTitle: string;
  speakerName: string | null;
};

// GET /api/sundays/[id]/references. Bishopric-only (migration 080), so there is no read-only
// mode: whoever can load this can edit it.
export type SundayReferences = {
  decision: ReferencesDecision;
  talks: ReferencesTalk[];
  references: TalkReference[];
};

// ---------------------------------------------------------------------------
// TO DO — P5 (migration 081)
// ---------------------------------------------------------------------------
// A leader's own list. Owner-only at the table (D2): nothing here is ever rendered to anybody but
// the person whose list it is.

// MUST STAY IN STEP WITH `todo_log_entries.kind`'s CHECK, last rewritten by migration 084. `source_completed` is
// written only once slice p5-b links a to-do to an agenda item; it is in the list now so the
// CHECK and this tuple never disagree.
export const TODO_LOG_KINDS = [
  "note",
  "step_done",
  "step_undone",
  "completed",
  "reopened",
  "scheduled",
  "unscheduled",
  "source_completed",
  // Sacrament slice f (migration 083): a talk's ask. `ask_declined` carries the REASON LABEL in
  // `body`, and `handed_over` the new owner's name, snapshotted — never a free-text note.
  "ask_accepted",
  "ask_declined",
  "handed_over",
  "assistant_released",
  "speaker_changed",
  // Sacrament slice f2b (migration 084). `taken_over` carries the PREVIOUS owner's name and
  // `talk_off` the Sunday in words, both snapshotted.
  "taken_over",
  "talk_off",
  "told_not_needed",
  "talk_back_on",
  // ITER-036 (migration 088): the owner had worked on an ask when its decision was reopened, so it
  // was closed rather than deleted.
  "unfinalized",
  // ITER-038 (migration 089d): a Sunday's music. `music_sent_back` carries the conductor's note in
  // `body`, and the CHECK requires it.
  "music_submitted",
  "music_approved",
  "music_sent_back",
  "music_reopened",
  "topics_changed",
  "meeting_cancelled",
  // ITER-055 bv5 (migration 103d): a household visit. `visit_reassigned` carries the new holder's
  // name in `body` and `visit_partly_reached` the reason's label, both snapshotted.
  "visit_assigned",
  "visit_reassigned",
  "visit_unassigned",
  "visit_goal_ended",
  "visit_partly_reached",
  // ITER-055 bv6 (migration 104e): an invited companion can't come. `body` is their name, snapshotted.
  "visit_companion_declined",
] as const;
export type TodoLogKind = (typeof TODO_LOG_KINDS)[number];

// Why a Sunday's work was cancelled (`cancelled_reason` on assignments, prayer_assignments,
// hymn_selections and musical_numbers, migration 085). Sacrament slice f2c: when a Sunday stops
// holding sacrament meeting, or a talk loses its slot, the work is RELEASED and kept as a
// cancelled record — never deleted, never sent back to planning with its speaker.
export const CANCELLED_REASONS = ["no_meeting", "fast_sunday", "slot_removed"] as const;
export type CancelledReason = (typeof CANCELLED_REASONS)[number];

export const CANCELLED_REASON_LABELS: Record<CancelledReason, string> = {
  no_meeting: "No sacrament meeting",
  fast_sunday: "Fast Sunday",
  slot_removed: "Speaking slot removed",
};

// Why an OPEN ask left a list without being answered (`todos.closed_reason`, migrations 083 and
// 084). A closed ask has `completedAt` set too, so every reader already treats it as done.
// `told_not_needed`: its talk was off and the owner told the speaker. `talk_back_on`: the talk came
// back before that, and the speaker is asked again from scratch. `unfinalized` (migration 088): the
// speakers or prayers were un-finalized after the owner had worked on the ask (ITER-036, D3).
export const TODO_CLOSED_REASONS = [
  "handed_over",
  "assistant_released",
  "speaker_changed",
  "told_not_needed",
  "talk_back_on",
  "unfinalized",
  // ITER-038 (migration 089c): the music changed after it was submitted, so the review is no longer
  // needed; or the Sunday stopped holding sacrament meeting.
  "music_reopened",
  "meeting_cancelled",
  // ITER-055 bv5 (migration 103c): a "Visit the ___ family" to-do whose household went to somebody
  // else, to nobody, or whose goal ended. A finished visit closes it with no reason.
  "reassigned",
  "unassigned",
  "goal_ended",
] as const;
export type TodoClosedReason = (typeof TODO_CLOSED_REASONS)[number];

// A declined talk's reason (`assignment_history.decline_reason`, migration 083). Shown in speaker
// history and on the ask's timeline; the free-text note stays on the talk.
export const DECLINE_REASONS = ["not_available", "other"] as const;
export type DeclineReason = (typeof DECLINE_REASONS)[number];

export const DECLINE_REASON_LABELS: Record<DeclineReason, string> = {
  not_available: "Not available",
  other: "Other",
};

export type Todo = {
  id: string;
  title: string;
  notes: string | null;
  tag: string | null;
  // `date` columns — YYYY-MM-DD, a day with no zone.
  doDate: string | null;
  dueDate: string | null;
  // `timestamptz` — "Schedule this" (slice p5-c).
  scheduledFor: string | null;
  scheduledWithMemberId: string | null;
  completedAt: string | null;
  // Null means the owner put it on their own list.
  assignedBy: string | null;
  // The agenda action item this to-do was created for (slice p5-b); null for one the owner wrote.
  actionItemId: string | null;
  // Set when the meeting completed that action item — a FLAG for the owner, never a completion.
  sourceCompletedAt: string | null;
  // The talk this to-do asks somebody to give (Sacrament slice f); null for every other to-do.
  askAssignmentId: string | null;
  // The prayer this to-do is about (migration 085): an ask to give it (ITER-036 fb), or a
  // "let them know it's cancelled" (f2c). Null for every other to-do.
  askPrayerId: string | null;
  // The Sunday whose music this to-do is about (ITER-038, migration 089b); null for every other
  // to-do. It closes itself when the music moves on, so it has no checkbox and cannot be removed
  // while open.
  musicLink: { sundayId: string; role: MusicTodoRole } | null;
  // The Zoom invitee this "Give ___ a Zoom link" to-do is about (ITER-053 z2c, migration 095c);
  // null for every other to-do. It closes itself when they are given a link, so — like a music
  // to-do — it has no checkbox and cannot be removed while open.
  zoomLink: { inviteeId: string } | null;
  // The Zoom sign-up this "Match ___ to the roster" to-do is about (ITER-052 z3b, migration 096g);
  // null for every other to-do. Matching them on Zoom → Sign-ups closes it, so it has no checkbox
  // and cannot be removed while open.
  zoomRegistrationLink: { registrationId: string } | null;
  // The household assignment this "Visit the ___ family" to-do is about (ITER-055 bv5, migration
  // 103b); null for every other to-do. A finished bishopric visit closes it, so it has no checkbox
  // and cannot be removed while open.
  visitLink: { assignmentId: string } | null;
  // The visit a follow-up came from (ITER-055 bv7, migration 108a); null on every other to-do. An
  // ordinary to-do otherwise: it can be ticked and deleted, and nothing closes it automatically.
  visitLogId: string | null;
  // Set only on an ask that left this list unanswered — see TODO_CLOSED_REASONS.
  closedReason: TodoClosedReason | null;
  // When the owner was told this ask's talk is off (Sacrament slice f2b, migration 084).
  talkOffAt: string | null;
  createdAt: string;
  updatedAt: string;
};

// Where a linked to-do came from, for the card's "From the Bishopric agenda of …" line. Read
// through `action_items`' ward-wide SELECT; null when the to-do has no link.
export type TodoAgendaSource = {
  meetingType: MeetingType;
  // A `date` column — format in UTC.
  meetingDate: string;
  itemStatus: "open" | "complete";
};

// Where an ask came from, for the card's "Talk on … · …" line and the Accepted / Declined
// buttons. Read through `assignments`' ward-wide SELECT; null when the to-do is not an ask, or the
// talk has since been deleted. `isOpen` is the TO-DO's state — an open ask is answered, not ticked.
//
// A TALK OR A PRAYER (ITER-036 fb). Both are asks on the conductor's To Do with the same buttons;
// `kind` says which, and only a talk has a topic, references or another leader's time.
export type TodoAskSource = TodoTalkAskSource | TodoPrayerAskSource;

export type TodoPrayerAskSource = {
  kind: "prayer";
  prayerId: string;
  prayerType: PrayerType | null;
  // A `date` column — format in UTC. Null when the prayer sits on no Sunday.
  sundayDate: string | null;
  // Null once nobody is down to pray (a decline clears it).
  speakerName: string | null;
  speakerMemberId: string | null;
  // A prayer is always given by a ward member.
  onRoster: true;
  phone: string | null;
  isOpen: boolean;
  // The prayer was CANCELLED (Sacrament slice f2c): "Told them" in place of Accepted / Declined.
  talkOff: boolean;
  timeElsewhere: null;
};

export type TodoTalkAskSource = {
  kind: "talk";
  assignmentId: string;
  // A `date` column — format in UTC. Null when the talk sits on no Sunday.
  sundayDate: string | null;
  // Null once the speaker has been cleared (a decline clears it).
  speakerName: string | null;
  // The speaker's `members` id, for "Schedule this" to start with them. Null for a visitor.
  speakerMemberId: string | null;
  onRoster: boolean;
  // Read live from the talk (lib/todos/askSource.ts), so a later change shows.
  phone: string | null;
  topicTitle: string | null;
  // The talk's references, read live (ITER-036, D5). Empty when none have been chosen.
  references: string[];
  isOpen: boolean;
  // The talk is OFF: its Sunday holds no meeting, or its slot no longer exists (talkIsOff()).
  // Computed live from the Sunday. An open ask on a talk that is off shows "Told them" in place of
  // Accepted / Declined (Sacrament slice f2b).
  talkOff: boolean;
  // When ANOTHER leader has a time set with this speaker for this talk — the conductor an assistant
  // is helping, or the conductor who handed the Sunday over (Sacrament slice f3a, decision A1).
  // Nobody inherits somebody else's appointment, so this is a note, never an entry in My
  // Appointments. Null unless the ask is open and its owner has not scheduled their own.
  timeElsewhere: AskTimeElsewhere | null;
};

export type AskTimeElsewhere = {
  holderName: string;
  // A timestamptz — format in the WARD's zone.
  scheduledFor: string;
  withName: string | null;
  // True while the other copy is still open ("has this set"); false once it was handed over
  // ("had this set").
  stillHeld: boolean;
};

export type TodoStep = {
  id: string;
  todoId: string;
  label: string;
  position: number;
  doneAt: string | null;
};

export type TodoLogEntry = {
  id: string;
  todoId: string;
  kind: TodoLogKind;
  // The note text for a `note`; the step's label, snapshotted, for a step kind; otherwise null.
  body: string | null;
  createdAt: string;
};

// A to-do as the list carries it: with its steps, so a collapsed card can show progress and an
// expanded one can check them off, and WITHOUT its timeline, which is loaded when a card opens.
export type TodoSummary = Todo & {
  steps: TodoStep[];
  agendaSource: TodoAgendaSource | null;
  askSource: TodoAskSource | null;
  // "Schedule this" (p5-c): the member's name, read through the ward-scoped composite foreign key,
  // so the card and My Appointments can say who it is with. Null when nobody was named.
  scheduledWithMemberName: string | null;
  // A "Visit the ___ family" to-do's household, and the SOONEST still-scheduled visit appointment
  // booked from it (ITER-055 bv6, P11) — the one to act on next, which is also what the to-do's
  // state reads. A second booking is allowed after a confirm, so the rest are counted, not named.
  // Scheduling such a to-do books a visit appointment rather than putting a time on the to-do.
  // Null on every other to-do.
  visitSource: {
    householdId: string;
    familyName: string | null;
    bookedFor: string | null;
    otherBookingCount: number;
  } | null;
  // A follow-up's "From a visit to the ___ family" line (bv7). The family is null when the visit or
  // its household can no longer be read; the line then says "From a visit". Null on every other.
  followUpSource: { familyName: string | null } | null;
};

// COMPUTED, never stored — lib/todos/viewState.ts. "Overdue" is decided by the clock, and nothing
// in this project refreshes a stored value.
export const TODO_VIEW_STATES = [
  "overdue",
  "due_today",
  "do_today",
  "upcoming",
  "someday",
  "done",
] as const;
export type TodoViewState = (typeof TODO_VIEW_STATES)[number];

export const TODO_VIEW_STATE_LABELS: Record<TodoViewState, string> = {
  overdue: "Overdue",
  due_today: "Due today",
  do_today: "Do today",
  upcoming: "Upcoming",
  someday: "Someday",
  done: "Done",
};
