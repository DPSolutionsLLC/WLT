import type { SandboxCallingGender } from "@/lib/callings/sandbox/types";

// THE STANDARD WARD CALLINGS THE SANDBOX ALWAYS OFFERS (ITER-060, plans/calling-sandbox.md D3, D4).
//
// This list exists for seats that can be VACANT: every calling somebody holds already comes from
// the ward list. Titles are spelled exactly as LCR spells them (and as LCR_CALLING_MAP does), so a
// held seat and its standard entry are one calling. Checked against Buffalo Ward's paste on
// 2026-12-03 by title and count only.
//
// `singleSeat` is false for a title more than one person holds at once (Ward Assistant Clerk).
// `reportsTo` names the leader's title; it only ever names a single-seat title, so the title is the
// seat id. A title not on this list is offered under CATALOG_ORG_FOR_UNKNOWN and open to anyone.

export type StandardCalling = {
  title: string;
  org: string;
  gender: SandboxCallingGender;
  adultOnly: boolean;
  singleSeat: boolean;
  reportsTo: string | null;
};

export const CATALOG_ORG_FOR_UNKNOWN = "Other";

function single(title: string, org: string, gender: SandboxCallingGender, reportsTo: string | null = null): StandardCalling {
  return { title, org, gender, adultOnly: true, singleSeat: true, reportsTo };
}

function presidency(org: string, gender: SandboxCallingGender): StandardCalling[] {
  const president = `${org} President`;
  return [
    single(president, org, gender),
    single(`${org} First Counselor`, org, gender, president),
    single(`${org} Second Counselor`, org, gender, president),
    single(`${org} Secretary`, org, gender),
  ];
}

export const STANDARD_CALLINGS: readonly StandardCalling[] = [
  single("Bishop", "Bishopric", "male"),
  single("Bishopric First Counselor", "Bishopric", "male", "Bishop"),
  single("Bishopric Second Counselor", "Bishopric", "male", "Bishop"),
  single("Ward Clerk", "Bishopric", "male"),
  single("Ward Executive Secretary", "Bishopric", "male"),
  { ...single("Ward Assistant Clerk", "Bishopric", "male"), singleSeat: false },
  ...presidency("Elders Quorum", "male"),
  ...presidency("Relief Society", "female"),
  ...presidency("Primary", "female"),
  ...presidency("Young Women", "female"),
  ...presidency("Sunday School", "any"),
  single("Music Coordinator", "Music", "any"),
  single("Ward Chorister", "Music", "any"),
  single("Accompanist", "Music", "any"),
  single("Ward Mission Leader", CATALOG_ORG_FOR_UNKNOWN, "male"),
];

// Bishopric first, then the organizations in the order above, then "Other" last.
export const STANDARD_ORG_ORDER: readonly string[] = [
  ...new Set([...STANDARD_CALLINGS.map((entry) => entry.org).filter((org) => org !== CATALOG_ORG_FOR_UNKNOWN), CATALOG_ORG_FOR_UNKNOWN]),
];

export const STANDARD_CALLINGS_BY_TITLE: ReadonlyMap<string, StandardCalling> = new Map(
  STANDARD_CALLINGS.map((entry) => [entry.title, entry]),
);
