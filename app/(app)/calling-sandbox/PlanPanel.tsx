"use client";

import { ArrowRight, ChevronDown, ChevronUp, GitBranch, Lock, Scissors, Send } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { memberName, plural, seatLabel, type SandboxModel } from "@/lib/callings/sandbox/display";
import { traceChain } from "@/lib/callings/sandbox/engine";
import type { SandboxEvent, SandboxSkipped, SandboxWorkspace } from "@/lib/callings/sandbox/types";
import { cutAt, finalize, type SandboxDispatch } from "@/lib/callings/sandbox/workspaceActions";

// "SCENARIO SO FAR" — the moves, in order, each one a place to cut the timeline (the prototype's plan
// box and point menu, its words kept).
//
// Changes: a move naming somebody or a seat no longer on the ward list still shows in its place,
// struck through with a sentence, and stays cuttable (D2); Finalize also waits for those to be changed
// or cut; and the finalized note is true — exposing a plan at a meeting is not built (P8).

type AssignMove = Extract<SandboxEvent, { type: "assign" }> & { historyIndex: number };

const SKIPPED_SENTENCE: Record<SandboxSkipped["reason"], string> = {
  person_gone: "No longer on the ward list",
  calling_gone: "This calling is no longer on the ward list",
};

export function finalizeBlockers(workspace: SandboxWorkspace, model: SandboxModel) {
  const openVacant = Object.values(model.draft.vacantPool).filter((entry) => entry.status === "open").length;
  const openPeople = Object.values(model.draft.memberPool).filter((entry) => entry.status === "open").length;
  const assignIds = new Set(workspace.live.history.filter((event) => event.type === "assign").map((event) => event.id));
  const skippedMoves = model.draft.skipped.filter((entry) => entry.eventId !== null && assignIds.has(entry.eventId)).length;
  const moves = assignIds.size;
  return {
    openCount: openVacant + openPeople,
    skippedMoves,
    canFinalize: workspace.started && moves > 0 && openVacant + openPeople === 0 && skippedMoves === 0,
  };
}

export type PlanPanelProps = {
  workspace: SandboxWorkspace;
  model: SandboxModel;
  dispatch: SandboxDispatch;
  requireUnlocked: () => boolean;
  onReopenCalling: (callingId: string | null) => void;
  onSend: () => void;
};

