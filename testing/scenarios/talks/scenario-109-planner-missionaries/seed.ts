import {
  TEST_WARD_ID,
  createMember,
  createPlannerDocument,
  createTestUser,
  ensureTestWard,
  seedNotificationTriggers,
  setReleasedModules,
} from "../../../infrastructure/seedUtils.ts";

// MISSIONARIES IN THE SACRAMENT PLANNER (ITER-064, H5).
//
// Active and inactive missionaries with history, a shared missionary phone and a program already sent
// are slow to set up by hand, and nothing renders the Planner in a test. Dates are computed from today,
// as scenario 107's are, and document ids follow the Planner's own rules (a person and a hold by its
// hash(), a Sunday by its date), so a save from the screen updates the seeded row. Every name is fake.

function plannerHash(text: string): string {
  let value = 0x811c9dc5;
  for (const character of text) {
    value ^= character.codePointAt(0) ?? 0;
    value = Math.imul(value, 0x01000193) >>> 0;
  }
  return `k${value.toString(16)}-${[...text].length}`;
}

function addDays(date: string, days: number): string {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

function todayIso(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())).toISOString().slice(0, 10);
}

function nextSundayAfter(date: string): string {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, (7 - day) % 7 || 7);
}

const dayOfMonth = (date: string) => Number(date.slice(8));

// S1 and S2 are kept clear of a first Sunday, so neither starts as Fast & Testimony.
function firstClearSunday(from: string): string {
  let sunday = nextSundayAfter(from);
  while (dayOfMonth(sunday) < 8 || dayOfMonth(sunday) > 24) sunday = addDays(sunday, 7);
  return sunday;
}

const BISHOP_NAME = "Mark Andersen";
const COUNSELOR_NAME = "Dana Whitmore";
const SISTER_KIM = "Sister Kim";
const SISTER_LEE = "Sister Lee";
const ELDER_PARK = "Elder Park";
const ADDED_PERSON = "Farris, Brandon";
const OWEN = "Reed, Owen Paul";
const MISSIONARY_PHONE = "307-555-0199";

const TODAY = todayIso();
const S1 = firstClearSunday(TODAY);
const S2 = addDays(S1, 7);
const S4 = addDays(S2, 7);
const LAST_SUNDAY = addDays(TODAY, -(new Date(`${TODAY}T00:00:00Z`).getUTCDay() || 7));
const S3 = addDays(LAST_SUNDAY, -14);

const open = (id: string, role: string) => ({ id, role, name: "", topic: "", status: "open" });
const hymn = (id: string, role: string, number = "") => ({ id, role, number, title: "" });
const accepted = (id: string, role: string, name: string, topic = "") => ({ id, role, name, topic, status: "accepted", answeredBy: BISHOP_NAME });

// What today's code prints for S4 (ordinary members only), stored as the signature of what was sent.
// S4 must still read "sent" after this change, never "changed since sent".
const S4_SIGNATURE_AS_SENT = JSON.stringify([
  ["Opening Hymn", "#5"],
  ["Invocation", "Sister Laura Brooks"],
  ["Sacrament Hymn", ""],
  ["Speaker", "Brother Ken Tanaka"],
  ["Rest Hymn", ""],
  ["Speaker", "Sister Elise Moreau"],
  ["Closing Hymn", ""],
  ["Benediction", "Sister Lena Varga"],
]);

function missionary(title: "Elder" | "Sister", last: string, area: string, active: boolean) {
  const name = `${title} ${last}`;
  return createPlannerDocument({
    collection: "people",
    documentId: plannerHash(name),
    data: { name, missionary: true, title, last, first: "", area, active },
  });
}

