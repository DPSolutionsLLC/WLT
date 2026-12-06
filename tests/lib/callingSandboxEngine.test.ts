import { describe, expect, it } from "vitest";
import { buildBaseline, type RosterRow } from "@/lib/callings/sandbox/baseline";
import {
  fromCallingIdFor,
  indexSandbox,
  isEligible,
  matchingScenarios,
  PICKER_CANDIDATE_LIMIT,
  pickerCandidates,
  replay,
  knownPerson,
  scenarioSummary,
  traceChain,
} from "@/lib/callings/sandbox/engine";
import type { SandboxEvent, SandboxScenario } from "@/lib/callings/sandbox/types";

// ITER-060 cs2: the replay engine. The prototype's ripple rules, the multi-holding rule and D2.
// Made-up names only.

function row(id: string, firstName: string, callings: string | null, overrides: Partial<RosterRow> = {}): RosterRow {
  return { id, firstName, lastName: "Sample", gender: "male", category: "adult", callings, ...overrides };
}

const BASELINE = buildBaseline({
  formerMembers: [],
  members: [
    row("m-bishop", "Arlo", "Bishop"),
    row("m-c1", "Bram", "Bishopric First Counselor"),
    row("m-c2", "Cole", "Bishopric Second Counselor"),
    row("m-new", "Dane", null),
    row("m-two", "Eli", "Ward Clerk\nSunday School Teacher"),
    row("m-rs", "Fay", "Relief Society President", { gender: "female" }),
    row("m-youth", "Gus", null, { category: "youth" }),
    row("m-unknown", "Hal", null, { gender: null }),
  ],
  today: "2026-12-03",
});
const INDEX = indexSandbox(BASELINE, []);

let eventCounter = 0;
function assign(callingId: string, personId: string, fromCallingId: string | null = null): SandboxEvent {
  eventCounter += 1;
  return { id: `event-${eventCounter}`, type: "assign", callingId, personId, fromCallingId };
}
function toggle(poolKind: "calling" | "member", key: string): SandboxEvent {
  eventCounter += 1;
  return { id: `event-${eventCounter}`, type: "toggle", poolKind, key };
}

function scenario(overrides: Partial<SandboxScenario> = {}): SandboxScenario {
  return {
    id: "scenario-1",
    label: "Scenario",
    parentId: null,
    roots: [],
    personRoots: [],
    plannedStarts: [],
    history: [],
    receivedFrom: null,
    ...overrides,
  };
}

describe("replay — the prototype's ripples", () => {
  it("starts from the ward as it is", () => {
    const draft = replay(INDEX, scenario({ roots: ["Bishop"], personRoots: ["m-new"] }));
    expect(draft.occupancy["Bishop"]).toBe("m-bishop");
    expect(draft.holdings["m-two"]).toHaveLength(2);
    expect(draft.vacantPool).toEqual({ Bishop: { status: "open", reason: null } });
    expect(draft.memberPool).toEqual({ "m-new": { status: "open", reason: null } });
    expect(draft.skipped).toEqual([]);
  });

  it("calling a new bishop displaces the old one and releases both counselors", () => {
    const draft = replay(INDEX, scenario({ roots: ["Bishop"], history: [assign("Bishop", "m-new")] }));
    expect(draft.occupancy["Bishop"]).toBe("m-new");
    expect(draft.vacantPool["Bishop"]).toBeUndefined();
    expect(draft.memberPool["m-bishop"]).toEqual({ status: "open", reason: null });
    for (const seat of ["Bishopric First Counselor", "Bishopric Second Counselor"]) {
      expect(draft.occupancy[seat]).toBeNull();
      expect(draft.vacantPool[seat]).toEqual({ status: "accepted", reason: "opened — Bishop changed" });
    }
    for (const person of ["m-c1", "m-c2"]) {
      expect(draft.memberPool[person]).toEqual({ status: "accepted", reason: "released — Bishop changed" });
    }
  });

  it("moving a counselor leaves their seat holding for the bishop", () => {
    const draft = replay(
      INDEX,
      scenario({ history: [assign("Elders Quorum President", "m-c1", "Bishopric First Counselor")] }),
    );
    expect(draft.occupancy["Bishopric First Counselor"]).toBeNull();
    expect(draft.vacantPool["Bishopric First Counselor"]).toEqual({
      status: "accepted",
      reason: "holding — awaiting a proposal from the Bishop",
    });
    expect(draft.holdings["m-c1"]).toEqual(["Elders Quorum President"]);
  });

  it("puts a displaced person who now holds nothing in the member pool, open", () => {
    const draft = replay(INDEX, scenario({ history: [assign("Relief Society President", "m-new")] }));
    expect(draft.memberPool["m-rs"]).toEqual({ status: "open", reason: null });
    expect(draft.holdings["m-rs"]).toEqual([]);
  });

  it("flips a pool entry with a toggle, and ignores a toggle on something not in a pool", () => {
    const flipped = replay(INDEX, scenario({ roots: ["Bishop"], history: [toggle("calling", "Bishop")] }));
    expect(flipped.vacantPool["Bishop"].status).toBe("accepted");
    const back = replay(INDEX, scenario({ roots: ["Bishop"], history: [toggle("calling", "Bishop"), toggle("calling", "Bishop")] }));
    expect(back.vacantPool["Bishop"].status).toBe("open");
    const ignored = replay(INDEX, scenario({ history: [toggle("member", "m-new")] }));
    expect(ignored.memberPool).toEqual({});
  });
});

