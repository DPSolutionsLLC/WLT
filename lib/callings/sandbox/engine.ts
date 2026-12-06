import type {
  SandboxBaseline,
  SandboxCalling,
  SandboxCandidate,
  SandboxEvent,
  SandboxFormerMember,
  SandboxMember,
  SandboxPoolEntry,
  SandboxReplay,
  SandboxScenario,
  SandboxSkipped,
} from "@/lib/callings/sandbox/types";

// THE CALLING SANDBOX'S REPLAY ENGINE (ITER-060, plans/calling-sandbox.md Task 7). Pure.
//
// A scenario is a LOG OF EVENTS replayed over the real ward. Re-deriving the draft from the log,
// rather than mutating it, is what makes cutting the timeline at any move — and branching from
// there — reliable. Ported from the prototype's replay engine with one real model change:
//
// SOMEBODY MAY HOLD SEVERAL CALLINGS. The prototype gave each person one calling; real people hold
// two. So the draft is OCCUPANCY (seat → person) plus HOLDINGS (person → seats), and a seat no event
// names never moves. An `assign` event:
//   1. puts the person in the seat;
//   2. vacates the seat named by `fromCallingId`, when they hold it. That is set when the move is
//      made: the person's ONE draft seat if they hold exactly one, and null when they hold several,
//      so the new calling is ADDED and their other callings stay (the picker says "Also holds: …");
//   3. displaces the seat's previous holder, who joins the member pool only if they now hold nothing;
//   4. releases every subordinate seat's holder ("released — Bishop changed").
//
// D2: an event naming a person or seat no longer on the ward list is NOT applied. It stays in the
// scenario and is reported in `skipped`, so nothing the user wrote is lost.

export type SandboxIndex = {
  callings: ReadonlyMap<string, SandboxCalling>;
  members: ReadonlyMap<string, SandboxMember>;
  formerMembers: ReadonlyMap<string, SandboxFormerMember>;
  allCallings: readonly SandboxCalling[];
  baseline: SandboxBaseline;
};

export const PICKER_CANDIDATE_LIMIT = 50;

const OPEN: SandboxPoolEntry = { status: "open", reason: null };

export function indexSandbox(baseline: SandboxBaseline, customCallings: readonly SandboxCalling[]): SandboxIndex {
  const allCallings = [...baseline.callings, ...customCallings];
  return {
    callings: new Map(allCallings.map((calling) => [calling.id, calling])),
    members: new Map(baseline.members.map((member) => [member.id, member])),
    formerMembers: new Map(baseline.formerMembers.map((member) => [member.id, member])),
    allCallings,
    baseline,
  };
}

export function callingTitle(index: SandboxIndex, callingId: string): string {
  return index.callings.get(callingId)?.title ?? callingId;
}

// A member who has left the ward list is still known by name, so a saved move keeps saying who.
// Null only when the id names nobody the ward has ever had.
export function knownPerson(index: SandboxIndex, personId: string): { name: string; firstName: string } | null {
  return index.members.get(personId) ?? index.formerMembers.get(personId) ?? null;
}

export function isEligible(member: SandboxMember | undefined, calling: SandboxCalling | undefined): boolean {
  if (!member || !calling) return false;
  if (calling.gender !== "any" && member.gender !== calling.gender) return false;
  if (calling.adultOnly && !member.adult) return false;
  return true;
}

export function subordinatesOf(index: SandboxIndex, callingId: string): SandboxCalling[] {
  return index.allCallings.filter((calling) => calling.reportsTo === callingId);
}

export function vacancyDefault(index: SandboxIndex, callingId: string): SandboxPoolEntry {
  const leader = index.callings.get(callingId)?.reportsTo;
  if (leader) {
    return { status: "accepted", reason: `holding — awaiting a proposal from the ${callingTitle(index, leader)}` };
  }
  return OPEN;
}

function removeSeat(replay: SandboxReplay, personId: string, seatId: string): void {
  replay.holdings[personId] = (replay.holdings[personId] ?? []).filter((held) => held !== seatId);
}

function holdsNothing(replay: SandboxReplay, personId: string): boolean {
  return (replay.holdings[personId] ?? []).length === 0;
}