export async function seed(): Promise<void> {
  await ensureTestWard({ name: "Harness Test Ward" });
  await seedNotificationTriggers();
  await setReleasedModules(TEST_WARD_ID, null);

  await createTestUser({ handle: "bishop", role: "bishop", org: "bishopric", firstName: "Mark", lastName: "Andersen" });
  await createTestUser({
    handle: "counselor",
    role: "counselor",
    org: "bishopric",
    counselorPosition: 1,
    firstName: "Dana",
    lastName: "Whitmore",
  });

  const members: [string, "male" | "female", string][] = [
    ["Brooks, Laura", "female", "1984-03-12"],
    ["Tanaka, Ken", "male", "1978-09-14"],
    ["Moreau, Elise", "female", "1988-01-27"],
    ["Varga, Lena", "female", "1982-08-19"],
    ["Holt, Simon", "male", "1975-05-02"],
    [OWEN, "male", "1985-01-08"],
  ];
  for (const [preferredName, gender, birthDate] of members) {
    const [lastName, firstName] = preferredName.split(", ");
    await createMember({ firstName, lastName, preferredName, gender, birthDate, phone: "307-555-0100" });
  }

  await createPlannerDocument({
    collection: "settings",
    documentId: "bishopric",
    data: {
      members: [
        { name: BISHOP_NAME, role: "Bishop" },
        { name: COUNSELOR_NAME, role: "1st Counselor" },
        { name: "Paul Hendry", role: "2nd Counselor" },
      ],
    },
  });
  await createPlannerDocument({
    collection: "settings",
    documentId: "rotation",
    data: { start: S3.slice(0, 7), order: [BISHOP_NAME] },
  });
  await createPlannerDocument({
    collection: "settings",
    documentId: "contacts",
    data: {
      musicCoordinator: "Laura Brooks",
      execSecretary: "Simon Holt",
      musicPhone: "",
      musicEmail: "",
      execPhone: "",
      execEmail: "",
      missionaryPhone: MISSIONARY_PHONE,
    },
  });

  await missionary("Sister", "Kim", "", true);
  await missionary("Sister", "Lee", "", true);
  await missionary("Elder", "Park", "North", false);
  await createPlannerDocument({
    collection: "people",
    documentId: plannerHash(ADDED_PERSON),
    data: { name: ADDED_PERSON, age: 34, phone: "307-555-0142" },
  });

  await createPlannerDocument({
    collection: "holds",
    documentId: plannerHash(OWEN),
    data: {
      name: OWEN,
      until: addDays(TODAY, 120),
      status: "on",
      addedBy: BISHOP_NAME,
      addedAt: addDays(TODAY, -10),
      log: [{ at: addDays(TODAY, -10), by: BISHOP_NAME, action: "Added", until: addDays(TODAY, 120) }],
    },
  });

  const sunday = (date: string, slots: unknown[], extra: Record<string, unknown> = {}) =>
    createPlannerDocument({
      collection: "sundays",
      documentId: date,
      data: { date, type: "Regular", notes: "", owner: BISHOP_NAME, v: 2, slots, ...extra },
    });

  await sunday(S1, [
    hymn("oh", "Opening Hymn"),
    open("o", "Opening Prayer"),
    hymn("sh", "Sacrament Hymn"),
    open("s0", "Speaker"),
    hymn("rh", "Rest Hymn"),
    open("s1", "Speaker"),
    hymn("ch", "Closing Hymn"),
    open("c", "Closing Prayer"),
  ]);
  await sunday(S2, [
    hymn("oh", "Opening Hymn"),
    open("o", "Opening Prayer"),
    hymn("sh", "Sacrament Hymn"),
    open("s0", "Speaker"),
    hymn("ch", "Closing Hymn"),
    open("c", "Closing Prayer"),
  ]);
  await sunday(S3, [
    hymn("oh", "Opening Hymn"),
    accepted("o", "Opening Prayer", "Holt, Simon"),
    hymn("sh", "Sacrament Hymn"),
    accepted("s0", "Speaker", ELDER_PARK, "Missionary work"),
    hymn("ch", "Closing Hymn"),
    accepted("c", "Closing Prayer", "Tanaka, Ken"),
  ]);
  await sunday(
    S4,
    [
      hymn("oh", "Opening Hymn", "5"),
      accepted("o", "Opening Prayer", "Brooks, Laura"),
      hymn("sh", "Sacrament Hymn"),
      accepted("s0", "Speaker", "Tanaka, Ken", "Gratitude"),
      hymn("rh", "Rest Hymn"),
      accepted("s1", "Speaker", "Moreau, Elise", "Hope"),
      hymn("ch", "Closing Hymn"),
      accepted("c", "Closing Prayer", "Varga, Lena"),
    ],
    { msgSent: { exec: { at: addDays(TODAY, -2), by: BISHOP_NAME, sig: S4_SIGNATURE_AS_SENT } } },
  );

  console.log(
    `  2 users, ${members.length} members, missionaries ${SISTER_KIM} and ${SISTER_LEE} (active), ${ELDER_PARK} (inactive). ` +
      `S1 ${S1} (2 open talks), S2 ${S2} (1 open talk), past S3 ${S3} (${ELDER_PARK} spoke), S4 ${S4} (sent to the executive secretary)`,
  );
}
