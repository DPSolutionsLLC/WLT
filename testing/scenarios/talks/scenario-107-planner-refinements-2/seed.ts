import {
  TEST_WARD_ID,
  createMember,
  createPlannerDocument,
  createTestUser,
  ensureTestWard,
  seedNotificationTriggers,
  setReleasedModules,
} from "../../../infrastructure/seedUtils.ts";

// SACRAMENT PLANNER REFINEMENTS, ROUND 2 (GROUP-06: ITER-066, ITER-065, ITER-061, ITER-062).
//
// Same-name people, a goes-by, a Sunday with references and a program already sent under the OLD
// full-name wording are all slow to make by hand. Dates are computed from today, as scenario 096's
// are, and document ids follow the Planner's own rules (a hold and a goes-by by its hash(), a Sunday
// by its date), so a save from the screen updates the seeded row. Every name is fake.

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

// S1 and the Sunday after it are both kept clear of a first Sunday, so neither starts as Fast & Testimony.
function firstClearSunday(from: string): string {
  let sunday = nextSundayAfter(from);
  while (dayOfMonth(sunday) < 8 || dayOfMonth(sunday) > 24) sunday = addDays(sunday, 7);
  return sunday;
}

function firstSundayOfFollowingMonth(date: string): string {
  const [year, month] = date.split("-").map(Number);
  let first = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
  while (new Date(`${first}T00:00:00Z`).getUTCDay() !== 0) first = addDays(first, 1);
  return first;
}

const BISHOP_NAME = "Mark Andersen";
const COUNSELOR_NAME = "Dana Whitmore";
const JAMES = "Smith, James Robert";
const JOHN_ROBERT = "Smith, John Robert";
const JOHN_ALAN = "Smith, John Alan";
const MARY_ANN = "Lee, Mary Ann";
const AMY = "Park, Amy Jo";
const OWEN = "Reed, Owen Paul";

const TODAY = todayIso();
const S1 = firstClearSunday(TODAY);
const S2 = addDays(S1, 7);
const S3 = firstSundayOfFollowingMonth(S2);
const S4 = addDays(S3, 7);
const P1 = addDays(TODAY, -(new Date(`${TODAY}T00:00:00Z`).getUTCDay() || 7));

const open = (id: string, role: string) => ({ id, role, name: "", topic: "", status: "open" });
const hymn = (id: string, role: string, number = "") => ({ id, role, number, title: "" });
const penciled = (id: string, role: string, name: string, topic = "") => ({ id, role, name, topic, status: "tentative" });

