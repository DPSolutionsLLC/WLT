import { knownPerson, scenarioSummary, type SandboxIndex } from "@/lib/callings/sandbox/engine";
import type { SandboxReplay, SandboxScenario } from "@/lib/callings/sandbox/types";
import { DEFAULT_SCENARIO_LABEL } from "@/lib/callings/sandbox/workspaceActions";

// WHAT THE CALLING SANDBOX'S SCREENS SAY ABOUT A SEAT OR A PERSON (ITER-060 cs3). Pure.
//
// D2: a saved scenario may name somebody who has moved out or a seat a later paste removed. Every
// lookup here answers with a sentence for those rather than a raw id or a crash, so one stale move
// never takes the page down. Somebody who moved out is still named (engine.ts knownPerson()); only
// an id naming nobody the ward has had reads as GONE_PERSON_LABEL.

export const GONE_PERSON_LABEL = "Someone no longer on the ward list";

export type SandboxModel = {
  index: SandboxIndex;
  draft: SandboxReplay;
  baselineHolder: ReadonlyMap<string, string>;
};

export function buildModel(index: SandboxIndex, draft: SandboxReplay): SandboxModel {
  const baselineHolder = new Map<string, string>();
  for (const member of index.baseline.members) {
    for (const seatId of member.callingIds) baselineHolder.set(seatId, member.id);
  }
  return { index, draft, baselineHolder };
}

export function memberName(model: SandboxModel, personId: string): string {
  return knownPerson(model.index, personId)?.name ?? GONE_PERSON_LABEL;
}

export function memberFirstName(model: SandboxModel, personId: string): string {
  return knownPerson(model.index, personId)?.firstName ?? GONE_PERSON_LABEL;
}

// A member-keyed seat id is `title|memberId` (P5); a gone seat still shows the title it had.
export function seatTitle(model: SandboxModel, seatId: string): string {
  const calling = model.index.callings.get(seatId);
  if (calling) return calling.title;
  const separator = seatId.indexOf("|");
  return separator > 0 ? seatId.slice(0, separator) : seatId;
}

export function seatOrg(model: SandboxModel, seatId: string): string | null {
  return model.index.callings.get(seatId)?.org ?? null;
}

export function isManyHolderSeat(seatId: string): boolean {
  return seatId.includes("|");
}

// A title held by several people names whose seat it is ("Primary Teacher — held by Ann").
export function seatLabel(model: SandboxModel, seatId: string): string {
  const title = seatTitle(model, seatId);
  if (!isManyHolderSeat(seatId)) return title;
  const holder = model.baselineHolder.get(seatId);
  return holder ? `${title} — held by ${memberFirstName(model, holder)}` : title;
}

export function draftSeatTitles(model: SandboxModel, personId: string): string[] {
  return (model.draft.holdings[personId] ?? []).map((seatId) => seatTitle(model, seatId));
}

export function baselineSeatTitles(model: SandboxModel, personId: string): string[] {
  return (model.index.members.get(personId)?.callingIds ?? []).map((seatId) => seatTitle(model, seatId));
}

export function moveCount(scenario: Pick<SandboxScenario, "history">): number {
  return scenario.history.filter((event) => event.type === "assign").length;
}

export function moveCountLabel(scenario: Pick<SandboxScenario, "history">): string {
  const count = moveCount(scenario);
  return `${count} move${count === 1 ? "" : "s"}`;
}

export function scenarioLabel(index: SandboxIndex, scenario: SandboxScenario): string {
  return scenario.label === DEFAULT_SCENARIO_LABEL ? scenarioSummary(index, scenario) : scenario.label;
}

export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}