export function PlanPanel({ workspace, model, dispatch, requireUnlocked, onReopenCalling, onSend }: PlanPanelProps) {
  const [pointIndex, setPointIndex] = useState<number | null>(null);
  const [pointStep, setPointStep] = useState<"change" | "after" | null>(null);

  const moves: AssignMove[] = workspace.live.history.flatMap((event, historyIndex) =>
    event.type === "assign" ? [{ ...event, historyIndex }] : [],
  );
  const skippedByEvent = new Map(
    model.draft.skipped.flatMap((entry) => (entry.eventId === null ? [] : [[entry.eventId, entry.reason] as const])),
  );
  const { openCount, skippedMoves, canFinalize } = finalizeBlockers(workspace, model);

  function cut(move: AssignMove, keepEvent: boolean, branchFirst: boolean) {
    dispatch((current, context) => cutAt(current, context, move.historyIndex, keepEvent, branchFirst));
    setPointIndex(null);
    setPointStep(null);
    onReopenCalling(keepEvent ? null : move.callingId);
  }

  function chainSentence(move: AssignMove): string {
    const applied = moves.filter((entry) => !skippedByEvent.has(entry.id));
    const chain = traceChain(move.callingId, move.personId, applied);
    if (chain.callings.size <= 1 && chain.persons.size <= 1) {
      return "Nothing else in the scenario is connected to this move — a clean cut.";
    }
    const callings = [...chain.callings].filter((id) => id !== move.callingId).map((id) => seatLabel(model, id));
    const people = [...chain.persons].filter((id) => id !== move.personId).map((id) => memberName(model, id));
    return (
      `This is connected to: ${callings.join(", ") || "no other callings"} · ${people.join(", ") || "no other people"}. ` +
      "Cutting here only removes what comes after it chronologically — anything in that connected set that sits earlier stays put."
    );
  }

  return (
    <Card className="p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-semibold">{workspace.finalized ? "Plan (finalized)" : "Scenario so far"}</h3>
        <div className="flex flex-wrap items-center gap-2">
          {workspace.finalized ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-pine-soft px-3 py-1 text-xs text-pine">
              <Lock aria-hidden="true" size={12} /> Adaptable — click any move to reconsider it
            </span>
          ) : null}
          <Button variant="secondary" onClick={onSend}>
            <Send aria-hidden="true" size={13} /> Send a copy
          </Button>
        </div>
      </div>

      {moves.length === 0 ? <p className="text-sm text-muted">No moves yet — resolve something in the pools above.</p> : null}

      <ol>
        {moves.map((move) => {
          const open = pointIndex === move.historyIndex;
          const skippedReason = skippedByEvent.get(move.id);
          return (
            <li key={move.id} className="mb-2 overflow-hidden rounded-lg border border-border">
              <button
                type="button"
                aria-expanded={open}
                onClick={() => {
                  if (!requireUnlocked()) return;
                  setPointIndex(open ? null : move.historyIndex);
                  setPointStep(null);
                }}
                className="flex min-h-11 w-full items-center justify-between gap-2 bg-background px-3 py-2 text-left"
              >
                <span className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
                  <Scissors aria-hidden="true" size={12} className="opacity-50" />
                  <span className={skippedReason ? "line-through" : undefined}>
                    {memberName(model, move.personId)}
                  </span>
                  <ArrowRight aria-hidden="true" size={13} className="text-muted" />
                  <span className="sr-only">to</span>
                  <span className={`font-display font-semibold ${skippedReason ? "line-through" : ""}`}>
                    {seatLabel(model, move.callingId)}
                  </span>
                  {move.fromCallingId ? (
                    <span className="text-muted">(was {seatLabel(model, move.fromCallingId)})</span>
                  ) : null}
                  {skippedReason ? (
                    <span className="w-full text-xs font-semibold text-rust">{SKIPPED_SENTENCE[skippedReason]}</span>
                  ) : null}
                </span>
                {open ? <ChevronUp aria-hidden="true" size={14} /> : <ChevronDown aria-hidden="true" size={14} />}
              </button>
              {open ? (
                <div className="border-t border-gold bg-gold-soft p-3">
                  <p className="mb-2 text-xs">{chainSentence(move)}</p>
                  {pointStep === null ? (
                    <div className="flex flex-wrap gap-2">
                      <Button variant="secondary" onClick={() => setPointStep("change")}>
                        Change this decision
                      </Button>
                      <Button variant="secondary" onClick={() => setPointStep("after")}>
                        Keep this, explore what comes after
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <Button onClick={() => cut(move, pointStep === "after", false)}>Discard what follows</Button>
                      <Button onClick={() => cut(move, pointStep === "after", true)}>
                        <GitBranch aria-hidden="true" size={13} /> Save as a branch, then continue
                      </Button>
                      <Button variant="secondary" onClick={() => setPointStep(null)}>
                        Back
                      </Button>
                    </div>
                  )}
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        {workspace.finalized ? (
          <span className="text-sm text-muted">Saved as a draft plan. Only you can see it.</span>
        ) : (
          <>
            <span className="text-sm text-muted">
              {skippedMoves > 0
                ? `${plural(skippedMoves, "move")} name${skippedMoves === 1 ? "s" : ""} someone or a calling no longer on the ward list — change or cut ${skippedMoves === 1 ? "it" : "them"} first.`
                : canFinalize
                  ? "Every ripple is placed or accepted."
                  : `${plural(openCount, "item")} still need${openCount === 1 ? "s" : ""} a decision.`}
            </span>
            <Button disabled={!canFinalize} onClick={() => dispatch((current) => finalize(current))}>
              Finalize scenario
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}
