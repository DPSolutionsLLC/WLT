import { useCallback, useRef, useState, type ComponentType } from "react";
import { buildBaseline, type RosterRow } from "@/lib/callings/sandbox/baseline";
import { buildModel, type SandboxModel } from "@/lib/callings/sandbox/display";
import { indexSandbox, replay } from "@/lib/callings/sandbox/engine";
import type { SandboxWorkspace } from "@/lib/callings/sandbox/types";
import {
  emptyWorkspace,
  type SandboxActionContext,
  type SandboxDispatch,
} from "@/lib/callings/sandbox/workspaceActions";

// A calling sandbox panel under test, driven by the REAL reducers: every dispatch is applied to the
// workspace and the panel re-renders, so a test asserts what a bishopric member would see. Made-up
// names only.

function row(id: string, firstName: string, callings: string | null, overrides: Partial<RosterRow> = {}): RosterRow {
  return { id, firstName, lastName: "Example", gender: "male", category: "adult", callings, ...overrides };
}

export const BASELINE = buildBaseline({
  formerMembers: [{ id: "m-ruby", firstName: "Ruby", lastName: "Example" }],
  members: [
    row("m-bishop", "Arlo", "Bishop"),
    row("m-c1", "Bram", "Bishopric First Counselor"),
    row("m-c2", "Cyrus", "Bishopric Second Counselor"),
    row("m-dane", "Dane", null),
    row("m-fay", "Fay", null, { gender: "female" }),
    row("m-gwen", "Gwen", "Relief Society Secretary", { gender: "female" }),
  ],
  today: "2026-12-04",
});

export function makeContext(): SandboxActionContext {
  let counter = 0;
  return {
    baseline: BASELINE,
    newId: (prefix) => {
      counter += 1;
      return `${prefix}-${counter}`;
    },
  };
}

export function freshWorkspace(overrides: Partial<SandboxWorkspace["live"]> = {}, rest: Partial<SandboxWorkspace> = {}) {
  const base = emptyWorkspace(makeContext().newId);
  return { ...base, ...rest, live: { ...base.live, ...overrides } };
}

export type HarnessPanelProps = {
  workspace: SandboxWorkspace;
  model: SandboxModel;
  dispatch: SandboxDispatch;
};

export function SandboxHarness({
  initial,
  panel: Panel,
  onChange,
}: {
  initial: SandboxWorkspace;
  panel: ComponentType<HarnessPanelProps>;
  onChange?: (workspace: SandboxWorkspace) => void;
}) {
  const [context] = useState(makeContext);
  const [workspace, setWorkspace] = useState(initial);
  const ref = useRef(initial);
  const index = indexSandbox(BASELINE, workspace.customCallings);
  const model = buildModel(index, replay(index, workspace.live));

  const dispatch: SandboxDispatch = useCallback(
    (action) => {
      const next = action(ref.current, context);
      ref.current = next;
      setWorkspace(next);
      onChange?.(next);
      return next;
    },
    [context, onChange],
  );

  return <Panel workspace={workspace} model={model} dispatch={dispatch} />;
}
