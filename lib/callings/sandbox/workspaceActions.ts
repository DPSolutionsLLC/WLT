import {
  callingTitle,
  fromCallingIdFor,
  indexSandbox,
  replay,
  scenarioSummary,
  type SandboxIndex,
} from "@/lib/callings/sandbox/engine";
import type {
  SandboxBaseline,
  SandboxCalling,
  SandboxEvent,
  SandboxScenario,
  SandboxWorkspace,
} from "@/lib/callings/sandbox/types";

// EVERY CALLING SANDBOX ACTION, AS A PURE REDUCER (ITER-060, plans/calling-sandbox.md Task 7).
//
// `(workspace, context, …args) → workspace`, never mutating, so the screen holds no engine logic and
// an undo snapshot is just the previous value. A refused action (a duplicate planned start, renaming
// a calling already entered in LCR, an index out of range) returns the SAME workspace, which the
// screen reads as "nothing happened".
//
// Prototype bugs fixed here (P11): a parked scenario keeps its own id so its children stay nested
// (1); resuming from the landing page starts the sandbox (2); a branch keeps its person roots and
// planned starts (3); a calling already planned cannot be planned twice (8); removing a planned
// start is an ordinary action with an undo step (9); "Change this decision" re-opens the cut calling
// even when the cut left it filled (10).

export type SandboxActionContext = {
  baseline: SandboxBaseline;
  newId: (prefix: string) => string;
};

// What a screen hands to its dispatcher: one reducer call, closed over its arguments. The dispatcher
// returns the new workspace so a caller can read what the action made (a new custom calling's id).
export type SandboxAction = (workspace: SandboxWorkspace, context: SandboxActionContext) => SandboxWorkspace;
export type SandboxDispatch = (action: SandboxAction) => SandboxWorkspace;

export const DEFAULT_SCENARIO_LABEL = "Scenario";
const DEFAULT_CUSTOM_ORG = "Custom";
const MAX_LABEL_LENGTH = 200;

// A made-up label can run past what the document schema stores, so it is cut to fit.
function boundedLabel(label: string): string {
  return label.length <= MAX_LABEL_LENGTH ? label : `${label.slice(0, MAX_LABEL_LENGTH - 1)}…`;
}

export function emptyScenario(newId: SandboxActionContext["newId"]): SandboxScenario {
  return {
    id: newId("scenario"),
    label: DEFAULT_SCENARIO_LABEL,
    parentId: null,
    roots: [],
    personRoots: [],
    plannedStarts: [],
    history: [],
    receivedFrom: null,
  };
}

export function emptyWorkspace(newId: SandboxActionContext["newId"]): SandboxWorkspace {
  return {
    schemaVersion: 1,
    started: false,
    live: emptyScenario(newId),
    branches: [],
    customCallings: [],
    finalized: false,
  };
}

function indexFor(workspace: SandboxWorkspace, context: SandboxActionContext): SandboxIndex {
  return indexSandbox(context.baseline, workspace.customCallings);
}

function withLive(workspace: SandboxWorkspace, live: Partial<SandboxScenario>): SandboxWorkspace {
  return { ...workspace, live: { ...workspace.live, ...live } };
}

function toggled(list: readonly string[], id: string): string[] {
  return list.includes(id) ? list.filter((entry) => entry !== id) : [...list, id];
}

function assignEvent(
  index: SandboxIndex,
  scenario: Pick<SandboxScenario, "roots" | "personRoots" | "history">,
  context: SandboxActionContext,
  callingId: string,
  personId: string,
): SandboxEvent {
  const draft = replay(index, scenario);
  return {
    id: context.newId("event"),
    type: "assign",
    callingId,
    personId,
    fromCallingId: fromCallingIdFor(draft, personId, callingId),
  };
}

function hasMoves(scenario: SandboxScenario): boolean {
  return scenario.history.some((event) => event.type === "assign");
}

// A parked scenario keeps its id (bug 1) and its name when somebody gave it one.
function parked(workspace: SandboxWorkspace, index: SandboxIndex): SandboxScenario {
  const label =
    workspace.live.label === DEFAULT_SCENARIO_LABEL
      ? boundedLabel(`${scenarioSummary(index, workspace.live)} — parked here`)
      : workspace.live.label;
  return { ...workspace.live, label };
}

function shouldPark(workspace: SandboxWorkspace): boolean {
  return workspace.started && hasMoves(workspace.live);
}

export function toggleRoot(workspace: SandboxWorkspace, _context: SandboxActionContext, callingId: string): SandboxWorkspace {
  return withLive(workspace, { roots: toggled(workspace.live.roots, callingId) });
}

