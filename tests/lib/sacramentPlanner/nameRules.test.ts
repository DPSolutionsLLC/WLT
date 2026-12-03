// @vitest-environment node
import { describe, expect, it } from "vitest";
import { loadPlannerSlotRules } from "@/tests/helpers/plannerSlotRules";

// ITER-065 (plans/sacrament-planner-refinements-2.md, H2): how a ward-list name reads on a screen and
// on the program, run straight out of body.html.

const rules = loadPlannerSlotRules();

const JAMES = "Smith, James Robert";
const JOHN_ROBERT = "Smith, John Robert";
const JOHN_ALAN = "Smith, John Alan";

function mapOf(...people: (string | [string, string])[]) {
  return rules.nameMap(
    people.map((person) =>
      typeof person === "string" ? { name: person, goesBy: "" } : { name: person[0], goesBy: person[1] },
    ),
  );
}

describe("plainName", () => {
  it("drops the middle name and puts the first name first", () => {
    expect(rules.plainName(JAMES, "")).toBe("James Smith");
  });

  it("leaves a name with no comma as it was typed", () => {
    expect(rules.plainName("Brandon Lee Farris", "")).toBe("Brandon Lee Farris");
    expect(rules.plainName("Visiting speaker", "")).toBe("Visiting speaker");
  });

  it("puts the last name after a one-word goes-by", () => {
    expect(rules.plainName(JAMES, "Jim")).toBe("Jim Smith");
  });

  it("uses a goes-by with a space exactly as typed (A9)", () => {
    expect(rules.plainName("Lee, Mary Ann", "Mary Ann Lee")).toBe("Mary Ann Lee");
  });

  it("uses a goes-by alone when the name has no comma", () => {
    expect(rules.plainName("Brandon Farris", "Bran")).toBe("Bran");
  });

  it("keeps a last name of several words", () => {
    expect(rules.plainName("de la Cruz, Maria Elena", "")).toBe("Maria de la Cruz");
  });

  // Defect 107-D1: Who's Next searches this too, so first + last finds a person whatever they are shown as.
  it("gives the first and last name somebody would type, ignoring a goes-by", () => {
    expect(rules.plainName(JAMES, "").toLowerCase()).toContain("james smith");
    expect(rules.plainName(JOHN_ROBERT, "").toLowerCase()).toContain("john smith");
    expect(rules.plainName(JOHN_ALAN, "").toLowerCase()).toContain("john smith");
    expect(rules.plainName("Lee, Mary Ann", "").toLowerCase()).toContain("mary lee");
  });
});

describe("turnedName and middleInitial", () => {
  it("turns the whole name round", () => {
    expect(rules.turnedName(JAMES)).toBe("James Robert Smith");
    expect(rules.turnedName("James Smith")).toBe("James Smith");
  });

  it("reads the first middle name and never a suffix", () => {
    expect(rules.middleInitial(JAMES)).toBe("R");
    expect(rules.middleInitial("Smith, John Jr.")).toBe("");
    expect(rules.middleInitial("Smith, John III")).toBe("");
    expect(rules.middleInitial("Smith, John Jr. Robert")).toBe("R");
    expect(rules.middleInitial("Smith, John")).toBe("");
    expect(rules.middleInitial("John R Smith")).toBe("");
  });
});

describe("nameMap", () => {
  it("shows and prints the plain name when nobody else has it", () => {
    expect(mapOf(JAMES)[JAMES]).toEqual({ shown: "James Smith", printed: "James Smith" });
  });

  it("tells two people apart by middle initial, on screen and on the program (D4)", () => {
    const map = mapOf(JOHN_ROBERT, JOHN_ALAN, JAMES);
    expect(map[JOHN_ROBERT]).toEqual({ shown: "John R. Smith", printed: "John R. Smith" });
    expect(map[JOHN_ALAN]).toEqual({ shown: "John A. Smith", printed: "John A. Smith" });
    expect(map[JAMES].shown).toBe("James Smith");
  });

  it("falls back to full middle names when the initials match too", () => {
    const map = mapOf("Smith, John Robert", "Smith, John Reed");
    expect(map["Smith, John Robert"].printed).toBe("John Robert Smith");
    expect(map["Smith, John Reed"].printed).toBe("John Reed Smith");
  });

  it("keeps the plain name of the one with no middle name", () => {
    const map = mapOf("Smith, John", JOHN_ALAN);
    expect(map["Smith, John"]).toEqual({ shown: "John Smith", printed: "John Smith" });
    expect(map[JOHN_ALAN].shown).toBe("John A. Smith");
  });

  it("drops the other's initial once one of them has a goes-by", () => {
    const map = mapOf([JOHN_ROBERT, "Jack"], JOHN_ALAN);
    expect(map[JOHN_ROBERT].shown).toBe("Jack Smith");
    expect(map[JOHN_ALAN].shown).toBe("John Smith");
  });

  it("never changes what a goes-by prints, but still tells the two apart on screen", () => {
    const map = mapOf([JAMES, "John"], ["Smith, Jonathan Paul", "John"]);
    expect(map[JAMES].printed).toBe("John Smith");
    expect(map["Smith, Jonathan Paul"].printed).toBe("John Smith");
    expect(map[JAMES].shown).toBe("John Smith (James Robert Smith)");
    expect(map["Smith, Jonathan Paul"].shown).toBe("John Smith (Jonathan Paul Smith)");
  });

  it("gives the initial to the one without a goes-by when the goes-by is the clash", () => {
    const map = mapOf([JAMES, "John"], JOHN_ALAN);
    expect(map[JAMES]).toEqual({ shown: "John Smith", printed: "John Smith" });
    expect(map[JOHN_ALAN].printed).toBe("John A. Smith");
  });

  it("uses the ward-list name when the turned-round names are the same too", () => {
    const map = mapOf("Smith, John", "John Smith");
    expect(map["Smith, John"].shown).toBe("John Smith (Smith, John)");
    expect(map["John Smith"].shown).toBe("John Smith (John Smith)");
    expect(map["Smith, John"].printed).toBe("John Smith");
  });

  it("groups without regard to case", () => {
    const map = mapOf("SMITH, john robert", JOHN_ALAN);
    expect(map["SMITH, john robert"].printed).toBe("john R. SMITH");
    expect(map[JOHN_ALAN].printed).toBe("John A. Smith");
  });

  it("never prints a parenthesis and never shows two people the same", () => {
    const keys = [
      JAMES,
      JOHN_ROBERT,
      JOHN_ALAN,
      "Smith, John Reed",
      "Smith, John",
      "Smith, John Jr.",
      "John Smith",
      "Lee, Mary Ann",
      "Lee, Mary",
      "constructor",
    ];
    const map = rules.nameMap([
      ...keys.map((name) => ({ name, goesBy: "" })),
      { name: "Smith, Jonathan", goesBy: "John" },
      { name: "Smith, Jon Paul", goesBy: "John" },
    ]);
    const shown = Object.values(map).map((entry) => entry.shown);
    expect(shown.length).toBe(keys.length + 2);
    expect(new Set(shown.map((name) => name.toLowerCase())).size).toBe(shown.length);
    expect(Object.values(map).filter((entry) => entry.printed.includes("("))).toEqual([]);
  });

  it("copes with nobody, and with a key that is an object's own property name", () => {
    expect(Object.keys(rules.nameMap([]))).toEqual([]);
    expect(rules.nameMap([])["constructor"]).toBeUndefined();
  });
});