// What the program printed before 2026-11-29, with middle names. The Planner stores it as the
// signature of what was sent, so S1 must still read "sent" and never "changed since sent".
const S1_SIGNATURE_AS_SENT = JSON.stringify([
  ["Opening Hymn", "#2"],
  ["Invocation", "Sister Mary Ann Lee"],
  ["Sacrament Hymn", ""],
  ["Speaker", "Brother James Robert Smith"],
  ["Speaker", "Brother John Robert Smith"],
  ["Rest Hymn", ""],
  ["Speaker", "Brother John Alan Smith"],
  ["Closing Hymn", ""],
  ["Benediction", ""],
]);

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
    [JAMES, "male", "1975-04-11"],
    [JOHN_ROBERT, "male", "1968-09-30"],
    [JOHN_ALAN, "male", "1981-02-17"],
    [MARY_ANN, "female", "1979-06-05"],
    [AMY, "female", "1990-10-22"],
    [OWEN, "male", "1985-01-08"],
    ["Brooks, Laura", "female", "1984-03-12"],
    ["Tanaka, Ken", "male", "1978-09-14"],
    ["Moreau, Elise", "female", "1988-01-27"],
    ["Varga, Lena", "female", "1982-08-19"],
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
    data: { start: P1.slice(0, 7), order: [BISHOP_NAME] },
  });

  await createPlannerDocument({
    collection: "goesBy",
    documentId: plannerHash(MARY_ANN),
    data: { name: MARY_ANN, goesBy: "Mary Ann Lee", by: BISHOP_NAME, at: `${addDays(TODAY, -20)}T00:00:00.000Z` },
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

  await createPlannerDocument({
    collection: "sundays",
    documentId: S1,
    data: {
      date: S1,
      type: "Regular",
      notes: "",
      owner: BISHOP_NAME,
      v: 2,
      slots: [
        hymn("oh", "Opening Hymn", "2"),
        penciled("o", "Opening Prayer", MARY_ANN),
        hymn("sh", "Sacrament Hymn"),
        {
          id: "s0",
          role: "Speaker",
          name: JAMES,
          topic: "Faith in small things",
          status: "accepted",
          answeredBy: BISHOP_NAME,
          answeredAt: addDays(TODAY, -4),
          refs: [
            { url: "https://example.org/alma-32", label: "Alma 32", auto: false },
            { url: "https://example.org/a-talk", label: "https://example.org/a-talk", auto: true },
            { url: "", label: "The story his grandmother told", auto: false },
          ],
        },
        { ...penciled("s1", "Speaker", JOHN_ROBERT, "Serving quietly"), refs: [{ url: "https://example.org/mosiah-2", label: "Mosiah 2", auto: false }] },
        hymn("rh", "Rest Hymn"),
        penciled("s2", "Speaker", JOHN_ALAN),
        hymn("ch", "Closing Hymn"),
        open("c", "Closing Prayer"),
      ],
      msgSent: { exec: { at: addDays(TODAY, -2), by: BISHOP_NAME, sig: S1_SIGNATURE_AS_SENT } },
    },
  });
  await createPlannerDocument({
    collection: "sundays",
    documentId: S2,
    data: {
      date: S2,
      type: "Regular",
      notes: "",
      owner: BISHOP_NAME,
      v: 2,
      slots: [
        hymn("oh", "Opening Hymn"),
        open("o", "Opening Prayer"),
        hymn("sh", "Sacrament Hymn"),
        open("s0", "Speaker"),
        hymn("ch", "Closing Hymn"),
        open("c", "Closing Prayer"),
      ],
    },
  });
  // S3 has no document: a first Sunday renders as Fast & Testimony with no speaking slots.
  await createPlannerDocument({
    collection: "sundays",
    documentId: S4,
    data: {
      date: S4,
      type: "Stake Conference",
      notes: "",
      owner: BISHOP_NAME,
      v: 2,
      slots: [
        hymn("oh", "Opening Hymn"),
        open("o", "Opening Prayer"),
        hymn("sh", "Sacrament Hymn"),
        open("s0", "Speaker"),
        hymn("rh", "Rest Hymn"),
        open("s1", "Speaker"),
        hymn("ch", "Closing Hymn"),
        open("c", "Closing Prayer"),
      ],
    },
  });
  await createPlannerDocument({
    collection: "sundays",
    documentId: P1,
    data: {
      date: P1,
      type: "Regular",
      notes: "",
      owner: BISHOP_NAME,
      v: 2,
      slots: [
        { ...penciled("o", "Opening Prayer", "Brooks, Laura"), status: "accepted" },
        { ...penciled("s0", "Speaker", JAMES, "Hope"), status: "accepted", refs: [] },
        { ...penciled("s1", "Speaker", "Tanaka, Ken", "Gratitude"), status: "accepted", refs: [] },
        { ...penciled("c", "Closing Prayer", "Varga, Lena"), status: "accepted" },
      ],
    },
  });

  const consider = (id: string, kind: "talk" | "prayer", name: string, target: string, month: string) =>
    createPlannerDocument({
      collection: "considers",
      documentId: id,
      data: { id, kind, name, owner: BISHOP_NAME, target, month, topic: "", at: addDays(TODAY, -3) },
    });
  await consider("xharness107a", "talk", AMY, S2, S2.slice(0, 7));
  await consider("xharness107b", "talk", "Moreau, Elise", "", S2.slice(0, 7));

  console.log(
    `  2 users, ${members.length} members. S1 ${S1} (3 speakers, sent to the executive secretary), S2 ${S2} (1 open talk), ` +
      `S3 ${S3} (Fast, no document), S4 ${S4} (stake conference), past P1 ${P1}`,
  );
}