describe("replay — somebody holding several callings", () => {
  it("adds a third calling without losing either of the other two", () => {
    const before = replay(INDEX, scenario());
    const fromCallingId = fromCallingIdFor(before, "m-two", "Elders Quorum Secretary");
    expect(fromCallingId).toBeNull();
    const draft = replay(INDEX, scenario({ history: [assign("Elders Quorum Secretary", "m-two", fromCallingId)] }));
    expect(draft.holdings["m-two"]).toHaveLength(3);
    expect(draft.occupancy["Ward Clerk"]).toBe("m-two");
  });

  it("moves somebody with one calling out of it", () => {
    expect(fromCallingIdFor(replay(INDEX, scenario()), "m-rs", "Primary President")).toBe("Relief Society President");
    expect(fromCallingIdFor(replay(INDEX, scenario()), "m-rs", "Relief Society President")).toBeNull();
    expect(fromCallingIdFor(replay(INDEX, scenario()), "m-new", "Bishop")).toBeNull();
  });

  it("keeps a displaced person who still holds another calling out of the member pool", () => {
    const draft = replay(INDEX, scenario({ history: [assign("Ward Clerk", "m-new")] }));
    expect(draft.memberPool["m-two"]).toBeUndefined();
    expect(draft.holdings["m-two"]).toEqual(["Sunday School Teacher|m-two"]);
  });
});

describe("replay — D2, somebody or something no longer on the ward list", () => {
  it("skips the move with its reason and still applies later moves", () => {
    const gonePerson = assign("Bishop", "m-moved-away");
    const goneCalling = assign("Retired Calling", "m-new");
    const later = assign("Bishop", "m-new");
    const draft = replay(INDEX, scenario({ history: [gonePerson, goneCalling, later] }));
    expect(draft.skipped).toEqual([
      { eventId: gonePerson.id, key: "m-moved-away", reason: "person_gone" },
      { eventId: goneCalling.id, key: "Retired Calling", reason: "calling_gone" },
    ]);
    expect(draft.occupancy["Bishop"]).toBe("m-new");
  });

  it("reports a starting point that disappeared", () => {
    const draft = replay(INDEX, scenario({ roots: ["Retired Calling", "Bishop"], personRoots: ["m-moved-away"] }));
    expect(draft.skipped).toEqual([
      { eventId: null, key: "Retired Calling", reason: "calling_gone" },
      { eventId: null, key: "m-moved-away", reason: "person_gone" },
    ]);
    expect(Object.keys(draft.vacantPool)).toEqual(["Bishop"]);
  });

  it("knows a custom calling", () => {
    const custom = {
      id: "custom-1",
      title: "Greeter",
      org: "Custom",
      gender: "any" as const,
      adultOnly: false,
      reportsTo: null,
      custom: true,
      enteredInLcr: false,
    };
    const draft = replay(indexSandbox(BASELINE, [custom]), scenario({ roots: ["custom-1"], history: [assign("custom-1", "m-new")] }));
    expect(draft.skipped).toEqual([]);
    expect(draft.occupancy["custom-1"]).toBe("m-new");
  });
});

describe("isEligible", () => {
  const bishop = INDEX.callings.get("Bishop");
  const greeterLike = INDEX.callings.get("Sunday School President");

  it("refuses a gendered calling to somebody with no gender on file", () => {
    expect(isEligible(INDEX.members.get("m-unknown"), bishop)).toBe(false);
    expect(isEligible(INDEX.members.get("m-unknown"), greeterLike)).toBe(true);
  });

  it("refuses a woman a male calling, and a youth an adult one", () => {
    expect(isEligible(INDEX.members.get("m-rs"), bishop)).toBe(false);
    expect(isEligible(INDEX.members.get("m-youth"), bishop)).toBe(false);
    expect(isEligible(INDEX.members.get("m-new"), bishop)).toBe(true);
  });
});

