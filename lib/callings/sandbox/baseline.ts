import { parseLcrCallingsWithDates } from "@/lib/callings/lcrCallingMap";
import {
  CATALOG_ORG_FOR_UNKNOWN,
  STANDARD_CALLINGS,
  STANDARD_CALLINGS_BY_TITLE,
  STANDARD_ORG_ORDER,
} from "@/lib/callings/sandbox/standardCallings";
import type {
  SandboxBaseline,
  SandboxCalling,
  SandboxFormerMember,
  SandboxGender,
  SandboxMember,
} from "@/lib/callings/sandbox/types";

// THE SANDBOX'S STARTING WARD (ITER-060, plans/calling-sandbox.md P5, D3, P10). Pure.
//
// Every active member, holding the callings LCR listed at the last roster paste. Each calling is a
// SEAT with its own id, because LCR has titles many people hold at once:
//   - a standard single-seat title held by nobody or one person is one seat, id = the title;
//   - every other held seat is `title|memberId`, keyed by who held it at the last paste;
//   - a standard single-seat title held by two or more (a data oddity) gives the first holder by
//     member id the plain title and everyone else the member-keyed form;
//   - every standard title nobody holds is one vacant seat, id = the title.
// A title the standard list does not know is open to anyone, and files under the organization its
// title starts with ("Primary Teacher" under Primary), otherwise under "Other".
//
// Tenure is whole months from the date LCR gave to today, both date-only and read in UTC (rule 12:
// a `date` is UTC). No date, no tenure.

export type RosterRow = {
  id: string;
  firstName: string;
  lastName: string;
  gender: SandboxGender | null;
  category: string | null;
  callings: string | null;
};

export type FormerRosterRow = { id: string; firstName: string; lastName: string };

type Holding = { memberId: string; since: string | null };

export function wholeMonthsBetween(since: string, today: string): number {
  const [sinceYear, sinceMonth, sinceDay] = since.split("-").map(Number);
  const [todayYear, todayMonth, todayDay] = today.split("-").map(Number);
  const months = (todayYear - sinceYear) * 12 + (todayMonth - sinceMonth) - (todayDay < sinceDay ? 1 : 0);
  return Math.max(0, months);
}

function displayName(row: FormerRosterRow): string {
  return `${row.firstName} ${row.lastName}`.trim();
}

function holdersByTitle(rows: readonly RosterRow[]): Map<string, Holding[]> {
  const byTitle = new Map<string, Holding[]>();
  for (const row of rows) {
    const seen = new Set<string>();
    for (const entry of parseLcrCallingsWithDates(row.callings)) {
      if (seen.has(entry.title)) continue;
      seen.add(entry.title);
      const holders = byTitle.get(entry.title) ?? [];
      holders.push({ memberId: row.id, since: entry.since });
      byTitle.set(entry.title, holders);
    }
  }
  return byTitle;
}

const NAMED_ORGS = STANDARD_ORG_ORDER.filter((org) => org !== CATALOG_ORG_FOR_UNKNOWN);

export function orgForUnknownTitle(title: string): string {
  return NAMED_ORGS.find((org) => title.startsWith(`${org} `)) ?? CATALOG_ORG_FOR_UNKNOWN;
}

function callingFor(id: string, title: string): SandboxCalling {
  const standard = STANDARD_CALLINGS_BY_TITLE.get(title);
  return {
    id,
    title,
    org: standard?.org ?? orgForUnknownTitle(title),
    gender: standard?.gender ?? "any",
    adultOnly: standard?.adultOnly ?? false,
    reportsTo: standard?.reportsTo ?? null,
    custom: false,
    enteredInLcr: false,
  };
}

function orgRank(org: string): number {
  const rank = STANDARD_ORG_ORDER.indexOf(org);
  return rank === -1 ? STANDARD_ORG_ORDER.length : rank;
}

export function buildBaseline({
  members,
  formerMembers,
  today,
}: {
  members: readonly RosterRow[];
  formerMembers: readonly FormerRosterRow[];
  today: string;
}): SandboxBaseline {
  const callings: SandboxCalling[] = [];
  const holderOfSeat = new Map<string, string>();
  const seatsOfMember = new Map<string, string[]>();
  const tenureOfMember = new Map<string, Record<string, number>>();
  const unknownTitles = new Set<string>();

  const byTitle = holdersByTitle(members);
  for (const [title, holders] of byTitle) {
    const standard = STANDARD_CALLINGS_BY_TITLE.get(title);
    if (!standard) unknownTitles.add(title);
    const sorted = [...holders].sort((left, right) => left.memberId.localeCompare(right.memberId));
    sorted.forEach((holding, index) => {
      const seatId = standard?.singleSeat && index === 0 ? title : `${title}|${holding.memberId}`;
      callings.push(callingFor(seatId, title));
      holderOfSeat.set(seatId, holding.memberId);
      seatsOfMember.set(holding.memberId, [...(seatsOfMember.get(holding.memberId) ?? []), seatId]);
      if (holding.since !== null) {
        const tenure = tenureOfMember.get(holding.memberId) ?? {};
        tenure[seatId] = wholeMonthsBetween(holding.since, today);
        tenureOfMember.set(holding.memberId, tenure);
      }
    });
  }

  for (const standard of STANDARD_CALLINGS) {
    if (!byTitle.has(standard.title)) callings.push(callingFor(standard.title, standard.title));
  }

  const nameOfMember = new Map(members.map((row) => [row.id, displayName(row)]));
  const holderName = (seatId: string) => nameOfMember.get(holderOfSeat.get(seatId) ?? "") ?? "";
  callings.sort(
    (left, right) =>
      orgRank(left.org) - orgRank(right.org) ||
      left.title.localeCompare(right.title) ||
      holderName(left.id).localeCompare(holderName(right.id)) ||
      left.id.localeCompare(right.id),
  );

  const sandboxMembers: SandboxMember[] = members
    .map((row) => ({
      id: row.id,
      name: displayName(row),
      firstName: row.firstName,
      gender: row.gender,
      adult: row.category === "adult",
      callingIds: seatsOfMember.get(row.id) ?? [],
      tenureMonths: tenureOfMember.get(row.id) ?? {},
    }))
    .sort((left, right) => left.name.localeCompare(right.name) || left.id.localeCompare(right.id));

  const activeIds = new Set(members.map((row) => row.id));
  const sandboxFormerMembers: SandboxFormerMember[] = formerMembers
    .filter((row) => !activeIds.has(row.id))
    .map((row) => ({ id: row.id, name: displayName(row), firstName: row.firstName }));

  return { callings, members: sandboxMembers, formerMembers: sandboxFormerMembers, unknownTitleCount: unknownTitles.size };
}