function applyAssign(index: SandboxIndex, replay: SandboxReplay, event: Extract<SandboxEvent, { type: "assign" }>): void {
  const { callingId, personId, fromCallingId } = event;
  const previous = replay.occupancy[callingId] ?? null;

  replay.occupancy[callingId] = personId;
  if (!(replay.holdings[personId] ?? []).includes(callingId)) {
    replay.holdings[personId] = [...(replay.holdings[personId] ?? []), callingId];
  }

  if (fromCallingId !== null && fromCallingId !== callingId && (replay.holdings[personId] ?? []).includes(fromCallingId)) {
    removeSeat(replay, personId, fromCallingId);
    replay.occupancy[fromCallingId] = null;
    replay.vacantPool[fromCallingId] = vacancyDefault(index, fromCallingId);
  }

  if (previous !== null && previous !== personId) {
    removeSeat(replay, previous, callingId);
    if (holdsNothing(replay, previous)) replay.memberPool[previous] = OPEN;
  }

  delete replay.vacantPool[callingId];
  delete replay.memberPool[personId];

  const title = callingTitle(index, callingId);
  for (const subordinate of subordinatesOf(index, callingId)) {
    const occupant = replay.occupancy[subordinate.id] ?? null;
    if (occupant === null) continue;
    replay.occupancy[subordinate.id] = null;
    removeSeat(replay, occupant, subordinate.id);
    replay.vacantPool[subordinate.id] = { status: "accepted", reason: `opened — ${title} changed` };
    if (holdsNothing(replay, occupant)) {
      replay.memberPool[occupant] = { status: "accepted", reason: `released — ${title} changed` };
    }
  }
}

function applyToggle(replay: SandboxReplay, event: Extract<SandboxEvent, { type: "toggle" }>): void {
  const pool = event.poolKind === "calling" ? replay.vacantPool : replay.memberPool;
  const current = pool[event.key];
  if (current) pool[event.key] = { ...current, status: current.status === "open" ? "accepted" : "open" };
}

function skipReason(index: SandboxIndex, event: SandboxEvent): SandboxSkipped["reason"] | null {
  if (event.type === "assign") {
    if (!index.members.has(event.personId)) return "person_gone";
    if (!index.callings.has(event.callingId)) return "calling_gone";
    return null;
  }
  if (event.poolKind === "member") return index.members.has(event.key) ? null : "person_gone";
  return index.callings.has(event.key) ? null : "calling_gone";
}

function skippedKey(event: SandboxEvent, reason: SandboxSkipped["reason"]): string {
  if (event.type === "toggle") return event.key;
  return reason === "person_gone" ? event.personId : event.callingId;
}

export function replay(index: SandboxIndex, scenario: Pick<SandboxScenario, "roots" | "personRoots" | "history">): SandboxReplay {
  const result: SandboxReplay = { occupancy: {}, holdings: {}, vacantPool: {}, memberPool: {}, skipped: [] };

  for (const member of index.baseline.members) {
    result.holdings[member.id] = [...member.callingIds];
    for (const seatId of member.callingIds) result.occupancy[seatId] = member.id;
  }

  for (const root of scenario.roots) {
    if (index.callings.has(root)) result.vacantPool[root] = OPEN;
    else result.skipped.push({ eventId: null, key: root, reason: "calling_gone" });
  }
  for (const personRoot of scenario.personRoots) {
    if (index.members.has(personRoot)) result.memberPool[personRoot] = OPEN;
    else result.skipped.push({ eventId: null, key: personRoot, reason: "person_gone" });
  }

  for (const event of scenario.history) {
    const reason = skipReason(index, event);
    if (reason !== null) {
      result.skipped.push({ eventId: event.id, key: skippedKey(event, reason), reason });
      continue;
    }
    if (event.type === "assign") applyAssign(index, result, event);
    else applyToggle(result, event);
  }

  return result;
}

// The seat a new move vacates: the person's one draft seat when they hold exactly one other, and
// null when they hold several (the new calling is added).
export function fromCallingIdFor(draft: SandboxReplay, personId: string, callingId: string): string | null {
  const held = draft.holdings[personId] ?? [];
  return held.length === 1 && held[0] !== callingId ? held[0] : null;
}

