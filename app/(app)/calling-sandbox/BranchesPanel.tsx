"use client";

import { GitBranch, Play } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";
import { TEXT_INPUT_CLASSES } from "@/app/(app)/calling-sandbox/CustomCallingsPanel";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDeleteButton } from "@/components/ui/ConfirmDeleteButton";
import { moveCountLabel } from "@/lib/callings/sandbox/display";
import type { SandboxScenario, SandboxWorkspace } from "@/lib/callings/sandbox/types";
import {
  deleteBranch,
  renameBranch,
  resumeBranch,
  type SandboxDispatch,
} from "@/lib/callings/sandbox/workspaceActions";

// SAVED BRANCHES — parked alternate timelines (the prototype's box). A rename is applied when the
// field is left or Enter is pressed, so it is one undo step rather than one per keystroke (bug 9).
// A copy another bishopric member sent shows who it came from (cs4).

function BranchRow({
  branch,
  dispatch,
  requireUnlocked,
}: {
  branch: SandboxScenario;
  dispatch: SandboxDispatch;
  requireUnlocked: () => boolean;
}) {
  const inputId = useId();
  const [draft, setDraft] = useState(branch.label);

  function commit() {
    if (draft.trim() === "" || draft.trim() === branch.label) {
      setDraft(branch.label);
      return;
    }
    dispatch((workspace, context) => renameBranch(workspace, context, branch.id, draft));
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") event.currentTarget.blur();
  }

  return (
    <li className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background p-3">
      <div className="flex min-w-0 basis-full items-center gap-2 sm:basis-0 sm:flex-1">
        <GitBranch aria-hidden="true" size={15} className="shrink-0 text-pine" />
        <div className="min-w-0 flex-1">
          <label htmlFor={inputId} className="sr-only">
            Branch name
          </label>
          <input
            id={inputId}
            value={draft}
            maxLength={200}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commit}
            onKeyDown={onKeyDown}
            className={`${TEXT_INPUT_CLASSES} w-full border-transparent bg-transparent font-semibold hover:border-border focus:border-border`}
          />
          <p className="flex flex-wrap items-center gap-2 px-3 text-xs text-muted">
            {moveCountLabel(branch)}
            {branch.receivedFrom ? (
              <span className="rounded-full bg-pine-soft px-2 py-0.5 text-[10px] font-semibold text-pine">
                From {branch.receivedFrom.name}
              </span>
            ) : null}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          onClick={() => {
            if (!requireUnlocked()) return;
            dispatch((workspace, context) => resumeBranch(workspace, context, branch.id));
          }}
        >
          <Play aria-hidden="true" size={12} /> Resume this path
        </Button>
        <ConfirmDeleteButton
          label="Delete"
          onConfirm={() => dispatch((workspace, context) => deleteBranch(workspace, context, branch.id))}
        />
      </div>
    </li>
  );
}

export function BranchesPanel({
  workspace,
  dispatch,
  requireUnlocked,
}: {
  workspace: SandboxWorkspace;
  dispatch: SandboxDispatch;
  requireUnlocked: () => boolean;
}) {
  if (workspace.branches.length === 0) return null;
  return (
    <Card>
      <h3 className="mb-3 font-display text-lg font-semibold">Saved branches</h3>
      <ul>
        {workspace.branches.map((branch) => (
          <BranchRow
            key={`${branch.id}:${branch.label}`}
            branch={branch}
            dispatch={dispatch}
            requireUnlocked={requireUnlocked}
          />
        ))}
      </ul>
    </Card>
  );
}
