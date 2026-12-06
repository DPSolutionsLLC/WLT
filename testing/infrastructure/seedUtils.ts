import { createHash } from "node:crypto";
import { syntheticYouthEmail } from "../../lib/auth/syntheticYouthEmail.ts";
import { getAdminClient } from "./adminClient.ts";
import { loadEnvironment } from "./envLoader.ts";
import type {
  AppointmentStatus,
  ActivitySourceType,
  ActivityType,
  AgendaStatus,
  AssignmentType,
  CommentLevel,
  HymnType,
  KnowledgeStatus,
  KnowledgeTypeTag,
  MeetingType,
  MemberCategory,
  MemberGender,
  MemberStatus,
  OrganizationType,
  PipelineStage,
  PrayerStage,
  PrayerType,
  ProgramStatus,
  PublicPageType,
  ReportType,
  RequestOutcome,
  Role,
  RotationCadence,
  SacramentAssignmentType,
  SpeakerRole,
  StandardWork,
  SundayType,
  TopicCandidateStatus,
  TopicCategory,
  TopicSource,
  TopicStatus,
  TodoLogKind,
  CadenceUnit,
  VisitTargetType,
  VisitArrangement,
  VisitAttemptDetail,
  VisitNeedsAnotherReason,
  VisitOutcome,
  VisitType,
} from "./types.ts";

// ============================================================================
// The test ward IS the isolation boundary.
//
// Postgres primary keys here are UUIDs, so there is nothing to prefix with "__test__". Every
// table in this schema is ward-scoped instead, and every child row cascades from `wards` on
// delete — so one ward id is a complete, safe unit of cleanup. cleanUp.ts deletes this ward
// and nothing else, which is what keeps the harness usable against the shared hosted project
// (CLAUDE.md §9) without ever risking a real ward or the Development Ward.
// ============================================================================

export const TEST_WARD_ID = "11111111-1111-4111-8111-111111111111";
export const TEST_EMAIL_DOMAIN = "harness.wardleadershiptools.test";

// Youth accounts do not sit on TEST_EMAIL_DOMAIN — they carry the synthetic address
// syntheticYouthEmail() builds, which is keyed by ward id. cleanUp.ts has to match both
// domains or a youth auth user survives `npm run seed:clean` and leaves a working login on a
// shared project. It also makes the next seed take updateUserById instead of createUser, which
// fails for any PIN under six characters — a confusing failure a long way from its cause.
export const TEST_YOUTH_EMAIL_DOMAIN = `youth.${TEST_WARD_ID}.invalid`;

// ---------------------------------------------------------------------------
// The second ward, and the unit hierarchy above both (migration 065)
// ---------------------------------------------------------------------------
//
// THE HARNESS HAD EXACTLY ONE WARD AND THAT WAS RIGHT UNTIL THE WARD SWITCH EXISTED. Proving a
// stake officer can act inside a ward they do not belong to needs a ward they do not belong to,
// with real data in it — so there is now a second, and cleanUp.ts deletes it by id beside the
// first. It is NOT a general second ward for other scenarios to spread into: everything outside
// scenario 064 still belongs in TEST_WARD_ID.
//
// There is no UI anywhere for creating a stake or an assignment until proto-d, so this state
// cannot be reached by hand at all. Seeding is the whole value of scenario 064.
export const TEST_SECOND_WARD_ID = "11111111-1111-4111-8111-111111111112";

export const TEST_STAKE_UNIT_ID = "11111111-1111-4111-8111-1111111111b1";
export const TEST_WARD_UNIT_ID = "11111111-1111-4111-8111-1111111111b2";
export const TEST_SECOND_WARD_UNIT_ID = "11111111-1111-4111-8111-1111111111b3";

// The second ward's own organizations. A visiting officer must find real org-scoped rows over
// there, not an empty ward.
export const TEST_SECOND_WARD_ORG_IDS = {
  eldersQuorum: "11111111-1111-4111-8111-1111111111c1",
  youngMen: "11111111-1111-4111-8111-1111111111c2",
} as const;

// The Development Ward from supabase/seed/ward.sql. Named here only so the guard in
// cleanUp.ts can prove it is never the delete target.
export const DEVELOPMENT_WARD_ID = "00000000-0000-4000-8000-000000000001";

export const TEST_ORG_IDS = {
  bishopric: "11111111-1111-4111-8111-1111111111a1",
  eldersQuorum: "11111111-1111-4111-8111-1111111111a2",
  reliefSociety: "11111111-1111-4111-8111-1111111111a3",
  youngMen: "11111111-1111-4111-8111-1111111111a4",
  youngWomen: "11111111-1111-4111-8111-1111111111a5",
  primary: "11111111-1111-4111-8111-1111111111a6",
  sundaySchool: "11111111-1111-4111-8111-1111111111a7",
} as const;

export type TestOrgKey = keyof typeof TEST_ORG_IDS;

const ORG_DEFINITIONS: Array<{ key: TestOrgKey; name: string; type: OrganizationType }> = [
  { key: "bishopric", name: "Bishopric", type: "bishopric" },
  { key: "eldersQuorum", name: "Elders Quorum", type: "elders_quorum" },
  { key: "reliefSociety", name: "Relief Society", type: "relief_society" },
  { key: "youngMen", name: "Young Men", type: "young_men" },
  { key: "youngWomen", name: "Young Women", type: "young_women" },
  { key: "primary", name: "Primary", type: "primary" },
  { key: "sundaySchool", name: "Sunday School", type: "sunday_school" },
];

// Stable ids from a label, so a scenario can refer to the same row across re-seeds and a
// tester can recognise a row in the database. All of these live inside the test ward.
export function testUuid(label: string): string {
  const hex = createHash("sha256").update(`wlt-harness:${label}`).digest("hex");

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `4${hex.slice(13, 16)}`,
    `8${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join("-");
}

export function testEmail(handle: string): string {
  return `${handle.toLowerCase()}@${TEST_EMAIL_DOMAIN}`;
}

// These accounts can actually sign in to the app, on the same project as real data, so the
// password is an environment variable rather than a constant in the repo (CLAUDE.md rule 8).
export function testPassword(): string {
  loadEnvironment();

  const password = process.env.HARNESS_TEST_PASSWORD;
  if (!password) {
    throw new Error(
      "Missing HARNESS_TEST_PASSWORD. Harness accounts can sign in to the real app, so the " +
        "password is not hardcoded. Add a line like HARNESS_TEST_PASSWORD=choose-something-long " +
        "to .env.local (or testing/.env) and re-run.",
    );
  }

  if (password.length < 12) {
    throw new Error("HARNESS_TEST_PASSWORD must be at least 12 characters.");
  }

  return password;
}

async function insertRow(
  table: string,
  row: Record<string, unknown>,
  conflictTarget?: string,
): Promise<string> {
  const builder = getAdminClient().from(table);

  const { data, error } = conflictTarget
    ? await builder.upsert(row, { onConflict: conflictTarget }).select("id").single()
    : await builder.insert(row).select("id").single();

  if (error) {
    throw new Error(`Could not seed ${table}: ${error.message}`);
  }

  return String((data as { id: string }).id);
}

// ============================================================================
// Ward and organizations
// ============================================================================

// role_access is a per-role add/remove DELTA, not a replacement list (ITER-005):
//   { ward_secretary: { add: ["roster.manage"] }, bishop: { remove: ["calendar.manage"] } }
// admin.* and sacrament.* are locked in both directions and a delta naming them is ignored, and
// a delta naming bishop or counselor applies to both (CLAUDE.md §7).
export type RoleAccessSeed = Record<string, { add?: string[]; remove?: string[] }>;

export type WardOptions = {
  name?: string;
  crossOrgVisibility?: boolean;
  timezone?: string;
  roleAccess?: RoleAccessSeed;
  // The places that count as the ward's own, read by lib/ward/homeVenues.ts and used by
  // lib/youth/classifyLocation.ts to mark an imported event Home.
  //
  // WRITTEN EXACTLY AS GIVEN, capitals and all — that is what writeHomeVenues() now stores, and
  // classifyEventLocation() folds case on both sides at comparison time. A seed that lower-cased
  // would describe a state the app no longer produces.
  //
  // ABSENT MEANS NO VENUES, which is the ordinary state of an unconfigured ward and makes every
  // event arrive as "Home or away?". Scenario 054 seeds it absent on purpose.
  homeVenues?: string[];
  settings?: Record<string, unknown>;
};

export async function ensureTestWard(options: WardOptions = {}): Promise<string> {
  const supabase = getAdminClient();

  const { error: wardError } = await supabase.from("wards").upsert(
    {
      id: TEST_WARD_ID,
      name: options.name ?? "Harness Test Ward",
      settings: {
        cross_org_visibility: options.crossOrgVisibility ?? false,
        timezone: options.timezone ?? "America/Denver",
        ...(options.roleAccess ? { role_access: options.roleAccess } : {}),
        // Trimmed but NOT lower-cased: the app stores what a person typed.
        ...(options.homeVenues
          ? { home_venues: options.homeVenues.map((venue) => venue.trim()) }
          : {}),
        ...options.settings,
      },
    },
    { onConflict: "id" },
  );

  if (wardError) {
    throw new Error(`Could not create the test ward: ${wardError.message}`);
  }

  const { error: orgError } = await supabase.from("organizations").upsert(
    ORG_DEFINITIONS.map((organization) => ({
      id: TEST_ORG_IDS[organization.key],
      ward_id: TEST_WARD_ID,
      name: organization.name,
      type: organization.type,
    })),
    { onConflict: "id" },
  );

  if (orgError) {
    throw new Error(`Could not create the test organizations: ${orgError.message}`);
  }

  return TEST_WARD_ID;
}

// ============================================================================
// Units, the second ward, and unit assignments (migration 065)
// ============================================================================

// Puts a STAKE above the harness ward, and optionally above the second ward too.
//
// `units` is deliberately ward-less (CLAUDE.md rule 1's third exception), so these rows do NOT
// cascade when a ward is deleted — the foreign key points the other way, wards.unit_id → units.id.
// cleanUp.ts deletes them explicitly, after the wards.
//
// CALLING THIS CHANGES WHAT THE APP DOES, so an ordinary scenario should not: a ward with a stake
// above it is a ward somebody could be assigned over. Scenario 065 proves the opposite state —
// one ward, no parent — which is what migration 065's backfill actually produces for every
// existing ward, and it calls ensureWardUnit() instead.
export async function ensureTestUnits(
  options: { includeSecondWard?: boolean } = {},
): Promise<void> {
  const supabase = getAdminClient();

  const units: Array<Record<string, unknown>> = [
    { id: TEST_STAKE_UNIT_ID, type: "stake", name: "Harness Test Stake", parent_id: null },
    {
      id: TEST_WARD_UNIT_ID,
      type: "ward",
      name: "Harness Test Ward unit",
      parent_id: TEST_STAKE_UNIT_ID,
    },
  ];

  if (options.includeSecondWard) {
    units.push({
      id: TEST_SECOND_WARD_UNIT_ID,
      type: "ward",
      name: "Harness Second Ward unit",
      parent_id: TEST_STAKE_UNIT_ID,
    });
  }

  const { error } = await supabase.from("units").upsert(units, { onConflict: "id" });
  if (error) throw new Error(`Could not create the test units: ${error.message}`);

  const { error: linkError } = await supabase
    .from("wards")
    .update({ unit_id: TEST_WARD_UNIT_ID })
    .eq("id", TEST_WARD_ID);
  if (linkError) {
    throw new Error(`Could not link the test ward to its unit: ${linkError.message}`);
  }

  if (options.includeSecondWard) {
    const { error: secondLinkError } = await supabase
      .from("wards")
      .update({ unit_id: TEST_SECOND_WARD_UNIT_ID })
      .eq("id", TEST_SECOND_WARD_ID);
    if (secondLinkError) {
      throw new Error(
        `Could not link the second ward to its unit: ${secondLinkError.message}`,
      );
    }
  }
}

// ONE WARD UNIT, NO PARENT — exactly what migration 065's backfill produces for every ward that
// already existed, and therefore the state every real ward is in today. A ward in this state
// cannot be switched into by anybody (can_act_in_ward walks wards.unit_id → parent_id and finds
// nothing above it), which is what scenario 065 walks.
export async function ensureWardUnit(): Promise<void> {
  const supabase = getAdminClient();

  const { error } = await supabase.from("units").upsert(
    [{ id: TEST_WARD_UNIT_ID, type: "ward", name: "Harness Test Ward unit", parent_id: null }],
    { onConflict: "id" },
  );
  if (error) throw new Error(`Could not create the ward unit: ${error.message}`);

  const { error: linkError } = await supabase
    .from("wards")
    .update({ unit_id: TEST_WARD_UNIT_ID })
    .eq("id", TEST_WARD_ID);
  if (linkError) {
    throw new Error(`Could not link the test ward to its unit: ${linkError.message}`);
  }
}

export async function ensureSecondTestWard(
  options: { name?: string; timezone?: string } = {},
): Promise<string> {
  const supabase = getAdminClient();

  const { error: wardError } = await supabase.from("wards").upsert(
    {
      id: TEST_SECOND_WARD_ID,
      name: options.name ?? "Harness Second Ward",
      settings: {
        cross_org_visibility: false,
        timezone: options.timezone ?? "America/Denver",
      },
    },
    { onConflict: "id" },
  );
  if (wardError) throw new Error(`Could not create the second ward: ${wardError.message}`);

  const { error: orgError } = await supabase.from("organizations").upsert(
    [
      {
        id: TEST_SECOND_WARD_ORG_IDS.eldersQuorum,
        ward_id: TEST_SECOND_WARD_ID,
        name: "Elders Quorum",
        type: "elders_quorum",
      },
      {
        id: TEST_SECOND_WARD_ORG_IDS.youngMen,
        ward_id: TEST_SECOND_WARD_ID,
        name: "Young Men",
        type: "young_men",
      },
    ],
    { onConflict: "id" },
  );
  if (orgError) {
    throw new Error(`Could not create the second ward's organizations: ${orgError.message}`);
  }

  return TEST_SECOND_WARD_ID;
}

