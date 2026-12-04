// @vitest-environment node
import { describe, expect, it } from "vitest";
import { loadPlannerSlotRules, type MissionaryRecord } from "@/tests/helpers/plannerSlotRules";

// ITER-064 (plans/sacrament-planner-missionaries.md, H5): missionaries are individuals, grouped with
// their companions by area, run straight out of body.html.

const rules = loadPlannerSlotRules();

function missionary(name: string, area = "", active = true): MissionaryRecord {
  const [title, last] = name.split(" ");
  return { name, title, last, area, active };
}

describe("missionaryKey", () => {
  it("is the title and last name", () => {
    expect(rules.missionaryKey("Sister", "Kim")).toBe("Sister Kim");
    expect(rules.missionaryKey("Elder", "Park", "")).toBe("Elder Park");
  });

  it("adds the first name in brackets when one is given", () => {
    expect(rules.missionaryKey("Sister", "Kim", "Jane")).toBe("Sister Kim (Jane)");
  });

  it("trims and collapses spaces in every part", () => {
    expect(rules.missionaryKey(" Sister ", "  Van   Dyke ", "  Mary  Ann ")).toBe("Sister Van Dyke (Mary Ann)");
    expect(rules.missionaryKey("Elder", "Park", "   ")).toBe("Elder Park");
  });
});

describe("missionaryPrinted", () => {
  it("never carries the first name in brackets", () => {
    expect(rules.missionaryPrinted({ title: "Sister", last: "Kim" })).toBe("Sister Kim");
    const record = { ...missionary("Sister Kim"), name: "Sister Kim (Jane)", first: "Jane" };
    expect(rules.missionaryPrinted(record)).toBe("Sister Kim");
  });
});

describe("areaKey", () => {
  it("ignores case and surrounding spaces", () => {
    expect(rules.areaKey(" North ")).toBe("north");
    expect(rules.areaKey(undefined)).toBe("");
  });
});

describe("companionsOf", () => {
  it("pairs two missionaries with no area", () => {
    const list = [missionary("Sister Kim"), missionary("Sister Lee")];
    expect(rules.companionsOf("Sister Kim", list)).toEqual(["Sister Lee"]);
    expect(rules.companionsOf("Sister Lee", list)).toEqual(["Sister Kim"]);
  });

  it("keeps areas apart and orders companions by name", () => {
    const list = [
      missionary("Elder Young", "North"),
      missionary("Elder Adams", "North"),
      missionary("Elder Park", "North"),
      missionary("Elder Diaz", "South"),
    ];
    expect(rules.companionsOf("Elder Park", list)).toEqual(["Elder Adams", "Elder Young"]);
    expect(rules.companionsOf("Elder Diaz", list)).toEqual([]);
  });

  it("leaves out an inactive companion", () => {
    const list = [missionary("Sister Kim"), missionary("Sister Lee", "", false)];
    expect(rules.companionsOf("Sister Kim", list)).toEqual([]);
  });

  it("matches an area whatever its case and spaces", () => {
    const list = [missionary("Elder Park", "north "), missionary("Elder Adams", "North")];
    expect(rules.companionsOf("Elder Park", list)).toEqual(["Elder Adams"]);
  });

  it("returns nothing for somebody who is not an active missionary", () => {
    const list = [missionary("Sister Kim"), missionary("Sister Lee", "", false)];
    expect(rules.companionsOf("Smith, James", list)).toEqual([]);
    expect(rules.companionsOf("Sister Lee", list)).toEqual([]);
  });
});

describe("groupCompanions", () => {
  const pair = [missionary("Sister Kim"), missionary("Sister Lee")];

  it("pulls a split pair together at the first one's place", () => {
    expect(rules.groupCompanions(["Adams, Ann", "Sister Lee", "Brown, Bo", "Sister Kim", "Cole, Cy"], pair)).toEqual([
      "Adams, Ann",
      "Sister Lee",
      "Sister Kim",
      "Brown, Bo",
      "Cole, Cy",
    ]);
  });

  it("keeps everyone else in the order they came", () => {
    const names = ["Cole, Cy", "Adams, Ann", "Brown, Bo"];
    expect(rules.groupCompanions(names, pair)).toEqual(names);
  });

  it("does not add a companion the list filtered out", () => {
    expect(rules.groupCompanions(["Adams, Ann", "Sister Kim", "Brown, Bo"], pair)).toEqual([
      "Adams, Ann",
      "Sister Kim",
      "Brown, Bo",
    ]);
  });

  it("never lists a name twice", () => {
    const three = [missionary("Elder Adams", "North"), missionary("Elder Park", "North"), missionary("Elder Young", "North")];
    const out = rules.groupCompanions(["Elder Young", "Smith, Al", "Elder Park", "Elder Adams"], three);
    expect(out).toEqual(["Elder Young", "Elder Adams", "Elder Park", "Smith, Al"]);
    expect(new Set(out).size).toBe(out.length);
  });

  it("handles an empty list", () => {
    expect(rules.groupCompanions([], pair)).toEqual([]);
  });

  it("keeps two pairs apart, each where its first one ranks", () => {
    const two = [
      missionary("Elder Park", "North"),
      missionary("Elder Adams", "North"),
      missionary("Sister Kim", "South"),
      missionary("Sister Lee", "South"),
    ];
    expect(rules.groupCompanions(["Sister Lee", "Elder Adams", "Jones, Al", "Sister Kim", "Elder Park"], two)).toEqual([
      "Sister Lee",
      "Sister Kim",
      "Elder Adams",
      "Elder Park",
      "Jones, Al",
    ]);
  });
});

describe("findMissionaryClash", () => {
  const records = [missionary("Sister Kim"), missionary("Elder Park", "North", false)];

  it("finds no clash for a new name", () => {
    expect(rules.findMissionaryClash("Sister", "Lee", "", records)).toEqual({ kind: "none" });
  });

  it("offers the inactive record back rather than a second one (A3)", () => {
    expect(rules.findMissionaryClash("Elder", "Park", "", records)).toEqual({ kind: "inactive", record: records[1] });
  });

  it("refuses a name that is already active, whatever its case", () => {
    expect(rules.findMissionaryClash("Sister", "kim", "", records)).toEqual({ kind: "active", record: records[0] });
  });

  it("treats a different title as a different person", () => {
    expect(rules.findMissionaryClash("Elder", "Kim", "", records)).toEqual({ kind: "none" });
  });

  it("treats a first name as telling two missionaries apart", () => {
    expect(rules.findMissionaryClash("Sister", "Kim", "Jane", records)).toEqual({ kind: "none" });
  });
});