type ChainMove = { callingId: string; personId: string; fromCallingId: string | null };

// Every move transitively linked to a starting calling or person through a shared calling or person.
export function traceChain(
  startCallingId: string | null,
  startPersonId: string | null,
  moves: readonly ChainMove[],
): { callings: Set<string>; persons: Set<string> } {
  const callings = new Set(startCallingId ? [startCallingId] : []);
  const persons = new Set(startPersonId ? [startPersonId] : []);
  let changed = true;
  while (changed) {
    changed = false;
    for (const move of moves) {
      const touches =
        callings.has(move.callingId) ||
        (move.fromCallingId !== null && callings.has(move.fromCallingId)) ||
        persons.has(move.personId);
      if (!touches) continue;
      for (const callingId of [move.callingId, move.fromCallingId]) {
        if (callingId !== null && !callings.has(callingId)) {
          callings.add(callingId);
          changed = true;
        }
      }
      if (!persons.has(move.personId)) {
        persons.add(move.personId);
        changed = true;
      }
    }
  }
  return { callings, persons };
}

// The scenarios touching a calling or a person. The caller passes the list; the count badges and the
// filtered browser both pass the saved BRANCHES only (prototype bug 7).
export function matchingScenarios(
  kind: "calling" | "person",
  id: string,
  scenarios: readonly SandboxScenario[],
): SandboxScenario[] {
  return scenarios.filter((scenario) => {
    if (kind === "calling") {
      if (scenario.roots.includes(id)) return true;
      if (scenario.plannedStarts.some((start) => start.callingId === id)) return true;
      return scenario.history.some((event) =>
        event.type === "assign" ? event.callingId === id : event.poolKind === "calling" && event.key === id,
      );
    }
    if (scenario.personRoots.includes(id)) return true;
    if (scenario.plannedStarts.some((start) => start.personId === id)) return true;
    return scenario.history.some((event) =>
      event.type === "assign" ? event.personId === id : event.poolKind === "member" && event.key === id,
    );
  });
}

// The decided pairs first, then the callings still open (decided walking scenario 110: a parked
// scenario named only for its open callings left out its main move).
export function scenarioSummary(
  index: SandboxIndex,
  scenario: Pick<SandboxScenario, "roots" | "plannedStarts">,
): string {
  const pairs = scenario.plannedStarts.map((start) => {
    const title = callingTitle(index, start.callingId);
    const person = knownPerson(index, start.personId);
    return person ? `${person.name} → ${title}` : title;
  });
  const parts = [...pairs, ...scenario.roots.map((root) => callingTitle(index, root))];
  if (parts.length === 0) return "Scenario";
  if (parts.length <= 2) return parts.join(" + ");
  return `${parts[0]} +${parts.length - 1} more`;
}

// P9: a picker over the whole ward renders at most 50 rows; `total` says how many matched.
export function pickerCandidates(
  index: SandboxIndex,
  draft: SandboxReplay,
  callingId: string,
  options: { eligibleOnly: boolean; search: string },
): { rows: SandboxCandidate[]; total: number } {
  const calling = index.callings.get(callingId);
  const occupant = draft.occupancy[callingId] ?? null;
  const query = options.search.trim().toLowerCase();

  const matches = index.baseline.members.filter(
    (member) =>
      member.id !== occupant &&
      (!options.eligibleOnly || isEligible(member, calling)) &&
      (query === "" || member.name.toLowerCase().includes(query)),
  );

  const rows = matches.slice(0, PICKER_CANDIDATE_LIMIT).map((member) => {
    const draftSeatIds = draft.holdings[member.id] ?? [];
    const onlySeat = draftSeatIds.length === 1 ? draftSeatIds[0] : null;
    const tenureMonths =
      onlySeat !== null && member.callingIds.includes(onlySeat) ? (member.tenureMonths[onlySeat] ?? null) : null;
    return { personId: member.id, name: member.name, draftSeatIds, tenureMonths };
  });

  return { rows, total: matches.length };
}