// `unitId: null` means EVERY unit, which the unit_assignments_scope CHECK permits only for
// super_admin (migration 065b). There is deliberately no INSERT policy on this table, so this
// only ever works through the service-role client — which is what the harness uses, and what
// proto-d's screen will use.
export async function createUnitAssignment(options: {
  userId: string;
  role: "stake_president" | "stake_counselor" | "stake_secretary" | "super_admin";
  unitId?: string | null;
  counselorPosition?: 1 | 2;
}): Promise<void> {
  const supabase = getAdminClient();

  const { error } = await supabase.from("unit_assignments").upsert(
    {
      id: testUuid(`unit-assignment:${options.userId}:${options.role}`),
      user_id: options.userId,
      unit_id: options.unitId ?? null,
      role: options.role,
      counselor_position: options.counselorPosition ?? null,
    },
    { onConflict: "id" },
  );

  if (error) {
    throw new Error(`Could not create the unit assignment: ${error.message}`);
  }
}

// A WARD'S RELEASED MODULES (ITER-041, migration 091). NULL removes the list, which means every
// module is released — the state every ward is in unless a scenario says otherwise. Service role,
// because the table has no write policy. The row cascades away with the ward on clean-up.
//
// Keys are not checked against the app's catalog here: the harness compiles apart from the app
// graph, and the database column is free text, so a typo shows up as a module that never appears.
export async function setReleasedModules(
  wardId: string,
  modules: readonly string[] | null,
): Promise<void> {
  const supabase = getAdminClient();

  if (modules === null) {
    const { error } = await supabase.from("ward_release_settings").delete().eq("ward_id", wardId);
    if (error) throw new Error(`Could not clear the released modules: ${error.message}`);
    return;
  }

  const { error } = await supabase
    .from("ward_release_settings")
    .upsert({ ward_id: wardId, released_modules: [...modules] }, { onConflict: "ward_id" });

  if (error) throw new Error(`Could not set the released modules: ${error.message}`);
}

// ============================================================================
// Users
// ============================================================================

export type TestUser = {
  id: string;
  handle: string;
  email: string;
  password: string;
  role: Role;
  orgId: string | null;
};

export type CreateUserOptions = {
  handle: string;
  role: Role;
  org?: TestOrgKey;
  counselorPosition?: 1 | 2;
  firstName?: string;
  lastName?: string;
  username?: string;
  isActive?: boolean;
  // THE USER'S HOME WARD — `users.ward_id`, which a ward switch never changes (migration 065).
  // Defaults to the harness ward; only scenario 064 has a reason to say otherwise, and it needs
  // a bishop living in the ward the stake president visits.
  //
  // `org` is resolved against WHICHEVER ward this names, so a second-ward user cannot
  // accidentally be given a first-ward organization — which the composite foreign key
  // (org_id, ward_id) would refuse anyway, a long way from its cause.
  ward?: "primary" | "second";
  // A SECOND REAL CALLING, IN THE OTHER WARD (migration 068). Not a visitor and not a reduced
  // tier: this person is on that ward's roster with that ward's role, and carries exactly the
  // access that role carries there.
  //
  // Its role and organization are independent of the first calling's, because the case the model
  // turns on is somebody who is one thing in ward 1 and another thing in ward 2. Scenario 066 is
  // the only user of it — there is no UI for assigning a second calling until proto-d, so seeding
  // is the only way to reach the state.
  secondCalling?: {
    ward: "primary" | "second";
    role: Role;
    org?: TestOrgKey;
    counselorPosition?: 1 | 2;
  };
};

type SecondWardOrgKey = keyof typeof TEST_SECOND_WARD_ORG_IDS;

export async function createTestUser(options: CreateUserOptions): Promise<TestUser> {
  const supabase = getAdminClient();
  const email = testEmail(options.handle);
  const password = testPassword();

  const inSecondWard = options.ward === "second";
  const wardId = inSecondWard ? TEST_SECOND_WARD_ID : TEST_WARD_ID;

  let orgId: string | null = null;
  if (options.org) {
    if (inSecondWard) {
      const secondWardOrgId =
        TEST_SECOND_WARD_ORG_IDS[options.org as SecondWardOrgKey] ?? undefined;
      if (!secondWardOrgId) {
        throw new Error(
          `The second ward has no "${options.org}" organization. It carries only ` +
            `${Object.keys(TEST_SECOND_WARD_ORG_IDS).join(" and ")} — add it to ` +
            "TEST_SECOND_WARD_ORG_IDS and ensureSecondTestWard() if a scenario needs more.",
        );
      }
      orgId = secondWardOrgId;
    } else {
      orgId = TEST_ORG_IDS[options.org];
    }
  }

  const { data: existing } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  const alreadyThere = existing?.users.find((user) => user.email === email);

  let userId: string;

  if (alreadyThere) {
    userId = alreadyThere.id;
    const { error } = await supabase.auth.admin.updateUserById(userId, { password });
    if (error) {
      throw new Error(`Could not reset the password for ${email}: ${error.message}`);
    }
  } else {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

    if (error || !data.user) {
      throw new Error(
        `Could not create the auth user ${email}: ${error?.message ?? "no user returned"}`,
      );
    }

    userId = data.user.id;
  }

  // `role`, `org_id` and `counselor_position` ARE NOT WRITTEN HERE. They belong to the CALLING
  // (migration 068), and migration 071 drops all three columns — the app stopped writing them in
  // the same change, so a harness that still did would seed a state no real account can be in.
  // 068d dropped NOT NULL off `users.role` to make this possible.
  const { error: rowError } = await supabase.from("users").upsert(
    {
      id: userId,
      ward_id: wardId,
      first_name: options.firstName ?? options.handle,
      last_name: options.lastName ?? "Harness",
      email,
      username: options.username ?? null,
      is_active: options.isActive ?? true,
    },
    { onConflict: "id" },
  );

  if (rowError) {
    throw new Error(`Could not create the users row for ${email}: ${rowError.message}`);
  }

  await upsertCalling({
    userId,
    wardId,
    role: options.role,
    orgId,
    counselorPosition: options.counselorPosition ?? null,
  });

  if (options.secondCalling) {
    const secondWardId =
      options.secondCalling.ward === "second" ? TEST_SECOND_WARD_ID : TEST_WARD_ID;
    const secondOrgId = options.secondCalling.org
      ? options.secondCalling.ward === "second"
        ? (TEST_SECOND_WARD_ORG_IDS[options.secondCalling.org as SecondWardOrgKey] ?? null)
        : TEST_ORG_IDS[options.secondCalling.org]
      : null;

    if (options.secondCalling.org && secondOrgId === null) {
      throw new Error(
        `The second ward has no "${options.secondCalling.org}" organization. It carries only ` +
          `${Object.keys(TEST_SECOND_WARD_ORG_IDS).join(" and ")} — add it to ` +
          "TEST_SECOND_WARD_ORG_IDS and ensureSecondTestWard() if a scenario needs more.",
      );
    }

    await upsertCalling({
      userId,
      wardId: secondWardId,
      role: options.secondCalling.role,
      orgId: secondOrgId,
      counselorPosition: options.secondCalling.counselorPosition ?? null,
    });
  }

  return { id: userId, handle: options.handle, email, password, role: options.role, orgId };
}

// A CALLING: this person holds this role, in this ward, in this organization (migration 068).
//
// Re-seeding must be idempotent, and `ward_role_assignments_one_per_ward` is a PARTIAL unique
// index (`where is_active`), which PostgREST cannot use as an `onConflict` target. So the id is
// derived from (user, ward) through testUuid() — the same per-run determinism every other factory
// here uses — and the upsert conflicts on the primary key instead.
async function upsertCalling(options: {
  userId: string;
  wardId: string;
  role: Role;
  orgId: string | null;
  counselorPosition: 1 | 2 | null;
}): Promise<void> {
  const supabase = getAdminClient();

  const { error } = await supabase.from("ward_role_assignments").upsert(
    {
      id: testUuid(`calling:${options.userId}:${options.wardId}`),
      user_id: options.userId,
      ward_id: options.wardId,
      role: options.role,
      org_id: options.orgId,
      counselor_position: options.counselorPosition,
      is_active: true,
      // Written on every seed, so a re-seed after the Calling review or an override (ITER-058 cr2)
      // starts from a hand-typed calling again rather than keeping the last walk's marker.
      source: "manual",
      override_by: null,
      override_at: null,
    },
    { onConflict: "id" },
  );

  if (error) {
    throw new Error(
      `Could not create the calling for ${options.userId} in ward ${options.wardId}: ${error.message}`,
    );
  }
}

export type TestYouthAccount = {
  id: string;
  username: string;
  pin: string;
};

export type CreateYouthAccountOptions = {
  username: string;
  pin: string;
  firstName?: string;
  lastName?: string;
  isActive?: boolean;
};

// createTestUser() always builds an email account. A youth account has no email at all: it
// signs in with a username and a PIN, where the PIN is the password on a synthetic Supabase
// Auth address (plans/auth-c-youth-pin.md).
//
// The address comes from the app's own syntheticYouthEmail() rather than being rebuilt here.
// Two copies of that format would drift, and the drift would show up as a seeded youth account
// that cannot sign in for no visible reason.
//
// The PIN is a parameter rather than an environment variable, unlike testPassword(): a
// scenario checklist has to name the exact digits the tester will type, and six digits behind
// a rate limiter is not a secret worth protecting the way a real password is.
export async function createYouthAccount(
  options: CreateYouthAccountOptions,
): Promise<TestYouthAccount> {
  const supabase = getAdminClient();
  const username = options.username.toLowerCase();
  const email = syntheticYouthEmail(username, TEST_WARD_ID);

  const { data: existing } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  const alreadyThere = existing?.users.find((user) => user.email === email);

  let userId: string;

  if (alreadyThere) {
    userId = alreadyThere.id;
    const { error } = await supabase.auth.admin.updateUserById(userId, {
      password: options.pin,
    });
    if (error) {
      throw new Error(`Could not reset the PIN for ${username}: ${error.message}`);
    }
  } else {
    // email_confirm: true — there is no inbox to confirm from, and an unconfirmed account
    // cannot sign in.
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password: options.pin,
      email_confirm: true,
    });

    if (error || !data.user) {
      throw new Error(
        `Could not create the youth auth user ${username}: ${error?.message ?? "no user returned"}`,
      );
    }

    userId = data.user.id;
  }

  // email stays null, matching createYouthAccount() in lib/auth/youthAccounts.ts: the
  // synthetic address lives in auth.users only. `role` is not written here for the same reason it
  // is not written there — a youth account holds a CALLING like everybody else (migration 068).
  const { error: rowError } = await supabase.from("users").upsert(
    {
      id: userId,
      ward_id: TEST_WARD_ID,
      first_name: options.firstName ?? username,
      last_name: options.lastName ?? "Harness",
      email: null,
      username,
      is_active: options.isActive ?? true,
    },
    { onConflict: "id" },
  );

  if (rowError) {
    throw new Error(
      `Could not create the users row for ${username}: ${rowError.message}`,
    );
  }

  await upsertCalling({
    userId,
    wardId: TEST_WARD_ID,
    role: "sacrament_manager",
    orgId: null,
    counselorPosition: null,
  });

  return { id: userId, username, pin: options.pin };
}

// Seeds the failed-attempt counter directly, which is the only sane way to reach the fifth
// failure repeatedly. `youth_login_attempts` has RLS enabled and no policies (migration 021),
// so the admin client is the only thing that can write it.
export async function setYouthLoginAttempts(options: {
  username: string;
  failedCount: number;
  lockedUntil?: string | null;
}): Promise<string> {
  return insertRow(
    "youth_login_attempts",
    {
      ward_id: TEST_WARD_ID,
      username: options.username.toLowerCase(),
      failed_count: options.failedCount,
      locked_until: options.lockedUntil ?? null,
      last_failed_at: new Date().toISOString(),
    },
    "ward_id,username",
  );
}

// ============================================================================
// Roster
// ============================================================================

// The ADDRESS is part of the derived id, not just the family name. Two households can share a
// family name — scenario 008 seeds "Smith, 3 North Road" and "Smith, 91 South Road" on purpose,
// because keeping them apart is exactly what the picker's household grouping has to do, and the
// old CSV import (migration 022) matched on the pair for the same reason.
//
// Keyed on the family name alone, both Smiths derived the SAME uuid and the second insert failed
// on households_pkey, aborting the whole seed after three households and zero members. Scenario
// 008 had therefore never once seeded successfully.
export async function createHousehold(options: {
  id?: string;
  familyName: string;
  address?: string;
  // "May we call on this family at all." A do-not-contact household stays on the roster, stays
  // VISIBLE and marked on the visit dashboard, and is counted in no statistic (ITER-018
  // Decision 4). It is a separate axis from a member's `do_not_contact` STATUS, which removes
  // the member from the active list and can empty a household out of the dashboard entirely.
  doNotContact?: boolean;
}): Promise<string> {
  return insertRow("households", {
    id:
      options.id ??
      testUuid(`household:${options.familyName}:${options.address ?? ""}`),
    ward_id: TEST_WARD_ID,
    family_name: options.familyName,
    address: options.address ?? null,
    do_not_contact: options.doNotContact ?? false,
  });
}

// The one DELETE this module offers, and it exists for exactly one state: a goal whose
// polymorphic `target_id` outlives the row it pointed at. `goals.target_id` carries no foreign
// key (migration 010), so nothing in the database prevents that — and it cannot be seeded any
// other way than by writing the goal and then removing the household.
//
// Scoped to the test ward by the same id constant every other factory uses. It deletes ONE row by
// id and nothing else.
export async function deleteHousehold(id: string): Promise<void> {
  const { error } = await getAdminClient()
    .from("households")
    .delete()
    .eq("id", id)
    .eq("ward_id", TEST_WARD_ID);

  if (error) {
    throw new Error(`Could not delete the seeded household: ${error.message}`);
  }
}

