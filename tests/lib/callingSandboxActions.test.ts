import { describe, expect, it } from "vitest";
import { buildBaseline, type RosterRow } from "@/lib/callings/sandbox/baseline";
import { indexSandbox, replay } from "@/lib/callings/sandbox/engine";
import type { SandboxCalling, SandboxScenario, SandboxWorkspace } from "@/lib/callings/sandbox/types";
import {
  addPersonRoot,
  addReceivedScenario,
  addPlannedStart,
  createCustomCalling,
  cutAt,
  DEFAULT_SCENARIO_LABEL,
  deleteBranch,
  emptyWorkspace,
  finalize,
  goToSandboxHome,
  hasReceivedScenario,
  markEnteredInLcr,
  removePlannedStart,
  renameBranch,
  renameCustomCalling,
  reset,
  resolveCalling,
  resolveMultiple,
  resumeBranch,
  scenarioForSending,
  startSandbox,
  togglePersonRoot,
  togglePoolStatus,
  toggleRoot,
  unlock,
  type IncomingScenario,
  type SandboxActionContext,
} from "@/lib/callings/sandbox/workspaceActions";
import { receivedPayloadSchema, sandboxWorkspaceSchema } from "@/lib/validation/callingSandbox";

// ITER-060 cs2: every sandbox action as a pure reducer, and the prototype bugs fixed in them.
// Made-up names only.

function row(id: string, firstName: string, callings: string | null, overrides: Partial<RosterRow> = {}): RosterRow {
  return { id, firstName, lastName: "Example", gender: "male", category: "adult", callings, ...overrides };
}

const BASELINE = buildBaseline({
  formerMembers: [],
  members: [
    row("m-bishop", "Arlo", "Bishop"),
    row("m-c1", "Bram", "Bishopric First Counselor"),
    row("m-new", "Dane", null),
    row("m-other", "Otto", null),
    row("m-two", "Eli", "Ward Clerk\nSunday School Teacher"),
  ],
  today: "2026-12-03",
});

function makeContext(): SandboxActionContext {
  let counter = 0;
  return {
    baseline: BASELINE,
    newId: (prefix) => {
      counter += 1;
      return `${prefix}-${counter}`;
    },
  };
}

function startedWith(context: SandboxActionContext, ...moves: Array<[string, string]>): SandboxWorkspace {
  let workspace = startSandbox(toggleRoot(emptyWorkspace(context.newId), context, "Bishop"), context);
  for (const [callingId, personId] of moves) workspace = resolveCalling(workspace, context, callingId, personId);
  return workspace;
}

describe("Step 1", () => {
  it("toggles roots and person roots on and off", () => {
    const context = makeContext();
    const once = togglePersonRoot(toggleRoot(emptyWorkspace(context.newId), context, "Bishop"), context, "m-new");
    expect(once.live).toMatchObject({ roots: ["Bishop"], personRoots: ["m-new"] });
    const twice = togglePersonRoot(toggleRoot(once, context, "Bishop"), context, "m-new");
    expect(twice.live).toMatchObject({ roots: [], personRoots: [] });
  });

  it("adds a person root without ever removing one (bug 5)", () => {
    const context = makeContext();
    const once = addPersonRoot(emptyWorkspace(context.newId), context, "m-new");
    expect(addPersonRoot(once, context, "m-new")).toBe(once);
  });

  it("plans a start, taking the calling and the person out of the roots", () => {
    const context = makeContext();
    let workspace = toggleRoot(emptyWorkspace(context.newId), context, "Bishop");
    workspace = togglePersonRoot(workspace, context, "m-new");
    workspace = addPlannedStart(workspace, context, "Bishop", "m-new");
    expect(workspace.live).toMatchObject({ roots: [], personRoots: [], plannedStarts: [{ callingId: "Bishop", personId: "m-new" }] });
  });

  it("refuses a calling that is already planned (bug 8)", () => {
    const context = makeContext();
    const planned = addPlannedStart(emptyWorkspace(context.newId), context, "Bishop", "m-new");
    expect(addPlannedStart(planned, context, "Bishop", "m-other")).toBe(planned);
  });

  it("removes a planned start as a new workspace (bug 9)", () => {
    const context = makeContext();
    const planned = addPlannedStart(emptyWorkspace(context.newId), context, "Bishop", "m-new");
    const removed = removePlannedStart(planned, context, 0);
    expect(removed).not.toBe(planned);
    expect(removed.live.plannedStarts).toEqual([]);
    expect(removePlannedStart(planned, context, 5)).toBe(planned);
  });

  it("starts the sandbox with the planned starts as its first moves", () => {
    const context = makeContext();
    let workspace = addPlannedStart(emptyWorkspace(context.newId), context, "Bishop", "m-c1");
    workspace = addPlannedStart(workspace, context, "Elders Quorum President", "m-two");
    workspace = startSandbox(workspace, context);
    expect(workspace.started).toBe(true);
    expect(workspace.live.history).toEqual([
      expect.objectContaining({ type: "assign", callingId: "Bishop", personId: "m-c1", fromCallingId: "Bishopric First Counselor" }),
      expect.objectContaining({ type: "assign", callingId: "Elders Quorum President", personId: "m-two", fromCallingId: null }),
    ]);
  });
});

