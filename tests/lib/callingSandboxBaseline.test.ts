import { describe, expect, it } from "vitest";
import { buildBaseline, wholeMonthsBetween, type RosterRow } from "@/lib/callings/sandbox/baseline";
import { STANDARD_CALLINGS } from "@/lib/callings/sandbox/standardCallings";

// ITER-060 cs2: the sandbox's starting ward. Made-up names only.

function row(id: string, firstName: string, callings: string | null, overrides: Partial<RosterRow> = {}): RosterRow {
  return { id, firstName, lastName: "Testerson", gender: "male", category: "adult", callings, ...overrides };
}

const TODAY = "2026-12-03";

function seatsTitled(baseline: ReturnType<typeof buildBaseline>, title: string) {
  return baseline.callings.filter((calling) => calling.title === title);
}

describe("buildBaseline seats (P5)", () => {
  it("gives a vacant standard single-seat title one seat keyed by its title", () => {
    const baseline = buildBaseline({ formerMembers: [], members: [], today: TODAY });
    expect(seatsTitled(baseline, "Bishop")).toEqual([expect.objectContaining({ id: "Bishop", org: "Bishopric" })]);
    expect(baseline.callings).toHaveLength(STANDARD_CALLINGS.length);
  });

  it("gives a single-seat title held by one person the plain title as its id", () => {
    const baseline = buildBaseline({ formerMembers: [], members: [row("m-1", "Arlo", "Bishop")], today: TODAY });
    expect(seatsTitled(baseline, "Bishop").map((seat) => seat.id)).toEqual(["Bishop"]);
    expect(baseline.members[0].callingIds).toEqual(["Bishop"]);
  });

  it("gives a single-seat title held by two the plain id to the first by member id", () => {
    const baseline = buildBaseline({
      formerMembers: [],
      members: [row("m-2", "Bram", "Ward Clerk"), row("m-1", "Arlo", "Ward Clerk")],
      today: TODAY,
    });
    expect(seatsTitled(baseline, "Ward Clerk").map((seat) => seat.id).sort()).toEqual(["Ward Clerk", "Ward Clerk|m-2"]);
    expect(baseline.members.find((member) => member.id === "m-1")?.callingIds).toEqual(["Ward Clerk"]);
  });

  it("gives a many-holder title one member-keyed seat per holder", () => {
    const baseline = buildBaseline({
      formerMembers: [],
      members: [
        row("m-1", "Arlo", "Primary Teacher"),
        row("m-2", "Bram", "Primary Teacher"),
        row("m-3", "Cyd", "Primary Teacher"),
      ],
      today: TODAY,
    });
    expect(seatsTitled(baseline, "Primary Teacher").map((seat) => seat.id).sort()).toEqual([
      "Primary Teacher|m-1",
      "Primary Teacher|m-2",
      "Primary Teacher|m-3",
    ]);
  });

  it("puts an unknown title under Other, counts it and opens it to anyone", () => {
    const baseline = buildBaseline({
      formerMembers: [],
      members: [row("m-1", "Arlo", "Trek Manager/Scheduler"), row("m-2", "Bram", "Trek Manager/Scheduler")],
      today: TODAY,
    });
    expect(baseline.unknownTitleCount).toBe(1);
    for (const seat of seatsTitled(baseline, "Trek Manager/Scheduler")) {
      expect(seat).toMatchObject({ org: "Other", gender: "any", adultOnly: false, reportsTo: null });
    }
  });

  it("resolves reportsTo to the leader's seat id", () => {
    const baseline = buildBaseline({ formerMembers: [], members: [], today: TODAY });
    const counselor = seatsTitled(baseline, "Relief Society First Counselor")[0];
    expect(counselor.reportsTo).toBe("Relief Society President");
    expect(baseline.callings.some((calling) => calling.id === counselor.reportsTo)).toBe(true);
    expect(seatsTitled(baseline, "Bishopric Second Counselor")[0]).toMatchObject({ reportsTo: "Bishop", gender: "male" });
    expect(seatsTitled(baseline, "Primary President")[0].gender).toBe("female");
  });

  it("gives a member holding two callings both seats", () => {
    const baseline = buildBaseline({ formerMembers: [], members: [row("m-1", "Arlo", "Ward Clerk\nSunday School Teacher")], today: TODAY });
    expect(baseline.members[0].callingIds.sort()).toEqual(["Sunday School Teacher|m-1", "Ward Clerk"]);
  });

  it("files an unknown title under the organization its title starts with (decided walking scenario 110)", () => {
    const baseline = buildBaseline({
      formerMembers: [],
      members: [
        row("m-1", "Arlo", "Primary Teacher"),
        row("m-2", "Bram", "Sunday School Teacher"),
        row("m-3", "Cole", "Ward Bulletin Editor"),
        row("m-4", "Dane", "Primaryish Helper"),
      ],
      today: TODAY,
    });
    expect(seatsTitled(baseline, "Primary Teacher")[0]).toMatchObject({ org: "Primary", gender: "any", adultOnly: false, reportsTo: null });
    expect(seatsTitled(baseline, "Sunday School Teacher")[0].org).toBe("Sunday School");
    expect(seatsTitled(baseline, "Ward Bulletin Editor")[0].org).toBe("Other");
    expect(seatsTitled(baseline, "Primaryish Helper")[0].org).toBe("Other");
    expect(seatsTitled(baseline, "Ward Mission Leader")[0].org).toBe("Other");
    expect(baseline.unknownTitleCount).toBe(4);
  });

  it("sorts Bishopric first and Other last", () => {
    const baseline = buildBaseline({ formerMembers: [], members: [row("m-1", "Arlo", "Zebra Wrangler")], today: TODAY });
    expect(baseline.callings[0].org).toBe("Bishopric");
    expect(baseline.callings.at(-1)?.org).toBe("Other");
  });
});