export async function createMember(options: {
  id?: string;
  firstName: string;
  lastName: string;
  householdId?: string;
  category?: MemberCategory;
  gender?: MemberGender;
  status?: MemberStatus;
  phone?: string;
  fullName?: string;
  preferredName?: string;
  birthDate?: string;
  email?: string;
  // LCR's callings cell, one calling per line, exactly as the roster paste stores it (ITER-058).
  callings?: string;
}): Promise<string> {
  return insertRow("members", {
    id: options.id ?? testUuid(`member:${options.firstName}:${options.lastName}`),
    ward_id: TEST_WARD_ID,
    household_id: options.householdId ?? null,
    first_name: options.firstName,
    last_name: options.lastName,
    category: options.category ?? "adult",
    gender: options.gender ?? null,
    status: options.status ?? "active",
    phone: options.phone ?? null,
    full_name: options.fullName ?? null,
    preferred_name: options.preferredName ?? null,
    birth_date: options.birthDate ?? null,
    email: options.email ?? null,
    callings: options.callings ?? null,
  });
}

// Which roster member an account is (ITER-058, migration 105a). `active` needs a member and a
// method; `pending` is an account that asked to be linked and has neither.
export async function createMemberLink(options: {
  id?: string;
  userId: string;
  memberId?: string;
  status: "pending" | "active";
  method?: "email_match" | "admin" | "invite";
  linkedBy?: string;
}): Promise<string> {
  const now = new Date().toISOString();
  return insertRow("user_member_links", {
    id: options.id ?? testUuid(`member-link:${options.userId}`),
    ward_id: TEST_WARD_ID,
    user_id: options.userId,
    member_id: options.memberId ?? null,
    status: options.status,
    method: options.method ?? null,
    linked_by: options.linkedBy ?? null,
    decided_by: options.status === "active" ? (options.linkedBy ?? null) : null,
    decided_at: options.status === "active" ? now : null,
    requested_at: options.status === "pending" ? now : null,
  });
}

export async function addMemberToOrganization(options: {
  memberId: string;
  org: TestOrgKey;
}): Promise<string> {
  return insertRow("member_organizations", {
    ward_id: TEST_WARD_ID,
    member_id: options.memberId,
    org_id: TEST_ORG_IDS[options.org],
  });
}

export async function createMemberNote(options: {
  memberId: string;
  body: string;
  createdBy?: string;
}): Promise<string> {
  return insertRow("member_notes", {
    ward_id: TEST_WARD_ID,
    member_id: options.memberId,
    body: options.body,
    created_by: options.createdBy ?? null,
  });
}

// ============================================================================
// Calendar
// ============================================================================

export async function createSunday(options: {
  id?: string;
  date: string;
  type?: SundayType;
  conductingUserId?: string;
  speakingSlots?: number;
  notes?: string;
  fastSundayPinned?: boolean;
  // WHEN somebody said this Sunday's topics are decided (migration 078). Omitted means NOT
  // finalized, which is the starting state of every Sunday and what a scenario wants unless it is
  // about this column.
  //
  // A TIMESTAMP, never a boolean — a seed that wrote `true` could not express "finalized in
  // January and then edited in March", which is the case the auto-unfinalize rule turns on.
  topicsFinalizedAt?: string;
  // Migration 079. At most ONE of these two — the database's CHECK refuses both, so a seed that
  // sets both fails loudly rather than seeding a state the app cannot reach.
  referencesFinalizedAt?: string;
  referencesSkippedAt?: string;
}): Promise<string> {
  return insertRow("sundays", {
    id: options.id ?? testUuid(`sunday:${options.date}`),
    ward_id: TEST_WARD_ID,
    date: options.date,
    type: options.type ?? "standard",
    conducting_user_id: options.conductingUserId ?? null,
    speaking_slots: options.speakingSlots ?? 3,
    notes: options.notes ?? null,
    fast_sunday_pinned: options.fastSundayPinned ?? false,
    topics_finalized_at: options.topicsFinalizedAt ?? null,
    references_finalized_at: options.referencesFinalizedAt ?? null,
    references_skipped_at: options.referencesSkippedAt ?? null,
  });
}

// The three rows that make up ONE rotation, all sharing an effective_from AND a cadence. A
// rotation change inserts a whole new set rather than updating this one (migration 023), which
// is what makes "applies forward only" true by construction — so a scenario seeding two
// rotations calls this twice with different dates rather than editing rows in place. The same
// holds for a cadence change (migration 024, Part 1).
//
// `orgId` omitted is the BISHOPRIC's sacrament-meeting rotation, which is what a NULL org_id
// means in the database. Passing an organization id seeds that organization's own rotation.
export async function createConductingRotation(options: {
  effectiveFrom: string;
  userIds: [string | null, string | null, string | null];
  cadence?: RotationCadence;
  orgId?: string;
}): Promise<string[]> {
  const ids: string[] = [];

  for (const [index, userId] of options.userIds.entries()) {
    ids.push(
      await insertRow(
        "conducting_rotation",
        {
          ward_id: TEST_WARD_ID,
          org_id: options.orgId ?? null,
          position: index + 1,
          user_id: userId,
          effective_from: options.effectiveFrom,
          cadence: options.cadence ?? "weekly",
        },
        "ward_id,org_id,position,effective_from",
      ),
    );
  }

  return ids;
}

// Who conducts ONE organization's meeting on ONE Sunday. Seeding this row IS seeding an
// override — there is no is_override flag, exactly as there is none on
// sundays.conducting_user_id (migration 024, Part 4).
//
// `userId` omitted seeds "nobody assigned yet", which is a real state and what an unfilled
// rotation position resolves to.
export async function createSundayOrgConducting(options: {
  sundayId: string;
  orgId: string;
  userId?: string;
}): Promise<string> {
  return insertRow(
    "sunday_org_conducting",
    {
      ward_id: TEST_WARD_ID,
      sunday_id: options.sundayId,
      org_id: options.orgId,
      user_id: options.userId ?? null,
    },
    "ward_id,sunday_id,org_id",
  );
}

// ============================================================================
// Talk pipeline
// ============================================================================

// `lastAssignedAt` and `status` are what talks-c gave meaning to: the library sorts unused
// topics first and hides archived ones, so a scenario proving either needs to seed both. It is a
// DATE-time string the caller supplies rather than a relative offset, so a re-seed produces the
// same library rather than one that drifts a day each run.
export async function createTopic(options: {
  id?: string;
  title: string;
  category?: TopicCategory;
  description?: string;
  source?: TopicSource;
  status?: TopicStatus;
  lastAssignedAt?: string;
  suggestedScriptures?: string[];
  suggestedTalks?: string[];
}): Promise<string> {
  return insertRow("topics", {
    id: options.id ?? testUuid(`topic:${options.title}`),
    ward_id: TEST_WARD_ID,
    title: options.title,
    category: options.category ?? "doctrinal",
    description: options.description ?? null,
    suggested_scriptures: options.suggestedScriptures ?? null,
    suggested_talks: options.suggestedTalks ?? null,
    source: options.source ?? "manual",
    status: options.status ?? "active",
    last_assigned_at: options.lastAssignedAt ?? null,
  });
}

// The AI accept/reject queue (migration 028). Phase 5 is what will really write these; a
// scenario seeds them directly to stand in for it, which is the whole reason the queue could be
// proven before Phase 5 exists.
//
// The topic_candidates_review_pair CHECK refuses a reviewed row with no reviewer, so `reviewedBy`
// and `reviewedAt` move together — a seed that sets one fails loudly rather than producing a
// state the app can never reach.
export async function createTopicCandidate(options: {
  id?: string;
  title: string;
  category?: TopicCategory;
  description?: string;
  suggestedScriptures?: string[];
  suggestedTalks?: string[];
  status?: TopicCandidateStatus;
  reviewedBy?: string;
}): Promise<string> {
  const status = options.status ?? "pending";
  const isReviewed = status !== "pending";

  if (isReviewed && options.reviewedBy === undefined) {
    throw new Error(
      `createTopicCandidate("${options.title}") set status "${status}" with no reviewedBy. ` +
        "The topic_candidates_review_pair CHECK refuses a reviewed candidate with no reviewer.",
    );
  }

  return insertRow("topic_candidates", {
    id: options.id ?? testUuid(`topic_candidate:${options.title}`),
    ward_id: TEST_WARD_ID,
    title: options.title,
    category: options.category ?? "doctrinal",
    description: options.description ?? null,
    suggested_scriptures: options.suggestedScriptures ?? null,
    suggested_talks: options.suggestedTalks ?? null,
    status,
    reviewed_by: isReviewed ? (options.reviewedBy ?? null) : null,
    reviewed_at: isReviewed ? "2026-05-01T12:00:00.000Z" : null,
  });
}

// Migration 086: a talk's topic is its words, in `topic_title`. A seed written before then passes a
// library `topicId`; its title is copied onto the talk, exactly as the migration's backfill did,
// so every older scenario still shows its topics. `topicTitle` wins when both are given.
async function resolveSeedTopicTitle(options: {
  topicId?: string;
  topicTitle?: string;
}): Promise<string | null> {
  if (options.topicTitle !== undefined) return options.topicTitle;
  if (options.topicId === undefined) return null;

  const { data, error } = await getAdminClient()
    .from("topics")
    .select("title")
    .eq("id", options.topicId)
    .single();

  if (error) {
    throw new Error(`Could not read seeded topic ${options.topicId}: ${error.message}`);
  }

  return (data as { title: string }).title;
}

// A speaker is a ward member OR somebody invited from outside, never both — the
// assignments_speaker_exactly_one CHECK (migration 025) refuses a row with two, and a seed that
// sets both fails loudly rather than producing a state the app can never reach (ITER-004).
export async function createAssignment(options: {
  id?: string;
  sundayId: string;
  memberId?: string;
  externalSpeakerName?: string;
  externalSpeakerTitle?: string;
  topicId?: string;
  topicTitle?: string;
  assignmentType?: AssignmentType;
  pipelineStage?: PipelineStage;
  slotNumber?: number;
  slotLengthMinutes?: number;
  plannedBy?: string;
  requestOutcome?: RequestOutcome;
  requestNotes?: string;
  notifyMessage?: string;
  notifySentAt?: string;
  sundayConfirmedAt?: string;
  thankYouMessage?: string;
  thankYouSentAt?: string;
  // Both waiver columns move together or neither does — assignments_waiver_pair, migration 025.
  contactWaivedAt?: string;
  contactWaivedBy?: string;
  // Sacrament slice f2c (migration 085): a cancelled talk is a record every reader skips. Both
  // move together, as cancelSundayWork() writes them.
  cancelledAt?: string;
  cancelledReason?: "no_meeting" | "fast_sunday" | "slot_removed";
}): Promise<string> {
  return insertRow("assignments", {
    id: options.id ?? testUuid(`assignment:${options.sundayId}:${options.slotNumber ?? 1}`),
    ward_id: TEST_WARD_ID,
    sunday_id: options.sundayId,
    member_id: options.memberId ?? null,
    external_speaker_name: options.externalSpeakerName ?? null,
    external_speaker_title: options.externalSpeakerTitle ?? null,
    topic_id: options.topicId ?? null,
    topic_title: await resolveSeedTopicTitle(options),
    assignment_type: options.assignmentType ?? "sacrament_talk",
    pipeline_stage: options.pipelineStage ?? "plan",
    slot_number: options.slotNumber ?? 1,
    slot_length_minutes: options.slotLengthMinutes ?? 10,
    planned_by: options.plannedBy ?? null,
    request_outcome: options.requestOutcome ?? null,
    request_notes: options.requestNotes ?? null,
    notify_message: options.notifyMessage ?? null,
    notify_sent_at: options.notifySentAt ?? null,
    sunday_confirmed_at: options.sundayConfirmedAt ?? null,
    thank_you_message: options.thankYouMessage ?? null,
    thank_you_sent_at: options.thankYouSentAt ?? null,
    contact_waived_at: options.contactWaivedAt ?? null,
    contact_waived_by: options.contactWaivedBy ?? null,
    cancelled_at: options.cancelledAt ?? null,
    cancelled_reason: options.cancelledReason ?? null,
  });
}

// One bishopric member's decision on one assignment. assignment_approvals_one_per_user (UNIQUE
// on assignment_id, user_id) is what stops one seeded counselor filling a three-person gate
// alone, so building a 2-of-3 state means three DIFFERENT user ids — which is exactly the state
// that is tedious and error-prone to build by hand, and therefore worth seeding.
export async function createAssignmentApproval(options: {
  assignmentId: string;
  userId: string;
  approved: boolean;
  comment?: string;
}): Promise<string> {
  return insertRow("assignment_approvals", {
    ward_id: TEST_WARD_ID,
    assignment_id: options.assignmentId,
    user_id: options.userId,
    approved: options.approved,
    comment: options.comment ?? null,
  });
}

export async function createAssignmentComment(options: {
  assignmentId?: string;
  sundayId?: string;
  userId: string;
  comment: string;
  level: CommentLevel;
}): Promise<string> {
  return insertRow("assignment_comments", {
    ward_id: TEST_WARD_ID,
    assignment_id: options.assignmentId ?? null,
    sunday_id: options.sundayId ?? null,
    user_id: options.userId,
    comment: options.comment,
    level: options.level,
  });
}

// A reference attached to one TALK (migration 079). Defaults to `manual`, the only source that
// needs no knowledge document — a `search` row must name a real one, and the harness's hand-made
// vectors match no real query, so a scenario that wants search results uploads a document for
// real instead (plans/retros/ai-b-knowledge-and-retrieval.md).
export async function createTalkReference(options: {
  id?: string;
  assignmentId: string;
  kind: "scripture" | "talk" | "other";
  citation: string;
  source?: "search" | "manual";
  documentId?: string;
}): Promise<string> {
  return insertRow("talk_references", {
    id: options.id ?? testUuid(`talk-reference:${options.assignmentId}:${options.citation}`),
    ward_id: TEST_WARD_ID,
    assignment_id: options.assignmentId,
    kind: options.kind,
    citation: options.citation,
    source: options.source ?? "manual",
    document_id: options.documentId ?? null,
  });
}