export function togglePersonRoot(workspace: SandboxWorkspace, _context: SandboxActionContext, personId: string): SandboxWorkspace {
  return withLive(workspace, { personRoots: toggled(workspace.live.personRoots, personId) });
}

// "Not sure yet — add without a calling" only ever ADDS (bug 5).
export function addPersonRoot(workspace: SandboxWorkspace, _context: SandboxActionContext, personId: string): SandboxWorkspace {
  if (workspace.live.personRoots.includes(personId)) return workspace;
  return withLive(workspace, { personRoots: [...workspace.live.personRoots, personId] });
}

export function addPlannedStart(
  workspace: SandboxWorkspace,
  _context: SandboxActionContext,
  callingId: string,
  personId: string,
): SandboxWorkspace {
  const { live } = workspace;
  if (live.plannedStarts.some((start) => start.callingId === callingId)) return workspace;
  return withLive(workspace, {
    plannedStarts: [...live.plannedStarts, { callingId, personId }],
    roots: live.roots.filter((root) => root !== callingId),
    personRoots: live.personRoots.filter((personRoot) => personRoot !== personId),
  });
}

export function removePlannedStart(workspace: SandboxWorkspace, _context: SandboxActionContext, startIndex: number): SandboxWorkspace {
  if (startIndex < 0 || startIndex >= workspace.live.plannedStarts.length) return workspace;
  return withLive(workspace, {
    plannedStarts: workspace.live.plannedStarts.filter((_, position) => position !== startIndex),
  });
}

// The planned starts become the scenario's first moves, each worked out against the moves before it,
// so somebody planned into two callings moves once and then adds the second.
export function startSandbox(workspace: SandboxWorkspace, context: SandboxActionContext): SandboxWorkspace {
  const index = indexFor(workspace, context);
  const history: SandboxEvent[] = [];
  for (const start of workspace.live.plannedStarts) {
    history.push(assignEvent(index, { ...workspace.live, history }, context, start.callingId, start.personId));
  }
  return { ...withLive(workspace, { history }), started: true };
}

export function resolveCalling(
  workspace: SandboxWorkspace,
  context: SandboxActionContext,
  callingId: string,
  personId: string,
): SandboxWorkspace {
  const event = assignEvent(indexFor(workspace, context), workspace.live, context, callingId, personId);
  return withLive(workspace, { history: [...workspace.live.history, event] });
}

// The first person goes into the live scenario; each other person becomes a branch of it.
export function resolveMultiple(
  workspace: SandboxWorkspace,
  context: SandboxActionContext,
  callingId: string,
  personIds: readonly string[],
): SandboxWorkspace {
  if (personIds.length === 0) return workspace;
  const index = indexFor(workspace, context);
  const { live } = workspace;
  const [first, ...rest] = personIds;

  const newBranches = rest.map((personId) => ({
    ...live,
    id: context.newId("branch"),
    label: boundedLabel(`${callingTitle(index, callingId)} — ${index.members.get(personId)?.name ?? personId}`),
    parentId: live.id,
    history: [...live.history, assignEvent(index, live, context, callingId, personId)],
    receivedFrom: null,
  }));

  return {
    ...withLive(workspace, { history: [...live.history, assignEvent(index, live, context, callingId, first)] }),
    branches: [...workspace.branches, ...newBranches],
  };
}

export function togglePoolStatus(
  workspace: SandboxWorkspace,
  context: SandboxActionContext,
  poolKind: "calling" | "member",
  key: string,
): SandboxWorkspace {
  const event: SandboxEvent = { id: context.newId("event"), type: "toggle", poolKind, key };
  return withLive(workspace, { history: [...workspace.live.history, event] });
}

export function createCustomCalling(
  workspace: SandboxWorkspace,
  context: SandboxActionContext,
  title: string,
  org: string,
): SandboxWorkspace {
  const trimmedTitle = title.trim();
  if (trimmedTitle === "") return workspace;
  const id = context.newId("custom");
  return {
    ...withLive(workspace, { roots: [...workspace.live.roots, id] }),
    customCallings: [
      ...workspace.customCallings,
      {
        id,
        title: trimmedTitle,
        org: org.trim() || DEFAULT_CUSTOM_ORG,
        gender: "any",
        adultOnly: false,
        reportsTo: null,
        custom: true,
        enteredInLcr: false,
      },
    ],
  };
}

export function renameCustomCalling(
  workspace: SandboxWorkspace,
  _context: SandboxActionContext,
  callingId: string,
  title: string,
): SandboxWorkspace {
  const trimmedTitle = title.trim();
  const calling = workspace.customCallings.find((entry) => entry.id === callingId);
  if (!calling || calling.enteredInLcr || trimmedTitle === "" || trimmedTitle === calling.title) return workspace;
  return {
    ...workspace,
    customCallings: workspace.customCallings.map((entry) =>
      entry.id === callingId ? { ...entry, title: trimmedTitle } : entry,
    ),
  };
}

