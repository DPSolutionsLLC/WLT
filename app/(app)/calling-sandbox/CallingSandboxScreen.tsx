"use client";

import type { CallingSandboxView } from "@/lib/callings/sandbox/sandboxView";
import type { ReceivedScenario } from "@/lib/callings/sandbox/store";
import type { SandboxBaseline, SavedWorkspace } from "@/lib/callings/sandbox/types";

// The calling sandbox's client root (ITER-060). Slice cs1 is the shell only, so the tile, the gate
// and the release bounce can be tested end to end; slice cs3 builds the screens, autosave and
// undo/redo on these props.

export type CallingSandboxScreenProps = {
  baseline: SandboxBaseline;
  initialWorkspace: SavedWorkspace;
  received: ReceivedScenario[];
  initialView: CallingSandboxView;
  wardTimezone: string;
  currentUserId: string;
};

export function CallingSandboxScreen(_props: CallingSandboxScreenProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold text-foreground">Calling sandbox</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Work the pools until every ripple is placed or accepted, then finalize. Nothing here
          changes a real calling.
        </p>
      </div>
    </div>
  );
}
