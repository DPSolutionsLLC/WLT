"use client";

import { GitBranch, Play, Send } from "lucide-react";
import type { CountTarget } from "@/app/(app)/calling-sandbox/CountPopover";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { moveCountLabel, scenarioLabel, type SandboxModel } from "@/lib/callings/sandbox/display";
import { matchingScenarios } from "@/lib/callings/sandbox/engine";
import type { SandboxScenario, SandboxWorkspace } from "@/lib/callings/sandbox/types";

// THE SCENARIOS BROWSER (the prototype's window, its words kept). Unfiltered, every saved branch nests
// under whatever it diverged from and the live scenario is marked. Filtered from a "(n)" badge, it is a
// flat list of the saved BRANCHES touching that calling or person — the same list the badge counted
// (bug 7). Go to this scenario closes this window and resumes the branch; Send a copy (cs4) closes it
// and opens the send window. Neither shuts another window (100-D1).

type ScenarioNode = { scenario: SandboxScenario; isLive: boolean };

export type BrowserState = { open: boolean; filter: CountTarget | null };

export type ScenariosBrowserProps = {
  state: BrowserState;
  workspace: SandboxWorkspace;
  model: SandboxModel;
  onClose: () => void;
  onClearFilter: () => void;
  onGoTo: (branchId: string) => void;
  onSend: (scenario: SandboxScenario) => void;
};

export function ScenariosBrowser({ state, workspace, model, onClose, onClearFilter, onGoTo, onSend }: ScenariosBrowserProps) {
  const nodes: ScenarioNode[] = [
    ...(workspace.started ? [{ scenario: workspace.live, isLive: true }] : []),
    ...workspace.branches.map((scenario) => ({ scenario, isLive: false })),
  ];
  const nodeIds = new Set(nodes.map((node) => node.scenario.id));

  const topLevel: ScenarioNode[] = state.filter
    ? matchingScenarios(state.filter.kind, state.filter.id, workspace.branches).map((scenario) => ({
        scenario,
        isLive: false,
      }))
    : nodes.filter((node) => node.scenario.parentId === null || !nodeIds.has(node.scenario.parentId));

  function renderNode(node: ScenarioNode, depth: number, seen: ReadonlySet<string>) {
    const children =
      state.filter || seen.has(node.scenario.id)
        ? []
        : nodes.filter((child) => child.scenario.parentId === node.scenario.id && child.scenario.id !== node.scenario.id);
    const nextSeen = new Set([...seen, node.scenario.id]);
    return (
      <li key={`${node.isLive ? "live" : "branch"}:${node.scenario.id}`} style={{ marginLeft: Math.min(depth, 6) * 14 }}>
        <div className="mb-2 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface-raised p-3">
          <GitBranch aria-hidden="true" size={14} className={node.isLive ? "text-pine" : "text-muted"} />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold break-words">
              {scenarioLabel(model.index, node.scenario)}
              {node.isLive ? (
                <span className="rounded-full bg-pine-soft px-2 py-0.5 text-[10px] font-bold text-pine">LIVE</span>
              ) : null}
              {node.scenario.receivedFrom ? (
                <span className="rounded-full bg-pine-soft px-2 py-0.5 text-[10px] font-semibold text-pine">
                  From {node.scenario.receivedFrom.name}
                </span>
              ) : null}
            </p>
            <p className="text-xs text-muted">{moveCountLabel(node.scenario)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => onSend(node.scenario)}>
              <Send aria-hidden="true" size={12} /> Send a copy
            </Button>
            {node.isLive ? null : (
              <Button variant="secondary" onClick={() => onGoTo(node.scenario.id)}>
                <Play aria-hidden="true" size={12} /> Go to this scenario
              </Button>
            )}
          </div>
        </div>
        {children.length > 0 ? <ul>{children.map((child) => renderNode(child, depth + 1, nextSeen))}</ul> : null}
      </li>
    );
  }

  return (
    <Modal isOpen={state.open} onClose={onClose} title="Scenarios">
      <div className="flex flex-col gap-3">
        {state.filter ? (
          <p className="text-sm text-muted">
            Showing only scenarios involving <strong className="text-foreground">{state.filter.label}</strong>.{" "}
            <button type="button" className="min-h-11 text-xs font-semibold underline" onClick={onClearFilter}>
              show all scenarios
            </button>
          </p>
        ) : (
          <p className="text-sm text-muted">
            Every saved branch, nested under whatever it diverged from. The live scenario is marked.
          </p>
        )}
        {topLevel.length === 0 ? (
          <p className="text-sm text-muted">
            {state.filter ? "No scenarios involve this." : "No scenarios yet — start one from Step 1."}
          </p>
        ) : (
          <ul>{topLevel.map((node) => renderNode(node, 0, new Set()))}</ul>
        )}
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}