export function markEnteredInLcr(workspace: SandboxWorkspace, _context: SandboxActionContext, callingId: string): SandboxWorkspace {
  const calling = workspace.customCallings.find((entry) => entry.id === callingId);
  if (!calling || calling.enteredInLcr) return workspace;
  return {
    ...workspace,
    customCallings: workspace.customCallings.map((entry) =>
      entry.id === callingId ? { ...entry, enteredInLcr: true } : entry,
    ),
  };
}

export function finalize(workspace: SandboxWorkspace): SandboxWorkspace {
  return workspace.finalized ? workspace : { ...workspace, finalized: true };
}

export function unlock(workspace: SandboxWorkspace): SandboxWorkspace {
  return workspace.finalized ? { ...workspace, finalized: false } : workspace;
}

function cutLabel(index: SandboxIndex, live: SandboxScenario, cutEvent: SandboxEvent): string {
  const summary = scenarioSummary(index, live);
  if (cutEvent.type === "assign") return `${summary} — diverges at ${callingTitle(index, cutEvent.callingId)}`;
  if (cutEvent.poolKind === "calling") return `${summary} — diverges at ${callingTitle(index, cutEvent.key)}`;
  return `${summary} — diverges here`;
}

// Cut the timeline at a move. keepEvent keeps that move ("Keep this, undo what came after");
// otherwise it goes too ("Change this decision"). branchFirst saves the whole timeline as a branch
// before cutting.
export function cutAt(
  workspace: SandboxWorkspace,
  context: SandboxActionContext,
  historyIndex: number,
  keepEvent: boolean,
  branchFirst: boolean,
): SandboxWorkspace {
  const { live } = workspace;
  const cutEvent = live.history[historyIndex];
  if (!cutEvent) return workspace;
  const index = indexFor(workspace, context);

  const branches = branchFirst
    ? [
        ...workspace.branches,
        { ...live, id: context.newId("branch"), label: boundedLabel(cutLabel(index, live, cutEvent)), parentId: live.id, receivedFrom: null },
      ]
    : workspace.branches;

  const history = live.history.slice(0, keepEvent ? historyIndex + 1 : historyIndex);
  let roots = live.roots;
  if (!keepEvent && cutEvent.type === "assign") {
    const draft = replay(index, { ...live, history });
    if (!draft.vacantPool[cutEvent.callingId] && !roots.includes(cutEvent.callingId)) {
      roots = [...roots, cutEvent.callingId];
    }
  }

  return { ...withLive(workspace, { history, roots }), branches, finalized: false };
}

export function resumeBranch(workspace: SandboxWorkspace, context: SandboxActionContext, branchId: string): SandboxWorkspace {
  const branch = workspace.branches.find((entry) => entry.id === branchId);
  if (!branch) return workspace;
  const others = workspace.branches.filter((entry) => entry.id !== branchId);
  const branches = shouldPark(workspace) ? [...others, parked(workspace, indexFor(workspace, context))] : others;
  return { ...workspace, live: branch, branches, started: true, finalized: false };
}

export function goToSandboxHome(workspace: SandboxWorkspace, context: SandboxActionContext): SandboxWorkspace {
  const branches = shouldPark(workspace)
    ? [...workspace.branches, parked(workspace, indexFor(workspace, context))]
    : workspace.branches;
  return { ...workspace, live: emptyScenario(context.newId), branches, started: false, finalized: false };
}

export function deleteBranch(workspace: SandboxWorkspace, _context: SandboxActionContext, branchId: string): SandboxWorkspace {
  if (!workspace.branches.some((entry) => entry.id === branchId)) return workspace;
  return { ...workspace, branches: workspace.branches.filter((entry) => entry.id !== branchId) };
}

export function renameBranch(
  workspace: SandboxWorkspace,
  _context: SandboxActionContext,
  branchId: string,
  label: string,
): SandboxWorkspace {
  const trimmed = label.trim();
  const branch = workspace.branches.find((entry) => entry.id === branchId);
  if (!branch || trimmed === "" || trimmed === branch.label) return workspace;
  return {
    ...workspace,
    branches: workspace.branches.map((entry) => (entry.id === branchId ? { ...entry, label: trimmed } : entry)),
  };
}

export function reset(_workspace: SandboxWorkspace, context: SandboxActionContext): SandboxWorkspace {
  return emptyWorkspace(context.newId);
}

// ---------------------------------------------------------------------------
// SEND A COPY (cs4, D1)
// ---------------------------------------------------------------------------

