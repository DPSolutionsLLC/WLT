import {
  createCallingSandboxWorkspace,
  createMember,
  createTestUser,
  ensureTestWard,
} from "../../../infrastructure/seedUtils.ts";

// THE BISHOPRIC'S CALLING SANDBOX ON A REALISTIC WARD (ITER-060, migration 110, slice cs3).
//
// About 60 made-up members whose LCR callings text has "(dd Mon yyyy)" start dates:
//   * a full bishopric, an Elders Quorum and a Relief Society presidency
//   * a Primary with NO President (a vacant standard seat), and "Primary Teacher" held by three
//   * Paul Nguyen holding two callings (Ward Clerk and Sunday School Teacher)
//   * "Ward Bulletin Editor", a title the app does not know (lands under Other)
//   * Gwen Albright, Relief Society Secretary since about four months ago (a gold tenure badge)
//   * eight youth, and Ruth Calder, who has MOVED OUT
// The bishop's saved sandbox is started, with one move that names Ruth (D2: struck through, Finalize
// blocked) and one saved branch, so Scenarios reads (2).
//
// Every row lives in the harness test ward, which `npm run seed:clean` deletes whole.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY = 24 * 60 * 60 * 1000;

function lcrDate(date: Date): string {
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

function since(text: string): string {
  return ` (${text})`;
}

type Person = {
  firstName: string;
  lastName: string;
  gender: "male" | "female";
  category?: "adult" | "youth";
  callings?: string;
  status?: "active" | "moved_out";
};

export async function seed(): Promise<void> {
  await ensureTestWard({ name: "Harness Test Ward" });

  const bishop = await createTestUser({
    handle: "bishop",
    role: "bishop",
    org: "bishopric",
    firstName: "Mark",
    lastName: "Andersen",
  });
  await createTestUser({
    handle: "counselor1",
    role: "counselor",
    org: "bishopric",
    counselorPosition: 1,
    firstName: "Dana",
    lastName: "Whitmore",
  });
  await createTestUser({
    handle: "counselor2",
    role: "counselor",
    org: "bishopric",
    counselorPosition: 2,
    firstName: "Owen",
    lastName: "Pryce",
  });
  await createTestUser({ handle: "clerk", role: "ward_secretary", firstName: "Sarah", lastName: "Brooks" });

  const fourMonthsAgo = lcrDate(new Date(Date.now() - 130 * DAY));

  const people: Person[] = [
    { firstName: "Mark", lastName: "Andersen", gender: "male", callings: `Bishop${since("14 Jun 2022")}` },
    { firstName: "Dana", lastName: "Whitmore", gender: "male", callings: `Bishopric First Counselor${since("14 Jun 2022")}` },
    { firstName: "Owen", lastName: "Pryce", gender: "male", callings: `Bishopric Second Counselor${since("3 Sep 2023")}` },
    {
      firstName: "Paul",
      lastName: "Nguyen",
      gender: "male",
      callings: `Ward Clerk${since("12 Mar 2024")}\nSunday School Teacher${since("3 Feb 2025")}`,
    },
    { firstName: "Victor", lastName: "Lane", gender: "male", callings: `Ward Executive Secretary${since("9 Jan 2023")}` },

    { firstName: "Miguel", lastName: "Cortez", gender: "male", callings: `Elders Quorum President${since("2 Apr 2023")}` },
    { firstName: "Henry", lastName: "Osei", gender: "male", callings: `Elders Quorum First Counselor${since("2 Apr 2023")}` },
    { firstName: "Isaac", lastName: "Ferrell", gender: "male", callings: `Elders Quorum Second Counselor${since("16 Jul 2024")}` },
    { firstName: "Jonah", lastName: "Petrie", gender: "male", callings: `Elders Quorum Secretary${since("16 Jul 2024")}` },

    { firstName: "Hannah", lastName: "Price", gender: "female", callings: `Relief Society President${since("5 Nov 2021")}` },
    { firstName: "Irene", lastName: "Mott", gender: "female", callings: `Relief Society First Counselor${since("5 Nov 2021")}` },
    { firstName: "Leah", lastName: "Sorensen", gender: "female", callings: `Relief Society Second Counselor${since("20 Jan 2024")}` },
    { firstName: "Gwen", lastName: "Albright", gender: "female", callings: `Relief Society Secretary${since(fourMonthsAgo)}` },

    { firstName: "Nora", lastName: "Quill", gender: "female", callings: `Primary First Counselor${since("8 Aug 2023")}` },
    { firstName: "Olive", lastName: "Reyes", gender: "female", callings: `Primary Second Counselor${since("8 Aug 2023")}` },
    { firstName: "Paige", lastName: "Stroud", gender: "female", callings: `Primary Secretary${since("1 Oct 2024")}` },
    { firstName: "Quinn", lastName: "Talbot", gender: "female", callings: `Primary Teacher${since("6 May 2024")}` },
    { firstName: "Rhea", lastName: "Upton", gender: "female", callings: `Primary Teacher${since("6 May 2024")}` },
    { firstName: "Simon", lastName: "Vance", gender: "male", callings: `Primary Teacher${since("17 Feb 2025")}` },

    { firstName: "Tess", lastName: "Wilder", gender: "female", callings: `Young Women President${since("11 Dec 2022")}` },
    { firstName: "Uma", lastName: "Xiong", gender: "female", callings: `Sunday School President${since("4 Mar 2025")}` },
    { firstName: "Vera", lastName: "Yates", gender: "female", callings: `Music Coordinator${since("30 Jun 2023")}` },
    { firstName: "Wade", lastName: "Zeller", gender: "male", callings: `Ward Mission Leader${since("19 Sep 2024")}` },
    { firstName: "Yara", lastName: "Boone", gender: "female", callings: `Ward Bulletin Editor${since("7 Jan 2025")}` },

    { firstName: "Ruth", lastName: "Calder", gender: "female", status: "moved_out" },

    { firstName: "Fay", lastName: "Holden", gender: "female" },
    { firstName: "Grace", lastName: "Holt", gender: "female" },
    { firstName: "Ada", lastName: "Kimball", gender: "female" },
    { firstName: "Beth", lastName: "Lowry", gender: "female" },
    { firstName: "Cora", lastName: "Mendez", gender: "female" },
    { firstName: "Della", lastName: "Nash", gender: "female" },
    { firstName: "Edie", lastName: "Orr", gender: "female" },
    { firstName: "Faith", lastName: "Pace", gender: "female" },
    { firstName: "Gina", lastName: "Rowe", gender: "female" },
    { firstName: "Hazel", lastName: "Saxon", gender: "female" },
    { firstName: "Ivy", lastName: "Tate", gender: "female" },
    { firstName: "June", lastName: "Udall", gender: "female" },
    { firstName: "Kara", lastName: "Voss", gender: "female" },
    { firstName: "Alan", lastName: "Baird", gender: "male" },
    { firstName: "Ben", lastName: "Carver", gender: "male" },
    { firstName: "Cal", lastName: "Dunn", gender: "male" },
    { firstName: "Dean", lastName: "Ellis", gender: "male" },
    { firstName: "Evan", lastName: "Frost", gender: "male" },
    { firstName: "Finn", lastName: "Gale", gender: "male" },
    { firstName: "Gus", lastName: "Hart", gender: "male" },
    { firstName: "Hugo", lastName: "Ives", gender: "male" },
    { firstName: "Ian", lastName: "Joyce", gender: "male" },
    { firstName: "Jack", lastName: "Kerr", gender: "male" },
    { firstName: "Kyle", lastName: "Lund", gender: "male" },
    { firstName: "Luke", lastName: "Moss", gender: "male" },
    { firstName: "Max", lastName: "Noble", gender: "male" },

    { firstName: "Ella", lastName: "Brooks", gender: "female", category: "youth" },
    { firstName: "Mia", lastName: "Carver", gender: "female", category: "youth" },
    { firstName: "Zoe", lastName: "Dunn", gender: "female", category: "youth" },
    { firstName: "Lily", lastName: "Ellis", gender: "female", category: "youth" },
    { firstName: "Ethan", lastName: "Brooks", gender: "male", category: "youth" },
    { firstName: "Noah", lastName: "Frost", gender: "male", category: "youth" },
    { firstName: "Liam", lastName: "Gale", gender: "male", category: "youth" },
    { firstName: "Owen", lastName: "Hart", gender: "male", category: "youth" },
  ];

  const ids = new Map<string, string>();
  for (const person of people) {
    const id = await createMember({
      firstName: person.firstName,
      lastName: person.lastName,
      gender: person.gender,
      category: person.category ?? "adult",
      status: person.status ?? "active",
      callings: person.callings,
    });
    ids.set(`${person.firstName} ${person.lastName}`, id);
  }

  const memberId = (name: string): string => {
    const id = ids.get(name);
    if (!id) throw new Error(`Scenario 110 seeds no member named ${name}.`);
    return id;
  };

  const liveId = "scenario-110-live";
  const document = {
    schemaVersion: 1,
    started: true,
    finalized: false,
    customCallings: [],
    live: {
      id: liveId,
      label: "Scenario",
      parentId: null,
      roots: ["Primary President"],
      personRoots: [],
      plannedStarts: [],
      receivedFrom: null,
      history: [
        {
          id: "event-110-fay",
          type: "assign",
          callingId: "Primary President",
          personId: memberId("Fay Holden"),
          fromCallingId: null,
        },
        {
          id: "event-110-ruth",
          type: "assign",
          callingId: "Primary Secretary",
          personId: memberId("Ruth Calder"),
          fromCallingId: null,
        },
      ],
    },
    branches: [
      {
        id: "branch-110-grace",
        label: "Primary President — Grace Holt",
        parentId: liveId,
        roots: ["Primary President"],
        personRoots: [],
        plannedStarts: [],
        receivedFrom: null,
        history: [
          {
            id: "event-110-grace",
            type: "assign",
            callingId: "Primary President",
            personId: memberId("Grace Holt"),
            fromCallingId: null,
          },
        ],
      },
    ],
  };

  await createCallingSandboxWorkspace({ userId: bishop.id, document });

  console.log(`  ward, 4 users, ${people.length} members (1 moved out), 1 saved sandbox with 1 branch`);
}