// The stage's TIMESTAMPS are filled in from the stage, so a seeded `done` prayer is a prayer
// that was genuinely asked and confirmed rather than a row with a stage column set. Without
// them, canTransitionPrayer refuses to move a seeded prayer at all and the scenario dead-ends on
// its first press.
//
// One invocation and one benediction per Sunday — migration 028's unique index refuses a second,
// so a seed that assigns the same slot twice fails loudly.
export async function createPrayerAssignment(options: {
  id?: string;
  sundayId: string;
  memberId?: string;
  prayerType: PrayerType;
  stage?: PrayerStage;
  askedBy?: string;
}): Promise<string> {
  const stage = options.stage ?? "assign";

  const hasBeenAsked = stage === "ask" || stage === "confirm" || stage === "done";
  const hasBeenConfirmed = stage === "confirm" || stage === "done";

  return insertRow("prayer_assignments", {
    id: options.id ?? testUuid(`prayer:${options.sundayId}:${options.prayerType}`),
    ward_id: TEST_WARD_ID,
    sunday_id: options.sundayId,
    member_id: options.memberId ?? null,
    prayer_type: options.prayerType,
    stage,
    asked_by: hasBeenAsked ? (options.askedBy ?? null) : null,
    asked_at: hasBeenAsked ? "2026-05-01T12:00:00.000Z" : null,
    confirmed_at: hasBeenConfirmed ? "2026-05-02T12:00:00.000Z" : null,
  });
}

// ============================================================================
// Music and programs
// ============================================================================

// `aiSuggested` DEFAULTS TO FALSE, matching POST /api/hymns/select: a selection that does not say
// otherwise is a person's own choice, and a seed that could not distinguish the two would make
// scenario 036's "the accepted hymn is marked as AI-suggested, the searched ones are not" check
// unwalkable.
export async function createHymnSelection(options: {
  sundayId: string;
  hymnType: HymnType;
  hymnNumber: number;
  hymnTitle: string;
  selectedBy?: string;
  aiSuggested?: boolean;
}): Promise<string> {
  return insertRow("hymn_selections", {
    ward_id: TEST_WARD_ID,
    sunday_id: options.sundayId,
    hymn_type: options.hymnType,
    hymn_number: options.hymnNumber,
    hymn_title: options.hymnTitle,
    selected_by: options.selectedBy ?? null,
    ai_suggested: options.aiSuggested ?? false,
  });
}

export async function createMusicalNumber(options: {
  sundayId: string;
  performer: string;
  pieceTitle: string;
  notes?: string;
}): Promise<string> {
  return insertRow("musical_numbers", {
    ward_id: TEST_WARD_ID,
    sunday_id: options.sundayId,
    performer: options.performer,
    piece_title: options.pieceTitle,
    notes: options.notes ?? null,
  });
}

// A Sunday's chorister, organist and music submission (ITER-038, migration 089a). A person is a
// member OR a typed name, never both — the table's CHECK refuses both. `status` 'submitted' needs
// `submittedAt` and `submittedBy` and 'approved' needs `approvedAt`, as the CHECKs do; seed the
// states the app can reach, or the insert fails loudly.
export async function createSundayMusic(options: {
  sundayId: string;
  choristerMemberId?: string;
  choristerName?: string;
  organistMemberId?: string;
  organistName?: string;
  status?: "draft" | "submitted" | "approved";
  submittedAt?: string;
  submittedBy?: string;
  approvedAt?: string;
}): Promise<string> {
  return insertRow("sunday_music", {
    ward_id: TEST_WARD_ID,
    sunday_id: options.sundayId,
    chorister_member_id: options.choristerMemberId ?? null,
    chorister_name: options.choristerName ?? null,
    organist_member_id: options.organistMemberId ?? null,
    organist_name: options.organistName ?? null,
    status: options.status ?? "draft",
    submitted_at: options.submittedAt ?? null,
    submitted_by: options.submittedBy ?? null,
    approved_at: options.approvedAt ?? null,
  });
}

// `publicData` is the ONLY thing /public/[slug] can read, and `public_program` also requires
// `status = 'distributed'` AND a non-null projection. A scenario that seeds one without the other
// renders a 404, which looks exactly like a broken seed — set all three together or none.
//
// It is written out by hand in the scenario, the same way draftData is, and NOT built by calling
// toPublicProgram(): that module imports through the `@/` alias, which the seed runner does not
// resolve (only supabase/scripts/register.mjs teaches Node that alias, and `npm run seed` does not
// load it). Keep the shape in step with lib/program/publicProjection.ts — a projection the app
// cannot parse makes the page 404 with the reason only in the server log.
export async function createProgram(options: {
  id?: string;
  sundayId: string;
  status?: ProgramStatus;
  pdfUrl?: string;
  draftData?: Record<string, unknown>;
  publicData?: Record<string, unknown>;
  createdBy?: string;
  approvedBy?: string;
  approvedAt?: string;
  distributedAt?: string;
}): Promise<string> {
  return insertRow("programs", {
    id: options.id ?? testUuid(`program:${options.sundayId}`),
    ward_id: TEST_WARD_ID,
    sunday_id: options.sundayId,
    status: options.status ?? "draft",
    pdf_url: options.pdfUrl ?? null,
    draft_data: options.draftData ?? null,
    public_data: options.publicData ?? null,
    created_by: options.createdBy ?? null,
    approved_by: options.approvedBy ?? null,
    approved_at: options.approvedAt ?? null,
    distributed_at: options.distributedAt ?? null,
  });
}

export async function createPublicPage(options: {
  pageType: PublicPageType;
  slug: string;
  isActive?: boolean;
}): Promise<string> {
  return insertRow("public_pages", {
    ward_id: TEST_WARD_ID,
    page_type: options.pageType,
    slug: options.slug,
    is_active: options.isActive ?? true,
  });
}

// ============================================================================
// Visits
// ============================================================================

// A goal has NO PERIOD. It has a rolling cadence measured from each household's own last
// completed visit, plus a warning window and an optional, presentation-only deadline (ITER-018).
//
// A FIXTURE MUST NOT BE ABLE TO EXPRESS A STATE THE APP CANNOT CREATE. lib/validation/visit.ts
// requires the notice window to be strictly SHORTER than the cadence — a window as long as the
// cadence marks every household "approaching" forever — so the defaults here are a pair that
// satisfies it, and a scenario overriding one should think about the other.
export async function createVisitGoal(options: {
  org: TestOrgKey;
  title: string;
  targetType?: VisitTargetType;
  cadenceAmount?: number;
  cadenceUnit?: CadenceUnit;
  noticeAmount?: number;
  noticeUnit?: CadenceUnit;
  // Presentation only. It drives no arithmetic, and one in the past is a legitimate record of a
  // deadline that passed.
  deadline?: string;
  createdBy?: string;
  // ITER-055 bv4 (migration 102). A sweep carries no schedule, so the four interval columns are
  // written null for one whatever else is passed. An ended goal needs both `endedAt` and
  // `endReason` (a CHECK), and only one goal per organization may be active.
  kind?: "cadence" | "sweep";
  startedOn?: string;
  endedAt?: string;
  endReason?: "completed" | "set_aside";
}): Promise<string> {
  const isSweep = options.kind === "sweep";
  return insertRow("visit_goals", {
    ward_id: TEST_WARD_ID,
    org_id: TEST_ORG_IDS[options.org],
    title: options.title,
    target_type: options.targetType ?? "all_households",
    kind: options.kind ?? "cadence",
    ...(options.startedOn === undefined ? {} : { started_on: options.startedOn }),
    ended_at: options.endedAt ?? null,
    end_reason: options.endReason ?? null,
    cadence_amount: isSweep ? null : (options.cadenceAmount ?? 1),
    cadence_unit: isSweep ? null : (options.cadenceUnit ?? "year"),
    notice_amount: isSweep ? null : (options.noticeAmount ?? 2),
    notice_unit: isSweep ? null : (options.noticeUnit ?? "month"),
    deadline: options.deadline ?? null,
    created_by: options.createdBy ?? null,
  });
}

// One household given to one bishopric member under a goal (ITER-055 bv5, migration 103a). Seeded
// directly the way lib/visits/assignments.ts writes it; the app is what normally creates one. Pair
// it with createTodo({ visitAssignmentId }) for the "Visit the ___ family" to-do the app would add.
// One OPEN assignment per (household, organization) — a second collides.
export async function createVisitAssignment(options: {
  id?: string;
  org: TestOrgKey;
  householdId: string;
  goalId: string;
  assignedTo: string;
  assignedBy?: string;
}): Promise<string> {
  return insertRow("visit_assignments", {
    id: options.id ?? testUuid(`visit-assignment:${options.householdId}:${options.assignedTo}`),
    ward_id: TEST_WARD_ID,
    org_id: TEST_ORG_IDS[options.org],
    household_id: options.householdId,
    goal_id: options.goalId,
    assigned_to: options.assignedTo,
    assigned_by: options.assignedBy ?? null,
  });
}

// This organization's cadence for this household, overriding its goal. ABSENT means "use the
// goal" — there is no sentinel row meaning "default" — so a scenario that wants the default
// simply does not call this.
//
// `unique (household_id, org_id)` means one per pair. Two calls with the same pair collide.
export async function createHouseholdVisitCadence(options: {
  householdId: string;
  org: TestOrgKey;
  cadenceAmount: number;
  cadenceUnit: CadenceUnit;
  createdBy?: string;
}): Promise<string> {
  return insertRow("household_visit_cadences", {
    ward_id: TEST_WARD_ID,
    household_id: options.householdId,
    org_id: TEST_ORG_IDS[options.org],
    cadence_amount: options.cadenceAmount,
    cadence_unit: options.cadenceUnit,
    created_by: options.createdBy ?? null,
  });
}

// One household claimed by one organization as ITS OWN TO VISIT.
//
// ABSENT MEANS THE WHOLE WARD. There is no sentinel row meaning "everything", so a scenario that
// wants an un-narrowed organization simply does not call this — and an organization with NO rows
// here is measured against every visitable household in the ward, which is every organization's
// state before somebody narrows it (migration 052).
//
// THAT ASYMMETRY IS THE TRAP TO WATCH IN A FIXTURE. Calling this once for an organization does
// not "add one household" — it narrows that organization to exactly that household, and every
// other family disappears from its dashboard. Seed the whole intended set, or none of it.
//
// `unique (household_id, org_id)` means one per pair. Two calls with the same pair collide.
export async function createHouseholdStewardship(options: {
  householdId: string;
  org: TestOrgKey;
  createdBy?: string;
}): Promise<string> {
  return insertRow("household_stewardships", {
    ward_id: TEST_WARD_ID,
    household_id: options.householdId,
    org_id: TEST_ORG_IDS[options.org],
    created_by: options.createdBy ?? null,
  });
}

// `recordedBy` is WHO TYPED IT IN, and it is deliberately not "who went". visits-d split the two
// because they are frequently different people — a secretary records the visits their presidency
// made. Who WENT is seeded separately with createVisitParticipant(), and a visit with NO
// participants is a legitimate fixture that reads "Nobody recorded as visiting".
export async function createVisitLog(options: {
  id?: string;
  org: TestOrgKey;
  // TRUE writes `org_id = null`, which is how POST /api/visits stores a visit the BISHOPRIC
  // records (ITER-055 P1). `org` still names the id the fallback uses; pass "bishopric".
  bishopricWithNoOrg?: boolean;
  householdId?: string;
  recordedBy?: string;
  visitDate: string;
  visitType?: VisitType;
  // Defaults to `completed`, matching migration 046. An `attempted` visit is shown on the record
  // and counted towards no goal, so a scenario that needs the distinction must set it.
  outcome?: VisitOutcome;
  // "Visited, but still needs a visit" (ITER-055 bv3). Only with a completed outcome — migration
  // 101's CHECKs refuse anything else, so a fixture cannot seed a state the app cannot produce.
  needsAnotherReason?: VisitNeedsAnotherReason;
  // How an attempt went. Only with an attempted outcome.
  attemptDetail?: VisitAttemptDetail;
  arrangement?: VisitArrangement;
  sharedNotes?: string;
  flaggedForWardCouncil?: boolean;
  // Seeding an ALREADY-SENT flag is the only way to reach the re-flag path in one sitting: the
  // route notifies on false -> true only while flag_sent_at is null, so a fixture that left it
  // null would make "flagging again sends nothing" untestable by hand (07-visits.md §Step 3).
  flagSentAt?: string;
  // "Discuss in bishopric meeting" (ITER-055 bv7, migration 108b). A stamp needs the request too —
  // 108b's CHECK refuses one alone.
  discussInBishopric?: boolean;
  bishopricDiscussedAt?: string;
}): Promise<string> {
  return insertRow("visit_logs", {
    id: options.id ?? testUuid(`visit:${options.org}:${options.visitDate}`),
    ward_id: TEST_WARD_ID,
    org_id: options.bishopricWithNoOrg ? null : TEST_ORG_IDS[options.org],
    household_id: options.householdId ?? null,
    recorded_by: options.recordedBy ?? null,
    visit_date: options.visitDate,
    visit_type: options.visitType ?? "in_home",
    outcome: options.outcome ?? "completed",
    needs_another_visit: options.needsAnotherReason !== undefined,
    needs_another_reason: options.needsAnotherReason ?? null,
    attempt_detail: options.attemptDetail ?? null,
    arrangement: options.arrangement ?? "drop_in",
    shared_notes: options.sharedNotes ?? null,
    flagged_for_ward_council: options.flaggedForWardCouncil ?? false,
    flag_sent_at: options.flagSentAt ?? null,
    discuss_in_bishopric: options.discussInBishopric ?? false,
    bishopric_discussed_at: options.bishopricDiscussedAt ?? null,
  });
}