function callingIdsNamedBy(scenario: SandboxScenario): Set<string> {
  const ids = new Set<string>(scenario.roots);
  for (const start of scenario.plannedStarts) ids.add(start.callingId);
  for (const event of scenario.history) {
    if (event.type === "assign") {
      ids.add(event.callingId);
      if (event.fromCallingId !== null) ids.add(event.fromCallingId);
    } else if (event.poolKind === "calling") {
      ids.add(event.key);
    }
  }
  return ids;
}

// What leaves the sender's sandbox: the scenario under the name they see, with only the custom
// callings it names, and never a receivedFrom — the server says who sent it. Both the browser and the
// route call it, so the route strips whatever a client sends.
export function scenarioForSending(
  scenario: SandboxScenario,
  label: string,
  customCallings: readonly SandboxCalling[],
): { scenario: SandboxScenario; customCallings: SandboxCalling[] } {
  const named = callingIdsNamedBy(scenario);
  return {
    scenario: { ...scenario, label: boundedLabel(label.trim() || DEFAULT_SCENARIO_LABEL), receivedFrom: null },
    customCallings: customCallings.filter((calling) => named.has(calling.id)),
  };
}

export type IncomingScenario = {
  receivedId: string;
  senderUserId: string | null;
  senderName: string | null;
  senderFirstName: string | null;
  sentAt: string;
  label: string;
  scenario: SandboxScenario;
  customCallings: readonly SandboxCalling[];
};

const FORMER_SENDER_NAME = "A former bishopric member";

export function hasReceivedScenario(workspace: SandboxWorkspace, receivedId: string): boolean {
  return [workspace.live, ...workspace.branches].some((scenario) => scenario.receivedFrom?.receivedId === receivedId);
}

function sameCalling(left: SandboxCalling, right: SandboxCalling): boolean {
  return (
    left.title === right.title &&
    left.org === right.org &&
    left.gender === right.gender &&
    left.adultOnly === right.adultOnly &&
    left.reportsTo === right.reportsTo &&
    left.custom === right.custom &&
    left.enteredInLcr === right.enteredInLcr
  );
}

function remapScenario(scenario: SandboxScenario, remap: ReadonlyMap<string, string>): SandboxScenario {
  if (remap.size === 0) return scenario;
  const mapped = (id: string) => remap.get(id) ?? id;
  return {
    ...scenario,
    roots: scenario.roots.map(mapped),
    plannedStarts: scenario.plannedStarts.map((start) => ({ ...start, callingId: mapped(start.callingId) })),
    history: scenario.history.map((event) =>
      event.type === "assign"
        ? {
            ...event,
            callingId: mapped(event.callingId),
            fromCallingId: event.fromCallingId === null ? null : mapped(event.fromCallingId),
          }
        : event.poolKind === "calling"
          ? { ...event, key: mapped(event.key) }
          : event,
    ),
  };
}

// "Add to my scenarios": the copy becomes a top-level branch the receiver owns. A custom calling whose
// id the receiver already uses for something different gets a fresh id, and every reference in the
// copy follows it; the same calling arriving twice is kept once. Adding a received id already present
// changes nothing, so an Add whose mark-as-added failed can be pressed again without a duplicate.
export function addReceivedScenario(
  workspace: SandboxWorkspace,
  context: SandboxActionContext,
  incoming: IncomingScenario,
): SandboxWorkspace {
  if (hasReceivedScenario(workspace, incoming.receivedId)) return workspace;

  const existing = new Map(workspace.customCallings.map((calling) => [calling.id, calling]));
  const remap = new Map<string, string>();
  const added: SandboxCalling[] = [];
  for (const calling of incoming.customCallings) {
    const clash = existing.get(calling.id);
    if (clash && sameCalling(clash, calling)) continue;
    const id = clash ? context.newId("custom") : calling.id;
    if (clash) remap.set(calling.id, id);
    added.push({ ...calling, id, reportsTo: calling.reportsTo === null ? null : (remap.get(calling.reportsTo) ?? calling.reportsTo) });
  }

  const senderName = incoming.senderName ?? FORMER_SENDER_NAME;
  const firstName = incoming.senderFirstName || senderName;
  const branch: SandboxScenario = {
    ...remapScenario(incoming.scenario, remap),
    id: context.newId("branch"),
    label: boundedLabel(`From ${firstName}: ${incoming.label}`),
    parentId: null,
    receivedFrom: {
      receivedId: incoming.receivedId,
      userId: incoming.senderUserId,
      name: boundedLabel(senderName),
      sentAt: incoming.sentAt,
    },
  };

  return {
    ...workspace,
    branches: [...workspace.branches, branch],
    customCallings: [...workspace.customCallings, ...added],
  };
}