describe("moves", () => {
  it("appends an assign event with the seat the person leaves", () => {
    const context = makeContext();
    const workspace = startedWith(context, ["Bishop", "m-c1"]);
    expect(workspace.live.history.at(-1)).toMatchObject({ callingId: "Bishop", personId: "m-c1", fromCallingId: "Bishopric First Counselor" });
  });

  it("appends a toggle event", () => {
    const context = makeContext();
    const workspace = togglePoolStatus(startedWith(context), context, "calling", "Bishop");
    expect(workspace.live.history.at(-1)).toMatchObject({ type: "toggle", poolKind: "calling", key: "Bishop" });
  });

  it("puts the first of several people live and branches the rest", () => {
    const context = makeContext();
    const before = startedWith(context);
    const workspace = resolveMultiple(before, context, "Bishop", ["m-new", "m-other"]);
    expect(workspace.live.history.at(-1)).toMatchObject({ callingId: "Bishop", personId: "m-new" });
    expect(workspace.branches).toHaveLength(1);
    expect(workspace.branches[0]).toMatchObject({ label: "Bishop — Otto Example", parentId: before.live.id, roots: ["Bishop"] });
    expect(workspace.branches[0].history.at(-1)).toMatchObject({ callingId: "Bishop", personId: "m-other" });
    expect(resolveMultiple(before, context, "Bishop", [])).toBe(before);
  });
});

describe("custom callings and the lock", () => {
  it("creates a custom calling as a root open to anyone", () => {
    const context = makeContext();
    const workspace = createCustomCalling(emptyWorkspace(context.newId), context, "  Greeter ", " ");
    const [custom] = workspace.customCallings;
    expect(custom).toMatchObject({ title: "Greeter", org: "Custom", gender: "any", adultOnly: false, custom: true, enteredInLcr: false });
    expect(workspace.live.roots).toEqual([custom.id]);
    const blank = emptyWorkspace(context.newId);
    expect(createCustomCalling(blank, context, "  ", "Music")).toBe(blank);
  });

  it("renames a custom calling until it is entered in LCR", () => {
    const context = makeContext();
    const created = createCustomCalling(emptyWorkspace(context.newId), context, "Greeter", "Other");
    const id = created.customCallings[0].id;
    const renamed = renameCustomCalling(created, context, id, "Door Greeter");
    expect(renamed.customCallings[0].title).toBe("Door Greeter");
    const entered = markEnteredInLcr(renamed, context, id);
    expect(entered.customCallings[0].enteredInLcr).toBe(true);
    expect(renameCustomCalling(entered, context, id, "Something else")).toBe(entered);
  });

  it("finalizes and unlocks", () => {
    const context = makeContext();
    const workspace = emptyWorkspace(context.newId);
    expect(finalize(workspace).finalized).toBe(true);
    expect(unlock(finalize(workspace)).finalized).toBe(false);
  });
});