// EXACTLY ONE of userId, memberId and label. Migration 046's `visit_participants_one_identity`
// CHECK refuses anything else, so a fixture that set two would fail at the insert rather than
// seed a state the app cannot produce.
//
// `org` must match the parent visit's organization: the column is denormalized from the visit so
// the RLS policy can be the same shape as visit_logs', and a fixture that disagreed would seed a
// participant an org leader could read on a visit they cannot.
export async function createVisitParticipant(options: {
  org: TestOrgKey;
  visitLogId: string;
  userId?: string;
  memberId?: string;
  label?: string;
}): Promise<string> {
  return insertRow("visit_participants", {
    ward_id: TEST_WARD_ID,
    org_id: TEST_ORG_IDS[options.org],
    visit_log_id: options.visitLogId,
    user_id: options.userId ?? null,
    member_id: options.memberId ?? null,
    label: options.label ?? null,
  });
}

// `scheduledFor` is an ISO INSTANT, not a date-only string — an appointment is the one thing in
// this app stored as a timestamptz, because "Tuesday at seven" is the point of arranging one.
//
// A PAST `scheduledFor` left at status `scheduled` is the MISSED fixture, and it is the only way
// to reach that state: "missed" is computed on read and cannot be produced by clicking.
export async function createVisitAppointment(options: {
  id?: string;
  org: TestOrgKey;
  householdId?: string;
  scheduledFor: string;
  status?: AppointmentStatus;
  visitLogId?: string;
  madeBy?: string;
  notes?: string;
}): Promise<string> {
  return insertRow("visit_appointments", {
    id: options.id ?? testUuid(`appointment:${options.org}:${options.scheduledFor}`),
    ward_id: TEST_WARD_ID,
    org_id: TEST_ORG_IDS[options.org],
    household_id: options.householdId ?? null,
    scheduled_for: options.scheduledFor,
    status: options.status ?? "scheduled",
    visit_log_id: options.visitLogId ?? null,
    made_by: options.madeBy ?? null,
    notes: options.notes ?? null,
  });
}

// Per-user read and bookmark state for the return-and-report feed.
//
// SEEDING IS THE ONLY WAY TO REACH THE STATE THIS SCENARIO NEEDS. Per-user read state is invisible
// until two people have looked at the SAME feed, and arranging that by hand means signing in
// twice, tapping a precise number of tiles, and signing back. `readAt` left undefined seeds a
// bookmark on a report the user has not opened — a row with read_at null and flagged true, which
// is exactly the case that proves isRead is a question about the timestamp rather than about the
// row existing.
//
// `flagged` is the PRIVATE per-user bookmark, NOT `visit_logs.flagged_for_ward_council`. Same word
// in the database, unrelated meanings (lib/reports/types.ts).
export async function createReportReadStatus(options: {
  userId: string;
  reportType: ReportType;
  reportId: string;
  readAt?: string;
  bookmarked?: boolean;
}): Promise<string> {
  return insertRow(
    "report_read_status",
    {
      ward_id: TEST_WARD_ID,
      user_id: options.userId,
      report_type: options.reportType,
      report_id: options.reportId,
      read_at: options.readAt ?? null,
      flagged: options.bookmarked ?? false,
    },
    "user_id,report_type,report_id",
  );
}

// The author is the only person who will ever be able to read this back through the app
// (CLAUDE.md rule 5), so userId is required rather than optional.
// One organization's visits shared with another (ITER-055, migration 099). The viewer's leaders may
// READ the owner's visits; nothing else. A grant for the Bishopric's visits names `bishopric` as
// the owner even though those visits are stored with no organization.
export async function createVisitOrgSharing(options: {
  owner: TestOrgKey;
  viewer: TestOrgKey;
}): Promise<string> {
  return insertRow("visit_org_sharing", {
    ward_id: TEST_WARD_ID,
    owner_org_id: TEST_ORG_IDS[options.owner],
    viewer_org_id: TEST_ORG_IDS[options.viewer],
  });
}

export async function createVisitPrivateNote(options: {
  visitLogId: string;
  userId: string;
  notes: string;
}): Promise<string> {
  return insertRow("visit_private_notes", {
    ward_id: TEST_WARD_ID,
    visit_log_id: options.visitLogId,
    user_id: options.userId,
    notes: options.notes,
  });
}

// ============================================================================
// Youth activities
// ============================================================================

// A PROFILE IS A **TEAM** NOW, AND IT NAMES NO YOUNG PERSON AT ALL (migration 062).
//
// `memberId` used to be REQUIRED here, on migration 054b's reasoning that "a profile that names no
// youth is not a profile". THAT INVERTED IN youth-j: `youth_activity_profiles.member_id` is
// dropped (migration 063) and who is on a team lives in `activity_roster`. A profile with nobody
// on it is not only legitimate, it is the state ITER-033's own flow passes through between
// "import once" and "assign each youth" — so a scenario that seeds one is describing a real ward
// rather than an impossible one.
//
// Use createActivityRoster() below to put young people on it.
//
// ---------------------------------------------------------------------------
// `memberId` SURVIVES AS AN OPTIONAL CONVENIENCE MEANING "A TEAM OF ONE"
// ---------------------------------------------------------------------------
// Supplying it writes the profile AND ONE `activity_roster` ROW — which is EXACTLY what migration
// 062b's backfill did to every profile that already existed. So a seed written before youth-j
// still describes the same ward it always described, and its scenario's checks still mean what
// they meant; the shape is real rather than a compatibility shim.
//
// A scenario about a REAL TEAM — several young people on one schedule, which is the shape youth-j
// exists for — should leave this out and call createActivityRoster() per player, because that is
// the only way to give them different windows.
//
// `org` is OPTIONAL AND ABSENT MEANS THE WHOLE WARD — the same absent-is-the-default idiom
// household_stewardships and household_visit_cadences use. A ward-wide profile is a legitimate
// state that policy 054d permits on purpose, and it is what a ward council member with no
// organization writes.
export async function createYouthActivityProfile(options: {
  id?: string;
  // See the header: absent means a team with nobody on it yet, which is a legitimate and normal
  // state. Present means a team of exactly one.
  memberId?: string;
  activityName: string;
  activityType?: ActivityType;
  schoolOrg?: string;
  seasonSchedule?: string;
  notes?: string;
  org?: TestOrgKey;
  enteredBy?: string;
  // Migration 060. ABSENT MEANS THE SEASON IS RUNNING, which is the ordinary state of every
  // profile and the state every row written before this column existed reads as.
  //
  // Setting it produces a FINISHED SEASON: its pills leave /youth, its young person keeps their
  // card with a "Nothing running" line, and its numbers move to /youth/history/[member_id]. That
  // is a state a tester cannot build by hand without first playing out a whole season, which is
  // why a scenario about closing one has to be able to start from an already-closed profile.
  closedAt?: string;
}): Promise<string> {
  const profileId = await insertRow("youth_activity_profiles", {
    id: options.id ?? testUuid(`profile:${options.activityName}`),
    ward_id: TEST_WARD_ID,
    org_id: options.org ? TEST_ORG_IDS[options.org] : null,
    activity_name: options.activityName,
    activity_type: options.activityType ?? "sport",
    school_org: options.schoolOrg ?? null,
    season_schedule: options.seasonSchedule ?? null,
    notes: options.notes ?? null,
    entered_by: options.enteredBy ?? null,
    closed_at: options.closedAt ?? null,
  });

  // THE TEAM OF ONE, written here so an older seed keeps describing the ward it described. Both
  // dates are absent, which means the whole schedule — the same row migration 062b's backfill
  // produced for every profile that already existed.
  if (options.memberId !== undefined) {
    await createActivityRoster({
      profileId,
      memberId: options.memberId,
      addedBy: options.enteredBy,
    });
  }

  return profileId;
}

// `eventDate` MUST CARRY AN OFFSET OR `Z`. It is a timestamptz, and a bare `2026-09-04T19:30`
// is four o'clock in no particular place — the app's own validator refuses one
// (lib/validation/youth.ts), so a seed that wrote one would put the harness and the app on
// different clocks.
//
// The status set is migration 056a's, which is 054c's minus one: `covered` and `uncovered` went
// because the clock decides coverage, and `completed` went for the same reason — an event in the
// past is completed by the clock too. What is left is the pair a PERSON knows: it is coming up,
// or it was called off. A called-off game stays on the list, marked, because the record that it
// was ever scheduled is what "why did nobody go?" needs.
// TWO YOUNG PEOPLE, ONE GAME (migration 059a). An occasion is IDENTITY AND NOTHING ELSE — no
// title, no date, no place — because all three already live on the event rows it links and a
// second copy could disagree with the first.
//
// A scenario builds one here when it needs to START from a joined game. The ordinary state of
// every event in a ward is `occasionId` absent, which means "this game is only this young
// person's" — there is no sentinel occasion meaning "alone".
export async function createActivityOccasion(options: {
  id?: string;
  createdBy?: string;
} = {}): Promise<string> {
  return insertRow("activity_occasions", {
    id: options.id ?? testUuid(`occasion:${options.createdBy ?? "ward"}`),
    ward_id: TEST_WARD_ID,
    created_by: options.createdBy ?? null,
  });
}

export async function createActivityEvent(options: {
  id?: string;
  profileId?: string;
  title: string;
  eventDate: string;
  eventType?: "home" | "away" | "tbd";
  location?: string;
  status?: "upcoming" | "cancelled";
  // Migration 059b. ABSENT MEANS THIS GAME IS ONLY THIS YOUNG PERSON'S, which is the ordinary
  // state of nearly every row — the same absent-means-default idiom `org` uses on a profile.
  occasionId?: string;
  // Migration 055. Leaving all four at their defaults produces a HAND-ENTERED event, which is
  // what createActivityEvent has always meant — `calendar_id` and `source_uid` both null is
  // exactly the shape slice B's re-import is forbidden from matching.
  //
  // Setting `calendarId` and `sourceUid` produces a row that LOOKS LIKE ONE AN IMPORT WROTE,
  // which is what a "already imported, then edited by hand" scenario needs to reach a state that
  // takes several minutes through the UI.
  allDay?: boolean;
  calendarId?: string;
  sourceUid?: string;
  sourceRecurrenceId?: string;
  // NO `youthAttended`. It moved to activity_event_participation in migration 062d, because an
  // event serves a whole TEAM and marking one player absent must not touch anybody else at the
  // same game. Use createActivityParticipation() below.
}): Promise<string> {
  return insertRow("activity_events", {
    id: options.id ?? testUuid(`event:${options.title}:${options.eventDate}`),
    ward_id: TEST_WARD_ID,
    profile_id: options.profileId ?? null,
    calendar_id: options.calendarId ?? null,
    title: options.title,
    event_date: options.eventDate,
    event_type: options.eventType ?? "tbd",
    location: options.location ?? null,
    status: options.status ?? "upcoming",
    all_day: options.allDay ?? false,
    source_uid: options.sourceUid ?? null,
    source_recurrence_id: options.sourceRecurrenceId ?? null,
    occasion_id: options.occasionId ?? null,
  });
}

// WHO IS ON A TEAM, AND THE WINDOW THEY WERE ON IT FOR (migration 062a).
//
// BOTH DATES ABSENT MEANS THE WHOLE SCHEDULE, which is the ordinary case and the one a scenario
// wants unless it is specifically about somebody joining or leaving mid-season. There is no
// sentinel date meaning "from the start".
//
// SETTING ONE REACHES A STATE A WALK CANNOT BUILD IN A SENSIBLE ORDER: proving that a youth who
// left in February is not measured on March's games needs a season already part-played, and
// proving that their team-mate's percentage did NOT move needs both on one schedule.
//
// `startedOn` and `endedOn` are `date` strings, "YYYY-MM-DD" — days, not instants. The comparison
// against an event's timestamptz happens in the WARD'S zone, in lib/youth/roster.ts.
export async function createActivityRoster(options: {
  id?: string;
  profileId: string;
  memberId: string;
  startedOn?: string;
  endedOn?: string;
  addedBy?: string;
}): Promise<string> {
  return insertRow("activity_roster", {
    id: options.id ?? testUuid(`roster:${options.profileId}:${options.memberId}`),
    ward_id: TEST_WARD_ID,
    profile_id: options.profileId,
    member_id: options.memberId,
    started_on: options.startedOn ?? null,
    ended_on: options.endedOn ?? null,
    added_by: options.addedBy ?? null,
  });
}

// WHETHER ONE YOUNG PERSON IS TAKING PART IN ONE EVENT (migration 062d).
//
// THREE STATES, AND THE THIRD IS **NOT CALLING THIS AT ALL**. No row means nobody has said, which
// is the ordinary state of nearly every (youth, event) pair — so a scenario seeds one of these
// only where the point is an exception that has already been recorded.
//
// `takingPart: false` is what takes the game out of that young person's support percentage and
// out of the coverage model FOR THEM ALONE; their team-mates at the same game are untouched,
// which is the behaviour youth-j exists to make possible and which a seed is the only cheap way
// to reach.
export async function createActivityParticipation(options: {
  id?: string;
  eventId: string;
  memberId: string;
  takingPart: boolean;
  recordedBy?: string;
}): Promise<string> {
  return insertRow("activity_event_participation", {
    id: options.id ?? testUuid(`participation:${options.eventId}:${options.memberId}`),
    ward_id: TEST_WARD_ID,
    event_id: options.eventId,
    member_id: options.memberId,
    taking_part: options.takingPart,
    recorded_by: options.recordedBy ?? null,
  });
}

// ONE ICS CALENDAR PER PROFILE (slice B, Decision 5). `profile_id` and `source_type` are both
// NOT NULL as of migration 055c: a calendar belonging to no activity is orphaned, and a null
// source type maps to a value ActivitySourceType says cannot exist.
//
// `sourceUrl` stays null and there is no option for it. Slice B uploads a file and never fetches
// a URL server-side, which would be SSRF surface for no gain the phase plan asks for; a seed that
// wrote one would describe a state the app cannot produce.
export async function createActivityCalendar(options: {
  id?: string;
  profileId: string;
  sourceType?: ActivitySourceType;
  lastSyncedAt?: string;
}): Promise<string> {
  return insertRow("activity_calendars", {
    id: options.id ?? testUuid(`calendar:${options.profileId}`),
    ward_id: TEST_WARD_ID,
    profile_id: options.profileId,
    source_type: options.sourceType ?? "ics_upload",
    source_url: null,
    last_synced_at: options.lastSyncedAt ?? null,
  });
}

