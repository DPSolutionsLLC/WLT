"use client";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { moveCountLabel } from "@/lib/callings/sandbox/display";
import { matchingScenarios } from "@/lib/callings/sandbox/engine";
import type { SandboxScenario } from "@/lib/callings/sandbox/types";

// "(n)" beside a starting point: how many SAVED BRANCHES touch this calling or person (P1, which moved
// the prototype's agenda-queue badges onto the Step 1 chips; bug 7, branches only). Tapping it opens
// the list, and View in Scenarios opens the filtered browser. That swap closes this window first, and
// each window closes only itself (100-D1).

export type CountTarget = { kind: "calling" | "person"; id: string; label: string };

export function CountBadge({
  target,
  branches,
  onOpen,
}: {
  target: CountTarget;
  branches: readonly SandboxScenario[];
  onOpen: (target: CountTarget) => void;
}) {
  const count = matchingScenarios(target.kind, target.id, branches).length;
  if (count === 0) return null;
  return (
    <button
      type="button"
      onClick={() => onOpen(target)}
      aria-label={`${target.label} is in ${count} saved scenario${count === 1 ? "" : "s"}`}
      className="inline-flex min-h-11 items-center px-1 font-bold text-gold underline decoration-gold underline-offset-2"
    >
      ({count})
    </button>
  );
}

export function CountPopover({
  target,
  branches,
  onClose,
  onViewInScenarios,
}: {
  target: CountTarget | null;
  branches: readonly SandboxScenario[];
  onClose: () => void;
  onViewInScenarios: (target: CountTarget) => void;
}) {
  const matches = target ? matchingScenarios(target.kind, target.id, branches) : [];
  return (
    <Modal isOpen={target !== null} onClose={onClose} title={target?.label ?? "Saved scenarios"}>
      {target ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted">
            Appears in {matches.length} saved scenario{matches.length === 1 ? "" : "s"} — a scenario counts if this{" "}
            {target.kind === "calling" ? "calling" : "person"} was ever assigned, or is still an open starting point, on
            that path.
          </p>
          <ul className="max-h-48 overflow-y-auto rounded-lg border border-border">
            {matches.map((scenario) => (
              <li
                key={scenario.id}
                className="flex items-center justify-between gap-3 border-b border-border px-3 py-2 last:border-b-0"
              >
                <span className="min-w-0 text-sm font-semibold break-words">{scenario.label}</span>
                <span className="shrink-0 text-xs text-muted">{moveCountLabel(scenario)}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            <Button onClick={() => onViewInScenarios(target)}>View in Scenarios</Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