describe("cutAt", () => {
  const cases: Array<[boolean, boolean, number, number]> = [
    [true, true, 2, 1],
    [true, false, 2, 0],
    [false, true, 1, 1],
    [false, false, 1, 0],
  ];

  it.each(cases)("keepEvent %s, branchFirst %s", (keepEvent, branchFirst, historyLength, branchCount) => {
    const context = makeContext();
    const workspace = finalize(startedWith(context, ["Bishop", "m-new"], ["Ward Clerk", "m-other"]));
    const cut = cutAt(workspace, context, 1, keepEvent, branchFirst);
    expect(cut.live.history).toHaveLength(historyLength);
    expect(cut.branches).toHaveLength(branchCount);
    expect(cut.finalized).toBe(false);
    if (branchFirst) {
      expect(cut.branches[0]).toMatchObject({ parentId: workspace.live.id, label: "Bishop — diverges at Ward Clerk" });
      expect(cut.branches[0].history).toHaveLength(2);
    }
  });

  it("re-opens a calling the cut left filled, so its picker can open (bug 10)", () => {
    const context = makeContext();
    const workspace = startedWith(context, ["Bishop", "m-new"], ["Ward Clerk", "m-other"]);
    const cut = cutAt(workspace, context, 1, false, false);
    expect(cut.live.roots).toEqual(["Bishop", "Ward Clerk"]);
    expect(replay(indexSandbox(BASELINE, []), cut.live).vacantPool["Ward Clerk"]).toEqual({ status: "open", reason: null });
  });

  it("does nothing for a move that is not there", () => {
    const context = makeContext();
    const workspace = startedWith(context);
    expect(cutAt(workspace, context, 3, true, true)).toBe(workspace);
  });
});

describe("branches", () => {
  it("names a parked scenario for its decided pairs as well as its open callings (decided walking scenario 110)", () => {
    const context = makeContext();
    const planned = addPlannedStart(toggleRoot(emptyWorkspace(context.newId), context, "Ward Clerk"), context, "Bishop", "m-c1");
    const forked = cutAt(startSandbox(planned, context), context, 0, true, true);
    const child = forked.branches[0];
    const withMove = resolveCalling(forked, context, "Ward Clerk", "m-new");
    const resumed = resumeBranch(withMove, context, child.id);
    const parkedLive = resumed.branches.find((branch) => branch.id === forked.live.id);
    expect(parkedLive?.label).toBe("Bram Example → Bishop + Ward Clerk — parked here");
  });

  it("parks the live scenario under its own id when resuming, so its children stay nested (bug 1)", () => {
    const context = makeContext();
    const forked = cutAt(startedWith(context, ["Bishop", "m-new"]), context, 0, false, true);
    const liveId = forked.live.id;
    const child = forked.branches[0];
    expect(child.parentId).toBe(liveId);

    const withMove = resolveCalling(forked, context, "Bishop", "m-other");
    const resumed = resumeBranch(withMove, context, child.id);
    expect(resumed.live.id).toBe(child.id);
    const parkedLive = resumed.branches.find((branch) => branch.id === liveId);
    expect(parkedLive).toMatchObject({ label: "Bishop — parked here" });
    expect(resumed.branches.filter((branch) => branch.parentId === liveId)).toHaveLength(0);
    expect(resumed.live.parentId).toBe(liveId);
  });

  it("starts the sandbox when resuming from the landing page, parking nothing (bug 2)", () => {
    const context = makeContext();
    const parkedHome = goToSandboxHome(startedWith(context, ["Bishop", "m-new"]), context);
    expect(parkedHome.started).toBe(false);
    expect(parkedHome.branches).toHaveLength(1);

    const resumed = resumeBranch(parkedHome, context, parkedHome.branches[0].id);
    expect(resumed.started).toBe(true);
    expect(resumed.branches).toEqual([]);
  });

  it("keeps a branch's person roots and planned starts (bug 3)", () => {
    const context = makeContext();
    let workspace = togglePersonRoot(emptyWorkspace(context.newId), context, "m-other");
    workspace = addPlannedStart(workspace, context, "Bishop", "m-new");
    const home = goToSandboxHome(startSandbox(workspace, context), context);
    expect(home.branches[0]).toMatchObject({ personRoots: ["m-other"], plannedStarts: [{ callingId: "Bishop", personId: "m-new" }] });
  });

  it("discards a scenario with no moves when going home", () => {
    const context = makeContext();
    const home = goToSandboxHome(startedWith(context), context);
    expect(home.branches).toEqual([]);
    expect(home.live).toMatchObject({ label: DEFAULT_SCENARIO_LABEL, parentId: null, history: [] });
  });

  it("keeps a name somebody gave the scenario when parking it", () => {
    const context = makeContext();
    const named = { ...startedWith(context, ["Bishop", "m-new"]) };
    const renamedLive = { ...named, live: { ...named.live, label: "Plan A" } };
    expect(goToSandboxHome(renamedLive, context).branches[0].label).toBe("Plan A");
  });

  it("renames and deletes a branch", () => {
    const context = makeContext();
    const home = goToSandboxHome(startedWith(context, ["Bishop", "m-new"]), context);
    const id = home.branches[0].id;
    expect(renameBranch(home, context, id, "  Plan B ").branches[0].label).toBe("Plan B");
    expect(renameBranch(home, context, id, "  ")).toBe(home);
    expect(deleteBranch(home, context, id).branches).toEqual([]);
  });
});