// SOMEBODY IS GOING TO THIS EVENT.
//
// `assignedBy` ABSENT MEANS THEY ADDED THEMSELVES, which is the same meaning the column carries in
// the app: a name there means somebody was asked, and the card renders "· asked by ⟨name⟩". A
// scenario that wants to test the bishopric's assign path must set it.
//
// MIGRATION 056b MAKES (event_id, user_id) UNIQUE, so seeding the same pair twice fails loudly
// with a constraint violation rather than quietly doubling a coverage count. That is the right
// failure — a scenario that wrote it twice was describing a state the app refuses.
export async function createActivityAttendee(options: {
  id?: string;
  eventId: string;
  userId: string;
  assignedBy?: string;
  // Slice D. ABSENT MEANS NOBODY HAS SAID EITHER WAY, which is a third state rather than a
  // defaulted false — "did not go" is a fact somebody stated, and a tile renders it in a warning
  // tone. A scenario that wants the "Did not attend" case must set it to `false` explicitly.
  confirmedAttendance?: boolean;
}): Promise<string> {
  return insertRow("activity_attendees", {
    id: options.id ?? testUuid(`attendee:${options.eventId}:${options.userId}`),
    ward_id: TEST_WARD_ID,
    event_id: options.eventId,
    user_id: options.userId,
    assigned_by: options.assignedBy ?? null,
    confirmed_attendance: options.confirmedAttendance ?? null,
  });
}

// A LEADER'S ACCOUNT OF AN EVENT THAT HAS ALREADY HAPPENED.
//
// `eventId` and `loggedBy` are REQUIRED as of migration 057a. They were nullable in migration 009
// only because Foundation B created every table before anything wrote to one: a log with no event
// is not a follow-up, and a log with no author cannot be edited by anybody, since every write
// policy names `logged_by`.
//
// MIGRATION 057a MAKES (event_id, logged_by) UNIQUE, so seeding the same pair twice fails loudly
// with a constraint violation rather than quietly giving one leader two follow-ups on one game.
// That is the right failure — a scenario that wrote it twice was describing a state the app
// refuses with a 409 and a sentence.
//
// `flagSentAt` is settable and is load-bearing for the flag transition: `flagged = true` with
// `flagSentAt` already stamped is the RE-FLAG case, which must NOT notify again, and it is
// impossible to reach through the UI without unflagging first. Setting it directly is the only way
// a scenario can start there.
export async function createActivityLog(options: {
  id?: string;
  eventId: string;
  loggedBy: string;
  sharedNotes?: string;
  flaggedForWardCouncil?: boolean;
  flagSentAt?: string;
}): Promise<string> {
  return insertRow("activity_logs", {
    id: options.id ?? testUuid(`activity-log:${options.eventId}:${options.loggedBy}`),
    ward_id: TEST_WARD_ID,
    event_id: options.eventId,
    logged_by: options.loggedBy,
    shared_notes: options.sharedNotes ?? null,
    flagged_for_ward_council: options.flaggedForWardCouncil ?? false,
    flag_sent_at: options.flagSentAt ?? null,
  });
}

export async function createActivityPrivateNote(options: {
  activityLogId: string;
  userId: string;
  notes: string;
}): Promise<string> {
  return insertRow("activity_private_notes", {
    ward_id: TEST_WARD_ID,
    activity_log_id: options.activityLogId,
    user_id: options.userId,
    notes: options.notes,
  });
}

// ============================================================================
// Goals, agendas, tithing
// ============================================================================

// `lastFulfilledAt` and `createdAt` are both settable, and both are load-bearing: goal status is
// computed from them (lib/goals/goalStatus.ts), so placing a goal either side of the 80% boundary
// or making one "never fulfilled and past its interval" is impossible without writing them
// directly. Added in talks-d.
//
// `status` writes the CACHED column, which is deliberately NOT what the app reads — the UI
// computes status on every read (04-talks-pipeline.md §Step 9). It defaults to a value that is
// often WRONG on purpose, so a scenario that finds the board agreeing with this column has found
// the compute-on-read rule being broken.
export async function createGoal(options: {
  id?: string;
  // The OWNING organization (migration 030). Omitted means a ward-level goal, which is
  // bishopric-only — not "visible to everyone". Distinct from targetType/targetId, which say what
  // the goal is ABOUT.
  orgId?: string;
  title: string;
  targetType?: "member" | "household" | "org" | "group";
  targetId?: string;
  desiredFrequencyMonths?: number;
  lastFulfilledAt?: string;
  createdAt?: string;
  notes?: string;
  status?: "on_track" | "due_soon" | "overdue";
}): Promise<string> {
  const hasTarget = options.targetType !== undefined && options.targetId !== undefined;

  return insertRow("goals", {
    id: options.id ?? testUuid(`goal:${options.title}`),
    ward_id: TEST_WARD_ID,
    org_id: options.orgId ?? null,
    title: options.title,
    target_type: hasTarget ? options.targetType : null,
    target_id: hasTarget ? options.targetId : null,
    desired_frequency_months: options.desiredFrequencyMonths ?? null,
    last_fulfilled_at: options.lastFulfilledAt ?? null,
    created_at: options.createdAt ?? undefined,
    notes: options.notes ?? null,
    status: options.status ?? "on_track",
  });
}

// One row of a member's speaking history. talks-d reads this table for the reliability profile,
// and the four pattern flags are computed from exactly these three fields plus the Sunday date
// the assignment carries (lib/assignments/reliabilityFlags.ts).
//
// `memberId` is REQUIRED because `assignment_history.member_id` is `not null` — an external
// speaker cannot have a history row, which is what keeps ITER-004's "speaker history is not
// distorted" true in the schema rather than in everybody's memory (talks-a Decision 3).
export async function createAssignmentHistory(options: {
  memberId: string;
  assignmentId?: string;
  outcome?: "accepted" | "declined" | "cancelled" | "completed";
  cancellationDaysNotice?: number;
  notes?: string;
  // Only for a decline (migration 083).
  declineReason?: "not_available" | "other";
}): Promise<string> {
  return insertRow("assignment_history", {
    ward_id: TEST_WARD_ID,
    member_id: options.memberId,
    assignment_id: options.assignmentId ?? null,
    outcome: options.outcome ?? "completed",
    cancellation_days_notice: options.cancellationDaysNotice ?? null,
    notes: options.notes ?? null,
    decline_reason: options.declineReason ?? null,
  });
}

export async function createAgenda(options: {
  id?: string;
  meetingType: MeetingType;
  meetingDate: string;
  status?: AgendaStatus;
  // jsonb — an ARRAY of sections in practice (lib/agendas/sections.ts's agendaTemplate()).
  sections?: unknown;
}): Promise<string> {
  return insertRow("agendas", {
    id: options.id ?? testUuid(`agenda:${options.meetingType}:${options.meetingDate}`),
    ward_id: TEST_WARD_ID,
    meeting_type: options.meetingType,
    meeting_date: options.meetingDate,
    status: options.status ?? "draft",
    sections: options.sections ?? null,
  });
}

// `assignedUserId` is the ACCOUNT an item is assigned to (migration 082). Seeding it does NOT
// create the linked to-do — that is lib/todos/sourceLinks.ts's job in the app — so a scenario
// seeds the to-do itself with createTodo({ actionItemId }).
export async function createActionItem(options: {
  id?: string;
  agendaId?: string;
  description: string;
  assignedTo?: string;
  assignedUserId?: string;
  completionReviewRequestedAt?: string;
  dueDate?: string;
  status?: "open" | "complete";
}): Promise<string> {
  return insertRow("action_items", {
    ...(options.id === undefined ? {} : { id: options.id }),
    ward_id: TEST_WARD_ID,
    agenda_id: options.agendaId ?? null,
    description: options.description,
    assigned_to: options.assignedTo ?? null,
    assigned_user_id: options.assignedUserId ?? null,
    completion_review_requested_at: options.completionReviewRequestedAt ?? null,
    due_date: options.dueDate ?? null,
    status: options.status ?? "open",
  });
}

// ---------------------------------------------------------------------------
// TO DO (migration 081) — owner-only, so a scenario asserting privacy seeds rows for TWO people
// and signs in as each. Written with the admin client, which is also the only way to seed a to-do
// that was ASSIGNED (`assignedBy`): no authenticated client may set that column (D3).
// ---------------------------------------------------------------------------
export async function createTodo(options: {
  id?: string;
  userId: string;
  title: string;
  notes?: string;
  tag?: string;
  doDate?: string;
  dueDate?: string;
  scheduledFor?: string;
  // "Schedule this" (p5-c): a `members` id in the test ward. Only meaningful with `scheduledFor`.
  scheduledWithMemberId?: string;
  completedAt?: string;
  assignedBy?: string;
  actionItemId?: string;
  sourceCompletedAt?: string;
  // A talk ask (migration 083): the to-do asks somebody to speak on this talk. Seeded directly the
  // way Send asks writes it; the app is what normally creates one.
  askAssignmentId?: string;
  // A Sunday's music (ITER-038, migration 089b): "Choose the music" or "Review the music". Both
  // together or neither.
  musicSundayId?: string;
  musicRole?: "choose" | "review";
  // A public Zoom sign-up (ITER-052 z3b, migration 096g): "Match ___ to the roster".
  zoomRegistrationId?: string;
  // A household visit assignment (ITER-055 bv5, migration 103b): "Visit the ___ family".
  visitAssignmentId?: string;
  // A follow-up from a visit (ITER-055 bv7, migration 108a): "From a visit to the ___ family".
  visitLogId?: string;
  createdAt?: string;
}): Promise<string> {
  return insertRow("todos", {
    id: options.id ?? testUuid(`todo:${options.userId}:${options.title}`),
    ward_id: TEST_WARD_ID,
    user_id: options.userId,
    assigned_by: options.assignedBy ?? null,
    title: options.title,
    notes: options.notes ?? null,
    tag: options.tag ?? null,
    do_date: options.doDate ?? null,
    due_date: options.dueDate ?? null,
    scheduled_for: options.scheduledFor ?? null,
    scheduled_with_member_id: options.scheduledWithMemberId ?? null,
    completed_at: options.completedAt ?? null,
    action_item_id: options.actionItemId ?? null,
    source_completed_at: options.sourceCompletedAt ?? null,
    ask_assignment_id: options.askAssignmentId ?? null,
    music_sunday_id: options.musicSundayId ?? null,
    music_role: options.musicRole ?? null,
    zoom_registration_id: options.zoomRegistrationId ?? null,
    visit_assignment_id: options.visitAssignmentId ?? null,
    visit_log_id: options.visitLogId ?? null,
    ...(options.createdAt === undefined ? {} : { created_at: options.createdAt }),
  });
}

export async function createTodoStep(options: {
  id?: string;
  todoId: string;
  label: string;
  position: number;
  doneAt?: string;
}): Promise<string> {
  return insertRow("todo_steps", {
    id: options.id ?? testUuid(`todo-step:${options.todoId}:${options.position}`),
    ward_id: TEST_WARD_ID,
    todo_id: options.todoId,
    label: options.label,
    position: options.position,
    done_at: options.doneAt ?? null,
  });
}

// `createdAt` is how a scenario interleaves automatic lines with notes: the timeline orders by it.
export async function createTodoLogEntry(options: {
  id?: string;
  todoId: string;
  kind: TodoLogKind;
  body?: string;
  createdAt: string;
}): Promise<string> {
  return insertRow("todo_log_entries", {
    id: options.id ?? testUuid(`todo-log:${options.todoId}:${options.createdAt}`),
    ward_id: TEST_WARD_ID,
    todo_id: options.todoId,
    kind: options.kind,
    body: options.body ?? null,
    created_at: options.createdAt,
  });
}

// No member linkage of any kind is possible here, by design (CLAUDE.md rule 10). If a
// scenario seems to need one, the scenario is wrong.
export async function createTithingSession(options: {
  id?: string;
  sessionDate: string;
  createdBy?: string;
}): Promise<string> {
  return insertRow("tithing_sessions", {
    id: options.id ?? testUuid(`tithing:${options.sessionDate}`),
    ward_id: TEST_WARD_ID,
    session_date: options.sessionDate,
    created_by: options.createdBy ?? null,
  });
}

export async function createTithingEntry(options: {
  sessionId: string;
  entryNumber: number;
  checks?: Array<{ amount: number; note?: string }>;
  bills?: Partial<
    Record<"bills_100" | "bills_50" | "bills_20" | "bills_10" | "bills_5" | "bills_2" | "bills_1", number>
  >;
  coins?: Partial<
    Record<"coins_dollar" | "coins_half" | "coins_quarter" | "coins_dime" | "coins_nickel" | "coins_penny", number>
  >;
}): Promise<string> {
  return insertRow("tithing_entries", {
    ward_id: TEST_WARD_ID,
    session_id: options.sessionId,
    entry_number: options.entryNumber,
    checks: options.checks ?? null,
    ...(options.bills ?? {}),
    ...(options.coins ?? {}),
  });
}

// ============================================================================
// AI platform
// ============================================================================