describe("buildBaseline former members", () => {
  it("keeps somebody no longer active by name only, never as a member", () => {
    const baseline = buildBaseline({
      formerMembers: [{ id: "m-gone", firstName: "Ruby", lastName: "Leftward" }],
      members: [row("m-1", "Arlo", null)],
      today: TODAY,
    });
    expect(baseline.formerMembers).toEqual([{ id: "m-gone", name: "Ruby Leftward", firstName: "Ruby" }]);
    expect(baseline.members.map((member) => member.id)).toEqual(["m-1"]);
  });

  it("never lists an active member as a former one", () => {
    const baseline = buildBaseline({
      formerMembers: [{ id: "m-1", firstName: "Arlo", lastName: "Testerson" }],
      members: [row("m-1", "Arlo", null)],
      today: TODAY,
    });
    expect(baseline.formerMembers).toEqual([]);
  });
});

describe("buildBaseline members", () => {
  it("reads youth and children as not adult", () => {
    const baseline = buildBaseline({
      formerMembers: [],
      members: [row("m-1", "Arlo", null, { category: "youth" }), row("m-2", "Bram", null, { category: "child" })],
      today: TODAY,
    });
    expect(baseline.members.map((member) => member.adult)).toEqual([false, false]);
  });

  it("uses first and last name and sorts by it", () => {
    const baseline = buildBaseline({
      formerMembers: [],
      members: [row("m-1", "Cyd", null), row("m-2", "Arlo", null, { gender: null })],
      today: TODAY,
    });
    expect(baseline.members.map((member) => member.name)).toEqual(["Arlo Testerson", "Cyd Testerson"]);
    expect(baseline.members[0].gender).toBeNull();
  });

  it("measures tenure in whole months, only when LCR gave a date", () => {
    const baseline = buildBaseline({
      formerMembers: [],
      members: [row("m-1", "Arlo", "Ward Clerk (15 Nov 2025)\nSunday School Teacher")],
      today: TODAY,
    });
    expect(baseline.members[0].tenureMonths).toEqual({ "Ward Clerk": 12 });
  });
});

describe("wholeMonthsBetween", () => {
  it("counts across a year boundary", () => {
    expect(wholeMonthsBetween("2025-11-20", "2026-02-19")).toBe(2);
    expect(wholeMonthsBetween("2025-11-20", "2026-02-20")).toBe(3);
  });

  it("never goes below zero", () => {
    expect(wholeMonthsBetween("2027-01-01", "2026-12-03")).toBe(0);
  });
});
