import {
  createCallingSandboxWorkspace,
  createMember,
  createTestUser,
  ensureTestWard,
  seedNotificationTriggers,
} from "../../../infrastructure/seedUtils.ts";

// SEND A CALLING SANDBOX SCENARIO TO ANOTHER BISHOPRIC MEMBER (ITER-060, migration 110, slice cs4).
//
// The same four logins as scenario 110 on a smaller made-up roster. The bishop's saved sandbox is
// started on a live scenario named "Spring changes" with THREE moves, one of them into a custom
// calling ("Choir Librarian"), so a sent copy has to carry that calling with it. Both counselors
// start with no sandbox at all, so adding the copy is also their first save.
//
// Every row lives in the harness test ward, which `npm run seed:clean` deletes whole.

type Person = { firstName: string; lastName: string; gender: "male" | "female"; callings?: string };

export async function seed(): Promise<void> {
  await ensureTestWard({ name: "Harness Test Ward" });
  await seedNotificationTriggers();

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

  const people: Person[] = [
    { firstName: "Mark", lastName: "Andersen", gender: "male", callings: "Bishop (14 Jun 2022)" },
    { firstName: "Dana", lastName: "Whitmore", gender: "male", callings: "Bishopric First Counselor (14 Jun 2022)" },
    { firstName: "Owen", lastName: "Pryce", gender: "male", callings: "Bishopric Second Counselor (3 Sep 2023)" },
    { firstName: "Miguel", lastName: "Cortez", gender: "male", callings: "Elders Quorum President (2 Apr 2023)" },
    { firstName: "Jonah", lastName: "Petrie", gender: "male", callings: "Elders Quorum Secretary (16 Jul 2024)" },
    { firstName: "Hannah", lastName: "Price", gender: "female", callings: "Relief Society President (5 Nov 2021)" },
    { firstName: "Nora", lastName: "Quill", gender: "female", callings: "Primary First Counselor (8 Aug 2023)" },
    { firstName: "Fay", lastName: "Holden", gender: "female" },
    { firstName: "Grace", lastName: "Holt", gender: "female" },
    { firstName: "Ada", lastName: "Kimball", gender: "female" },
    { firstName: "Alan", lastName: "Baird", gender: "male" },
    { firstName: "Ben", lastName: "Carver", gender: "male" },
  ];

  const ids = new Map<string, string>();
  for (const person of people) {
    const id = await createMember({
      firstName: person.firstName,
      lastName: person.lastName,
      gender: person.gender,
      category: "adult",
      status: "active",
      callings: person.callings,
    });
    ids.set(`${person.firstName} ${person.lastName}`, id);
  }

  const memberId = (name: string): string => {
    const id = ids.get(name);
    if (!id) throw new Error(`Scenario 111 seeds no member named ${name}.`);
    return id;
  };

  const choirId = "custom-111-choir-librarian";
  const document = {
    schemaVersion: 1,
    started: true,
    finalized: false,
    customCallings: [
      {
        id: choirId,
        title: "Choir Librarian",
        org: "Custom",
        gender: "any",
        adultOnly: false,
        reportsTo: null,
        custom: true,
        enteredInLcr: false,
      },
    ],
    live: {
      id: "scenario-111-live",
      label: "Spring changes",
      parentId: null,
      roots: ["Primary President", choirId, "Elders Quorum Secretary"],
      personRoots: [],
      plannedStarts: [],
      receivedFrom: null,
      history: [
        {
          id: "event-111-fay",
          type: "assign",
          callingId: "Primary President",
          personId: memberId("Fay Holden"),
          fromCallingId: null,
        },
        { id: "event-111-grace", type: "assign", callingId: choirId, personId: memberId("Grace Holt"), fromCallingId: null },
        {
          id: "event-111-alan",
          type: "assign",
          callingId: "Elders Quorum Secretary",
          personId: memberId("Alan Baird"),
          fromCallingId: null,
        },
      ],
    },
    branches: [],
  };

  await createCallingSandboxWorkspace({ userId: bishop.id, document });

  console.log(`  ward, 4 users, ${people.length} members, the bishop's sandbox with "Spring changes" (3 moves)`);
}