// `ai_settings` is APPEND-ONLY (migration 014): the row with the latest created_at is the active
// configuration. A scenario that seeds two versions is seeding a HISTORY, so `createdAt` is
// required rather than defaulted — two rows written a millisecond apart would give the walk no
// stable answer to "which one is Active".
//
// There is deliberately no update helper here, for the same reason lib/ai/queries.ts has none.
export async function createAiSettings(options: {
  id?: string;
  createdAt: string;
  savedBy?: string;
  toneVoice?: string;
  doctrinalEmphasis?: string;
  canonPriority?: StandardWork[];
  maxScriptureReferences?: number;
  scriptureNotes?: string;
  maxYearsOld?: number | null;
  maxConferenceTalks?: number;
  preferKnowledgeBase?: boolean;
  scope?: {
    sinceYears: number | null;
    speakerRoles: SpeakerRole[];
    savedFilterIds: string[];
  } | null;
  topicPreferences?: string;
  wardContext?: string;
  thankYouPreferences?: string;
}): Promise<string> {
  return insertRow("ai_settings", {
    id: options.id ?? testUuid(`ai_settings:${options.createdAt}`),
    ward_id: TEST_WARD_ID,
    tone_voice: options.toneVoice ?? null,
    doctrinal_emphasis: options.doctrinalEmphasis ?? null,
    scripture_preferences: {
      canonPriority: options.canonPriority ?? [],
      maxReferences: options.maxScriptureReferences ?? 3,
      relevanceNotes: options.scriptureNotes ?? null,
    },
    // `maxYearsOld: null` means NO recency limit. It is not zero, and lib/ai/systemPrompt.ts
    // renders the two differently — a seed that confuses them changes what the walk is judging.
    conference_preferences: {
      maxYearsOld: options.maxYearsOld === undefined ? null : options.maxYearsOld,
      maxTalks: options.maxConferenceTalks ?? 3,
      preferKnowledgeBase: options.preferKnowledgeBase ?? true,
      // The CORPUS SCOPE, which is a different thing from maxYearsOld above and lives on a
      // different screen — this decides which talks are SEARCHED, that one asks the AI to prefer
      // recent ones among whatever it finds. null means the ward has never opened the scope
      // panel, which must retrieve exactly what a pre-ai-d ward retrieved.
      scope: options.scope ?? null,
    },
    topic_preferences: options.topicPreferences ?? null,
    ward_context: options.wardContext ?? null,
    thank_you_preferences: options.thankYouPreferences ?? null,
    saved_by: options.savedBy ?? null,
    created_at: options.createdAt,
  });
}

// ============================================================================
// Knowledge base
// ============================================================================

// EMBEDDINGS ARE HAND-WRITTEN UNIT VECTORS, NOT REAL ONES.
//
// A scenario that seeded real embeddings would have to call OpenAI on every `npm run seed`,
// which costs money, needs a network, and makes the walk's results different every time. A unit
// vector — 1 on one axis, 0 everywhere else — gives a similarity of exactly 1 against a query on
// the same axis and 0 against any other. That is enough to make "deactivating this document
// removes its passages from the next search" a visible, repeatable change.
//
// What it cannot do is make the RETRIEVAL TESTER return sensible results for a typed English
// query: a real query embedding will not align with any of these axes, so a hand-seeded corpus
// answers "nothing was close enough". Scenarios that need real retrieval must UPLOAD a document
// through the app, which embeds it for real. Scenario 022 does exactly that, which is why it
// seeds a corpus for the deactivate/delete half and uploads for the search half.
const EMBEDDING_DIMENSIONS = 1536;

export function unitEmbedding(axis: number): number[] {
  return Array.from({ length: EMBEDDING_DIMENSIONS }, (_, index) =>
    index === axis ? 1 : 0,
  );
}

// `speaker`, `speakerRole` and `conferenceDate` default to null, which is correct for the
// standard works and for anything that is not a conference talk.
//
// A `general_conference` document seeded WITHOUT them is the "Not filterable" case, and it is a
// real state worth seeding rather than a broken fixture: no filter can reach such a document, so
// per migration 033 it is silently ALWAYS INCLUDED. Scenario 026 seeds one deliberately.
export async function createKnowledgeDocument(options: {
  id?: string;
  title: string;
  typeTag?: KnowledgeTypeTag;
  status?: KnowledgeStatus;
  uploadedBy?: string;
  uploadedAt?: string;
  fileUrl?: string | null;
  speaker?: string | null;
  speakerRole?: SpeakerRole | null;
  conferenceDate?: string | null;
}): Promise<string> {
  return insertRow("knowledge_documents", {
    id: options.id ?? testUuid(`knowledge_document:${options.title}`),
    ward_id: TEST_WARD_ID,
    title: options.title,
    type_tag: options.typeTag ?? "other",
    speaker: options.speaker ?? null,
    speaker_role: options.speakerRole ?? null,
    conference_date: options.conferenceDate ?? null,
    // null unless a scenario says otherwise: a seeded document has no uploaded file behind it,
    // and pointing file_url at a storage object that was never written would make the delete
    // path log a spurious failure.
    file_url: options.fileUrl ?? null,
    status: options.status ?? "active",
    uploaded_by: options.uploadedBy ?? null,
    ...(options.uploadedAt ? { uploaded_at: options.uploadedAt } : {}),
  });
}

// `embeddingAxis: null` seeds a chunk whose embedding FAILED during ingest — the text is kept,
// and match_document_chunks (migration 031) must never return it. That is a real state worth
// seeding, not a broken fixture.
export async function createDocumentChunk(options: {
  documentId: string;
  content: string;
  chunkIndex: number;
  embeddingAxis?: number | null;
}): Promise<string> {
  const axis = options.embeddingAxis;

  return insertRow("document_chunks", {
    id: testUuid(`document_chunk:${options.documentId}:${options.chunkIndex}`),
    ward_id: TEST_WARD_ID,
    document_id: options.documentId,
    content: options.content,
    // pgvector's text input format is `[1,2,3]`, byte-identical to a JSON array.
    embedding:
      axis === null || axis === undefined ? null : JSON.stringify(unitEmbedding(axis)),
    chunk_index: options.chunkIndex,
  });
}

// A filter a ward taught the app once and reuses by ticking a box (migration 034).
//
// NULL MEANS "THIS AXIS IS NOT FILTERED", NEVER AN EMPTY ARRAY. `= any ('{}')` matches NOTHING,
// so an empty array would seed a filter that silently narrows the corpus to zero while reading
// as "no restriction" — migration 035's CHECK constraints refuse that shape, and a seed that
// tried it would fail at insert rather than produce a confusing scenario.
//
// `sourcePhrase` is what the user typed. Seeding one that DIFFERS from the label is the case
// worth seeding: the label alone does not tell you whether a filter is about a calling or a
// person, and the phrase is the only durable record of what was meant.
export async function createRetrievalFilter(options: {
  id?: string;
  label: string;
  sourcePhrase: string;
  speakerRoles?: SpeakerRole[];
  speakers?: string[];
  since?: string;
  createdBy?: string;
}): Promise<string> {
  return insertRow("retrieval_filters", {
    id: options.id ?? testUuid(`retrieval_filter:${options.label}`),
    ward_id: TEST_WARD_ID,
    label: options.label,
    source_phrase: options.sourcePhrase,
    speaker_roles: options.speakerRoles ?? null,
    speakers: options.speakers ?? null,
    since: options.since ?? null,
    created_by: options.createdBy ?? null,
  });
}


// ============================================================================
// Sacrament administration
// ============================================================================

export async function createSacramentRotationPool(options: {
  assignmentType: SacramentAssignmentType;
  memberIds: string[];
  createdBy?: string;
}): Promise<string> {
  return insertRow(
    "sacrament_rotation_pools",
    {
      ward_id: TEST_WARD_ID,
      assignment_type: options.assignmentType,
      member_ids: options.memberIds,
      created_by: options.createdBy ?? null,
    },
    "ward_id,assignment_type",
  );
}

export async function createSacramentAssignment(options: {
  sundayId: string;
  assignmentType: SacramentAssignmentType;
  memberIds: string[];
  isOverride?: boolean;
  overrideReason?: string;
}): Promise<string> {
  return insertRow(
    "sacrament_assignments",
    {
      ward_id: TEST_WARD_ID,
      sunday_id: options.sundayId,
      assignment_type: options.assignmentType,
      member_ids: options.memberIds,
      is_override: options.isOverride ?? false,
      override_reason: options.overrideReason ?? null,
    },
    "ward_id,sunday_id,assignment_type",
  );
}

// Exactly one active manager per ward (partial unique index, migration 018), so any existing
// active row is stood down first.
export async function setSacramentManager(options: {
  userId: string;
  memberId?: string;
  assignedBy?: string;
}): Promise<string> {
  const supabase = getAdminClient();

  const { error: standDownError } = await supabase
    .from("sacrament_assignment_managers")
    .update({ is_active: false })
    .eq("ward_id", TEST_WARD_ID)
    .eq("is_active", true);

  if (standDownError) {
    throw new Error(`Could not stand down the previous manager: ${standDownError.message}`);
  }

  return insertRow("sacrament_assignment_managers", {
    ward_id: TEST_WARD_ID,
    user_id: options.userId,
    member_id: options.memberId ?? null,
    assigned_by: options.assignedBy ?? null,
    is_active: true,
  });
}

// ============================================================================
// Notifications
// ============================================================================

// A ward created outside supabase/seed/ward.sql gets no notification_settings rows, and
// emitNotification() warns and sends nothing for an unknown key. Every scenario that expects
// a notification must call this first.
export const NOTIFICATION_TRIGGERS: Array<{ key: string; defaultRoles: Role[] }> = [
  { key: "plan_submitted", defaultRoles: ["bishop", "counselor"] },
  { key: "plan_approved", defaultRoles: ["bishop", "counselor", "executive_secretary"] },
  { key: "plan_change_requested", defaultRoles: ["bishop", "counselor"] },
  { key: "assignment_declined", defaultRoles: ["bishop", "counselor", "executive_secretary"] },
  { key: "message_approved_ready", defaultRoles: ["bishop", "counselor", "executive_secretary"] },
  { key: "sunday_confirmation_request", defaultRoles: ["bishop", "counselor", "executive_secretary"] },
  { key: "issue_flagged_post_sunday", defaultRoles: ["bishop", "counselor"] },
  { key: "appreciation_comments_ready", defaultRoles: ["bishop", "counselor"] },
  // A calendar change voided planning work. Migration 025 added this key and
  // supabase/seed/notification_triggers.sql has carried it since; this list had not, so every
  // harness ward silently dropped the notification and logged "Unknown notification trigger".
  // Surfaced by scenario 015, the first walkthrough to confirm a cancellation.
  { key: "assignment_reverted", defaultRoles: ["bishop", "counselor"] },
  { key: "admin_setting_changed", defaultRoles: ["bishop", "counselor"] },
  { key: "invite_declined", defaultRoles: ["bishop", "counselor"] },
  { key: "calling_sandbox_scenario_received", defaultRoles: ["bishop", "counselor"] },
  {
    key: "org_conducting_rotation_changed",
    defaultRoles: ["org_president", "org_counselor", "org_secretary"],
  },
  { key: "visit_overdue", defaultRoles: ["org_president", "org_counselor", "org_secretary"] },
  // Must match supabase/seed/notification_triggers.sql exactly, and that is ENFORCED by
  // tests/db/notification-triggers-seed.test.ts, which diffs this array against the seed file and
  // SPEC.md in both directions. A key added to the seed file without being added here fails that
  // test rather than going silent — silence being the whole problem, since the only symptom of a
  // missing row is a notification that never arrives.
  //
  // The comment that used to sit here said the same thing without a test behind it, and was wrong
  // by five keys while saying it.
  { key: "visit_flagged_for_ward_council", defaultRoles: ["executive_secretary"] },
  { key: "visit_companion_invited", defaultRoles: ["bishop", "counselor"] },
  { key: "new_household_added", defaultRoles: ["bishop", "counselor", "org_president", "ward_secretary"] },
  { key: "youth_activity_added", defaultRoles: ["org_president", "org_counselor", "org_secretary"] },
  { key: "youth_event_uncovered", defaultRoles: ["org_president", "org_counselor"] },
  { key: "youth_support_assigned", defaultRoles: ["org_president", "org_counselor", "org_secretary"] },
  { key: "youth_followup_prompt", defaultRoles: ["org_president", "org_counselor", "org_secretary"] },
  { key: "youth_followup_submitted", defaultRoles: ["org_president", "org_counselor"] },
  // Added in youth-d, AFTER walking scenario 056 found it missing. Flagging a follow-up stamped
  // `flag_sent_at`, wrote an audit row saying `notified: true`, and delivered NOTHING — because
  // emitNotification looks the trigger up in `notification_settings` and the harness ward had no
  // row for it. No error, no log, just nothing arriving: migration 036's warning, arriving in a
  // THIRD place that keeps a copy of this list.
  //
  // Migration 057d and supabase/seed/notification_triggers.sql both had it, so real wards were
  // never affected — 8 of them held the row while the harness ward did not. That is what makes
  // this list dangerous: it fails only in the harness, which is where the failure is supposed to
  // be caught.
  { key: "youth_activity_flagged_for_ward_council", defaultRoles: ["executive_secretary"] },
  // Missing since program-c, which is why scenario 035's "the sacrament program has gone out"
  // checklist line had never been reachable and scenario 031 recorded a defect it could not fix
  // in its own slice. Added by ITER-023 alongside the drift test.
  { key: "program_pending_approval", defaultRoles: ["bishop", "counselor"] },
  { key: "program_approved", defaultRoles: ["bishop", "counselor", "ward_secretary"] },
  { key: "program_changes_requested", defaultRoles: ["bishop", "counselor", "ward_secretary"] },
  { key: "program_distributed", defaultRoles: ["bishop", "counselor", "ward_secretary"] },
  { key: "agenda_published", defaultRoles: ["bishop", "counselor", "ward_council_member", "executive_secretary"] },
  { key: "agenda_email_distributed", defaultRoles: ["bishop", "counselor", "executive_secretary"] },
  { key: "sacrament_assignments_sent", defaultRoles: ["bishop", "counselor"] },
  { key: "sacrament_assignments_overdue", defaultRoles: ["bishop", "counselor"] },
  { key: "sacrament_manager_changed", defaultRoles: ["bishop", "counselor"] },
  { key: "music_topics_ready", defaultRoles: ["music_coordinator"] },
  { key: "music_submitted", defaultRoles: ["bishop", "counselor"] },
  { key: "music_sent_back", defaultRoles: ["music_coordinator"] },
  { key: "access_request_submitted", defaultRoles: [] },
  { key: "access_request_decided", defaultRoles: ["bishop", "counselor"] },
  { key: "access_app_wide_grant", defaultRoles: ["bishop", "counselor"] },
  { key: "youth_account_locked", defaultRoles: ["bishop", "counselor"] },
];