describe("pickerCandidates", () => {
  it("caps at 50 rows and reports the total", () => {
    const big = buildBaseline({
      formerMembers: [],
      members: Array.from({ length: 60 }, (_, position) => row(`m-${String(position).padStart(2, "0")}`, `Person${position}`, null)),
      today: "2026-12-03",
    });
    const index = indexSandbox(big, []);
    const result = pickerCandidates(index, replay(index, scenario()), "Bishop", { eligibleOnly: true, search: "" });
    expect(result.rows).toHaveLength(PICKER_CANDIDATE_LIMIT);
    expect(result.total).toBe(60);
  });

  it("leaves out the seat's holder and the ineligible, and narrows by name", () => {
    const draft = replay(INDEX, scenario());
    const eligible = pickerCandidates(INDEX, draft, "Bishop", { eligibleOnly: true, search: "" });
    expect(eligible.rows.map((candidate) => candidate.personId)).not.toContain("m-bishop");
    expect(eligible.rows.map((candidate) => candidate.personId)).not.toContain("m-rs");
    const everyone = pickerCandidates(INDEX, draft, "Bishop", { eligibleOnly: false, search: "fay" });
    expect(everyone.rows.map((candidate) => candidate.personId)).toEqual(["m-rs"]);
  });

  it("shows tenure only for somebody holding one calling they held at the paste", () => {
    const dated = buildBaseline({ formerMembers: [], members: [row("m-1", "Ivo", "Ward Clerk (1 Dec 2025)")], today: "2026-12-03" });
    const index = indexSandbox(dated, []);
    const [candidate] = pickerCandidates(index, replay(index, scenario()), "Bishop", { eligibleOnly: true, search: "" }).rows;
    expect(candidate).toMatchObject({ personId: "m-1", draftSeatIds: ["Ward Clerk"], tenureMonths: 12 });
  });
});

describe("matchingScenarios", () => {
  it("counts only the scenarios it is given, by root, move, toggle and person root", () => {
    const branches = [
      scenario({ id: "b-1", roots: ["Bishop"] }),
      scenario({ id: "b-2", history: [assign("Ward Clerk", "m-new")] }),
      scenario({ id: "b-3", personRoots: ["m-new"] }),
      scenario({ id: "b-4", history: [toggle("calling", "Bishop")] }),
    ];
    expect(matchingScenarios("calling", "Bishop", branches).map((entry) => entry.id)).toEqual(["b-1", "b-4"]);
    expect(matchingScenarios("person", "m-new", branches).map((entry) => entry.id)).toEqual(["b-2", "b-3"]);
    expect(matchingScenarios("calling", "Bishop", [])).toEqual([]);
  });
});

describe("traceChain and scenarioSummary", () => {
  it("follows moves linked through a shared calling or person", () => {
    const moves = [
      { callingId: "Bishop", personId: "m-c1", fromCallingId: "Bishopric First Counselor" },
      { callingId: "Bishopric First Counselor", personId: "m-new", fromCallingId: null },
      { callingId: "Ward Clerk", personId: "m-two", fromCallingId: null },
    ];
    const chain = traceChain("Bishop", null, moves);
    expect([...chain.callings].sort()).toEqual(["Bishop", "Bishopric First Counselor"]);
    expect([...chain.persons].sort()).toEqual(["m-c1", "m-new"]);
  });

  it("summarises the starting points", () => {
    expect(scenarioSummary(INDEX, { roots: [], plannedStarts: [] })).toBe("Scenario");
    expect(scenarioSummary(INDEX, { roots: ["Bishop", "Ward Clerk"], plannedStarts: [] })).toBe("Bishop + Ward Clerk");
    expect(scenarioSummary(INDEX, { roots: ["Bishop", "Ward Clerk", "Accompanist"], plannedStarts: [] })).toBe("Bishop +2 more");
  });

  it("names the decided pairs first (decided walking scenario 110)", () => {
    const plannedStarts = [{ callingId: "Bishop", personId: "m-c1" }];
    expect(scenarioSummary(INDEX, { roots: ["Relief Society President"], plannedStarts })).toBe(
      "Bram Sample → Bishop + Relief Society President",
    );
    expect(scenarioSummary(INDEX, { roots: [], plannedStarts })).toBe("Bram Sample → Bishop");
    expect(scenarioSummary(INDEX, { roots: ["Ward Clerk", "Accompanist"], plannedStarts })).toBe("Bram Sample → Bishop +2 more");
    expect(scenarioSummary(INDEX, { roots: [], plannedStarts: [{ callingId: "Bishop", personId: "m-nobody" }] })).toBe("Bishop");
  });
});

describe("knownPerson", () => {
  it("names an active member, then a former one, then nobody", () => {
    const withFormer = indexSandbox({ ...BASELINE, formerMembers: [{ id: "m-gone", name: "Ruby Sample", firstName: "Ruby" }] }, []);
    expect(knownPerson(withFormer, "m-c1")?.name).toBe("Bram Sample");
    expect(knownPerson(withFormer, "m-gone")).toEqual({ id: "m-gone", name: "Ruby Sample", firstName: "Ruby" });
    expect(knownPerson(withFormer, "m-nobody")).toBeNull();
  });
});