describe("reset and the stored shape", () => {
  it("clears everything", () => {
    const context = makeContext();
    const busy = finalize(createCustomCalling(goToSandboxHome(startedWith(context, ["Bishop", "m-new"]), context), context, "Greeter", ""));
    const fresh = reset(busy, context);
    expect(fresh).toMatchObject({ started: false, branches: [], customCallings: [], finalized: false });
    expect(fresh.live.history).toEqual([]);
  });

  it("produces documents the saved-document schema accepts", () => {
    const context = makeContext();
    let workspace = startedWith(context, ["Bishop", "m-new"], ["Ward Clerk", "m-other"]);
    workspace = resolveMultiple(workspace, context, "Sunday School Teacher|m-two", ["m-new", "m-other"]);
    workspace = cutAt(workspace, context, 0, false, true);
    workspace = createCustomCalling(workspace, context, "Trek Manager/Scheduler", "Youth");
    expect(sandboxWorkspaceSchema.safeParse(workspace).success).toBe(true);
  });
});

describe("sending a copy (cs4)", () => {
  const RECEIVED_ID = "6f1c9b7e-2d4a-4c1e-9a0b-3e5f7d9c1a2b";
  const SENDER_ID = "0c8a1f3e-5b7d-4e9a-8c2b-1d3f5a7c9e0b";

  function customCalling(id: string, title: string): SandboxCalling {
    return { id, title, org: "Custom", gender: "any", adultOnly: false, reportsTo: null, custom: true, enteredInLcr: false };
  }

  function sentScenario(): SandboxScenario {
    return {
      id: "scenario-sender",
      label: "Spring changes",
      parentId: "scenario-older",
      roots: ["Bishop", "custom-shared"],
      personRoots: [],
      plannedStarts: [],
      history: [
        { id: "event-a", type: "assign", callingId: "custom-shared", personId: "m-new", fromCallingId: null },
        { id: "event-b", type: "toggle", poolKind: "calling", key: "custom-shared" },
      ],
      receivedFrom: null,
    };
  }

  function incoming(overrides: Partial<IncomingScenario> = {}): IncomingScenario {
    return {
      receivedId: RECEIVED_ID,
      senderUserId: SENDER_ID,
      senderName: "Arlo Example",
      senderFirstName: "Arlo",
      // The shape Postgres returns for a timestamptz, microseconds and all.
      sentAt: "2026-12-05T17:04:11.123456+00:00",
      label: "Spring changes",
      scenario: sentScenario(),
      customCallings: [customCalling("custom-shared", "Choir Librarian")],
      ...overrides,
    };
  }

  it("sends only the custom callings the scenario names, under the label the sender sees, with no receivedFrom", () => {
    const scenario = { ...sentScenario(), receivedFrom: { receivedId: RECEIVED_ID, userId: null, name: "Someone", sentAt: "2026-12-01T00:00:00Z" } };
    const copy = scenarioForSending(scenario, "Bishop — Dane Example", [
      customCalling("custom-shared", "Choir Librarian"),
      customCalling("custom-unused", "Hall Monitor"),
    ]);
    expect(copy.scenario.label).toBe("Bishop — Dane Example");
    expect(copy.scenario.receivedFrom).toBeNull();
    expect(copy.customCallings.map((calling) => calling.id)).toEqual(["custom-shared"]);
    expect(receivedPayloadSchema.safeParse(copy).success).toBe(true);
  });

  it("cuts a label that would not fit, rather than letting the send fail", () => {
    const copy = scenarioForSending(sentScenario(), "x".repeat(400), []);
    expect(copy.scenario.label.length).toBe(200);
  });

  it("adds the copy as a top-level branch the receiver owns, named after the sender", () => {
    const context = makeContext();
    const workspace = addReceivedScenario(emptyWorkspace(context.newId), context, incoming());

    expect(workspace.branches).toHaveLength(1);
    const branch = workspace.branches[0];
    expect(branch.label).toBe("From Arlo: Spring changes");
    expect(branch.parentId).toBeNull();
    expect(branch.id).not.toBe("scenario-sender");
    expect(branch.receivedFrom).toEqual({
      receivedId: RECEIVED_ID,
      userId: SENDER_ID,
      name: "Arlo Example",
      sentAt: "2026-12-05T17:04:11.123456+00:00",
    });
    expect(workspace.customCallings.map((calling) => calling.id)).toEqual(["custom-shared"]);
    expect(hasReceivedScenario(workspace, RECEIVED_ID)).toBe(true);
    expect(sandboxWorkspaceSchema.safeParse(workspace).success).toBe(true);
  });

  it("adding the same received id twice leaves one branch", () => {
    const context = makeContext();
    const once = addReceivedScenario(emptyWorkspace(context.newId), context, incoming());
    const twice = addReceivedScenario(once, context, incoming());
    expect(twice).toBe(once);
    expect(twice.branches).toHaveLength(1);
  });

  it("gives a clashing custom calling a fresh id and remaps every reference to it", () => {
    const context = makeContext();
    const start: SandboxWorkspace = {
      ...emptyWorkspace(context.newId),
      customCallings: [customCalling("custom-shared", "Something else entirely")],
    };
    const workspace = addReceivedScenario(start, context, incoming());

    expect(workspace.customCallings).toHaveLength(2);
    expect(workspace.customCallings[0].title).toBe("Something else entirely");
    const remapped = workspace.customCallings[1];
    expect(remapped.title).toBe("Choir Librarian");
    expect(remapped.id).not.toBe("custom-shared");

    const branch = workspace.branches[0];
    expect(branch.roots).toEqual(["Bishop", remapped.id]);
    expect(branch.history[0]).toMatchObject({ type: "assign", callingId: remapped.id });
    expect(branch.history[1]).toMatchObject({ type: "toggle", key: remapped.id });

    const draft = replay(indexSandbox(BASELINE, workspace.customCallings), branch);
    expect(draft.occupancy[remapped.id]).toBe("m-new");
    expect(draft.skipped).toEqual([]);
  });

  it("keeps one copy of a custom calling that arrives again unchanged", () => {
    const context = makeContext();
    const start: SandboxWorkspace = {
      ...emptyWorkspace(context.newId),
      customCallings: [customCalling("custom-shared", "Choir Librarian")],
    };
    const workspace = addReceivedScenario(start, context, incoming());
    expect(workspace.customCallings).toHaveLength(1);
    expect(workspace.branches[0].roots).toEqual(["Bishop", "custom-shared"]);
  });

  it("names a sender whose account has gone without failing the schema", () => {
    const context = makeContext();
    const workspace = addReceivedScenario(
      emptyWorkspace(context.newId),
      context,
      incoming({ senderUserId: null, senderName: null, senderFirstName: null }),
    );
    expect(workspace.branches[0].label).toBe("From A former bishopric member: Spring changes");
    expect(sandboxWorkspaceSchema.safeParse(workspace).success).toBe(true);
  });

  it("leaves the receiver's live scenario and lock alone", () => {
    const context = makeContext();
    const start = finalize({ ...emptyWorkspace(context.newId), started: true });
    const workspace = addReceivedScenario(start, context, incoming());
    expect(workspace.live).toBe(start.live);
    expect(workspace.finalized).toBe(true);
  });
});