export async function seedNotificationTriggers(): Promise<number> {
  const { error } = await getAdminClient().from("notification_settings").upsert(
    NOTIFICATION_TRIGGERS.map((trigger) => ({
      ward_id: TEST_WARD_ID,
      trigger_key: trigger.key,
      default_roles: trigger.defaultRoles,
      is_globally_enabled: true,
    })),
    { onConflict: "ward_id,trigger_key" },
  );

  if (error) {
    throw new Error(`Could not seed notification triggers: ${error.message}`);
  }

  return NOTIFICATION_TRIGGERS.length;
}

export async function createNotification(options: {
  recipientUserId: string;
  triggerKey: string;
  title: string;
  body: string;
  readAt?: string | null;
}): Promise<string> {
  return insertRow("notifications", {
    ward_id: TEST_WARD_ID,
    recipient_user_id: options.recipientUserId,
    trigger_key: options.triggerKey,
    title: options.title,
    body: options.body,
    read_at: options.readAt ?? null,
  });
}

export async function optOutOfNotification(options: {
  userId: string;
  triggerKey: string;
}): Promise<string> {
  return insertRow(
    "notification_user_prefs",
    {
      ward_id: TEST_WARD_ID,
      user_id: options.userId,
      trigger_key: options.triggerKey,
      is_enabled: false,
    },
    "user_id,trigger_key",
  );
}

// ============================================================================
// Sacrament Planner (ITER-045, migration 093)
// ============================================================================

// One Planner document, stored exactly as the Planner writes it. `updated_by` is null, as it is
// for every imported row; a real save always names its writer.
export async function createPlannerDocument(options: {
  collection: string;
  documentId: string;
  data: Record<string, unknown>;
  layer?: "real" | "practice";
}): Promise<string> {
  return insertRow(
    "planner_documents",
    {
      ward_id: TEST_WARD_ID,
      layer: options.layer ?? "real",
      collection: options.collection,
      document_id: options.documentId,
      data: options.data,
    },
    "ward_id,layer,collection,document_id",
  );
}

// The agenda history the Planner shows on History and Meetings. Keyed by ward, so it has no `id`
// for insertRow to read back.
export async function setPlannerHistory(options: {
  agendaRows: unknown[];
  meetings: Record<string, unknown>;
  conducting: Record<string, unknown>;
}): Promise<void> {
  const { error } = await getAdminClient().from("planner_history").upsert(
    {
      ward_id: TEST_WARD_ID,
      agenda_rows: options.agendaRows,
      meetings: options.meetings,
      conducting: options.conducting,
    },
    { onConflict: "ward_id" },
  );
  if (error) throw new Error(`Could not seed planner_history: ${error.message}`);
}

// ============================================================================
// Zoom stream remote links (ITER-051, migration 094)
// ============================================================================

// The calling createTestUser() gave this person in the harness ward. Its id is derived exactly as
// upsertCalling() derives it.
export function testCallingId(userId: string, wardId: string = TEST_WARD_ID): string {
  return testUuid(`calling:${userId}:${wardId}`);
}

// Releases a person's calling in the harness ward, as endCalling() would, so a later seed can call
// somebody else to it.
export async function releaseTestCalling(userId: string): Promise<void> {
  const { error } = await getAdminClient()
    .from("ward_role_assignments")
    .update({ is_active: false, ended_on: new Date().toISOString().slice(0, 10) })
    .eq("id", testCallingId(userId));
  if (error) throw new Error(`Could not release the calling for ${userId}: ${error.message}`);
}

// One position's remote link, bound to the calling of `holderUserId`. `deactivatedReason` writes
// a turned-off row, which holds no URL (migration 094's constraint).
export async function createZoomRemoteLink(options: {
  position: "bishop" | "counselor_1" | "counselor_2" | "ward_clerk" | "executive_secretary";
  holderUserId: string;
  setBy: string;
  url?: string;
  deactivatedReason?: "holder_changed" | "turned_off";
}): Promise<string> {
  const off = options.deactivatedReason !== undefined;
  return insertRow(
    "zoom_remote_links",
    {
      ward_id: TEST_WARD_ID,
      position: options.position,
      url: off ? null : (options.url ?? `https://example.org/?remote=${options.position}`),
      holder_calling_id: testCallingId(options.holderUserId),
      set_by: options.setBy,
      deactivated_at: off ? new Date().toISOString() : null,
      deactivated_reason: options.deactivatedReason ?? null,
      deactivated_by: off ? options.setBy : null,
    },
    "ward_id,position",
  );
}

// ============================================================================
// Zoom join-link pool and invitees (ITER-053, migration 095)
// ============================================================================

// One placeholder link in the pool. Upserted on (ward_id, placeholder_email), so re-seeding the
// same scenario replaces rather than collides.
export async function createZoomJoinLink(options: {
  placeholderName: string;
  placeholderEmail: string;
  joinUrl: string;
  createdBy?: string;
  createdAt?: string;
}): Promise<string> {
  return insertRow(
    "zoom_join_links",
    {
      id: testUuid(`zoom-join-link:${options.placeholderEmail}`),
      ward_id: TEST_WARD_ID,
      placeholder_name: options.placeholderName,
      placeholder_email: options.placeholderEmail.toLowerCase(),
      join_url: options.joinUrl,
      created_by: options.createdBy ?? null,
      created_at: options.createdAt ?? new Date().toISOString(),
    },
    "ward_id,placeholder_email",
  );
}

// ============================================================================
// Zoom sign-ups (ITER-052, migration 096)
// ============================================================================

// A deterministic STATUS TOKEN for a seeded sign-up, so a walk can open that person's status page.
// 43 base64url characters, the shape migration 096's status function accepts; only its SHA-256 is
// stored, exactly as the app does it (lib/zoom/registrationTokens.ts).
export function testStatusToken(label: string): string {
  return createHash("sha256").update(`wlt-harness-token:${label}`).digest("base64url");
}

export function testStatusTokenHash(label: string): string {
  return createHash("sha256").update(testStatusToken(label)).digest("hex");
}

export async function createZoomRegistrationSettings(options: {
  isOpen?: boolean;
  autoApprove?: boolean;
  emailBishopricOnNew?: boolean;
}): Promise<void> {
  const { error } = await getAdminClient()
    .from("zoom_registration_settings")
    .upsert(
      {
        ward_id: TEST_WARD_ID,
        is_open: options.isOpen ?? true,
        auto_approve: options.autoApprove ?? false,
        email_bishopric_on_new: options.emailBishopricOnNew ?? true,
      },
      { onConflict: "ward_id" },
    );
  if (error) throw new Error(`Could not seed zoom_registration_settings: ${error.message}`);
}

export async function createZoomRegistrationQuestion(options: {
  prompt: string;
  kind: "yes_no" | "short_text";
  audience: "everyone" | "members" | "non_members";
  position: number;
  isRequired?: boolean;
  isActive?: boolean;
  // A follow-up (migration 097): asked only when this yes/no question is answered Yes.
  shownWhenYesTo?: string;
}): Promise<string> {
  return insertRow(
    "zoom_registration_questions",
    {
      id: testUuid(`zoom-registration-question:${options.prompt}`),
      ward_id: TEST_WARD_ID,
      prompt: options.prompt,
      kind: options.kind,
      audience: options.audience,
      position: options.position,
      is_required: options.isRequired ?? false,
      is_active: options.isActive ?? true,
      shown_when_yes_to: options.shownWhenYesTo ?? null,
    },
    "id",
  );
}

// A sign-up in any state. An approved one needs `inviteeId` (create the invitee first); its status
// token is testStatusToken(displayName).
export async function createZoomRegistration(options: {
  displayName: string;
  phone: string;
  email?: string;
  saysMember: boolean;
  status?: "pending" | "approved" | "declined";
  heldReason?: "approvals_on" | "daily_limit" | "same_phone" | null;
  answers?: { questionId: string; prompt: string; kind: "yes_no" | "short_text"; answer: string | boolean }[];
  referralCode: string;
  referredByRegistrationId?: string;
  inviteeId?: string;
  decidedBy?: string;
  declineNote?: string;
  createdAt?: string;
}): Promise<string> {
  const status = options.status ?? "pending";
  const createdAt = options.createdAt ?? new Date().toISOString();
  return insertRow(
    "zoom_registrations",
    {
      id: testUuid(`zoom-registration:${options.displayName}`),
      ward_id: TEST_WARD_ID,
      display_name: options.displayName,
      phone: options.phone,
      phone_digits: options.phone.replace(/\D/g, ""),
      email: options.email?.toLowerCase() ?? null,
      says_member: options.saysMember,
      answers: options.answers ?? [],
      status,
      held_reason: status === "pending" ? (options.heldReason ?? "approvals_on") : null,
      status_token_hash: testStatusTokenHash(options.displayName),
      referral_code: options.referralCode,
      referred_by_registration_id: options.referredByRegistrationId ?? null,
      invitee_id: options.inviteeId ?? null,
      decided_by: options.decidedBy ?? null,
      decided_at: status === "pending" ? null : createdAt,
      decline_note: options.declineNote ?? null,
      created_at: createdAt,
    },
    "id",
  );
}

// One bishopric member's answer on a pending sign-up (ITER-052 z3b). A decline is not a response:
// it decides the sign-up outright, so seed it with createZoomRegistration({ status: "declined" }).
export async function createZoomRegistrationResponse(options: {
  registrationId: string;
  userId: string;
  response: "approve" | "talk_first";
}): Promise<void> {
  // The table is keyed by (registration_id, user_id) and has no `id`, so insertRow() cannot read
  // one back.
  const { error } = await getAdminClient().from("zoom_registration_responses").upsert(
    {
      registration_id: options.registrationId,
      ward_id: TEST_WARD_ID,
      user_id: options.userId,
      response: options.response,
    },
    { onConflict: "registration_id,user_id" },
  );
  if (error) throw new Error(`Could not seed zoom_registration_responses: ${error.message}`);
}

// A person holding a link (pass `joinLinkId`) or waiting for one (omit it).
export async function createZoomInvitee(options: {
  displayName: string;
  memberId?: string;
  phone?: string;
  email?: string;
  notes?: string;
  assignedBy?: string;
  joinLinkId?: string;
  source?: "visit" | "self_registration";
}): Promise<string> {
  const given = options.joinLinkId !== undefined;
  return insertRow(
    "zoom_invitees",
    {
      id: testUuid(`zoom-invitee:${options.displayName}`),
      ward_id: TEST_WARD_ID,
      display_name: options.displayName,
      member_id: options.memberId ?? null,
      phone: options.phone ?? null,
      email: options.email?.toLowerCase() ?? null,
      notes: options.notes ?? null,
      source: options.source ?? "visit",
      assigned_by: options.assignedBy ?? null,
      join_link_id: options.joinLinkId ?? null,
      link_given_at: given ? new Date().toISOString() : null,
    },
    "id",
  );
}

// ============================================================================
// The ward's general Zoom link and who it was shared with (ITER-071, migration 109)
// ============================================================================

// One VERSION of the general link. `replacedAt` set makes it an earlier version; at most one per
// ward may be current (a partial unique index), so seed the replaced one first.
export async function seedZoomGeneralLink(options: {
  label: string;
  joinUrl: string;
  createdBy?: string;
  createdAt?: string;
  replacedAt?: string;
  replacedBy?: string;
}): Promise<string> {
  return insertRow(
    "zoom_general_links",
    {
      id: testUuid(`zoom-general-link:${options.label}`),
      ward_id: TEST_WARD_ID,
      join_url: options.joinUrl,
      created_by: options.createdBy ?? null,
      created_at: options.createdAt ?? new Date().toISOString(),
      replaced_at: options.replacedAt ?? null,
      replaced_by: options.replacedBy ?? null,
    },
    "id",
  );
}

// One hand-out of the general link. Exactly one of `displayName` (a person) or `eventName` (an
// event) may be given; neither means nobody was named — migration 109's recipient CHECK.
export async function seedZoomGeneralLinkShare(options: {
  label: string;
  generalLinkId: string;
  sharedBy?: string;
  sharedAt: string;
  memberId?: string;
  displayName?: string;
  eventName?: string;
  methods: readonly ("text" | "share" | "email" | "qr" | "download" | "copy")[];
  correctedBy?: string;
  correctedAt?: string;
}): Promise<string> {
  const recipientKind = options.eventName ? "event" : options.displayName ? "person" : "nobody";
  return insertRow(
    "zoom_general_link_shares",
    {
      id: testUuid(`zoom-general-link-share:${options.label}`),
      ward_id: TEST_WARD_ID,
      general_link_id: options.generalLinkId,
      shared_by: options.sharedBy ?? null,
      shared_at: options.sharedAt,
      recipient_kind: recipientKind,
      member_id: recipientKind === "person" ? (options.memberId ?? null) : null,
      display_name: recipientKind === "person" ? options.displayName : null,
      event_name: recipientKind === "event" ? options.eventName : null,
      methods: [...options.methods],
      corrected_by: options.correctedBy ?? null,
      corrected_at: options.correctedAt ?? null,
    },
    "id",
  );
}

// A bishopric member's calling sandbox (ITER-060, migration 110): one versioned document per
// (ward, user). The document must pass lib/validation/callingSandbox.ts's workspace schema, or the
// page refuses to read it — a seed builds it literally because the sandbox reducers import through
// the "@/" alias, which the harness cannot resolve. Upserted on (ward_id, user_id) so a re-seed
// replaces the document rather than failing on the unique key.
export async function createCallingSandboxWorkspace(options: {
  userId: string;
  document: Record<string, unknown>;
  version?: number;
}): Promise<string> {
  return insertRow(
    "calling_sandbox_workspaces",
    {
      id: testUuid(`calling-sandbox-workspace:${options.userId}`),
      ward_id: TEST_WARD_ID,
      user_id: options.userId,
      document: options.document,
      version: options.version ?? 1,
    },
    "ward_id,user_id",
  );
}
