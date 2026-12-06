"use client";

import { GitBranch, Home, Redo2, Undo2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BranchesPanel } from "@/app/(app)/calling-sandbox/BranchesPanel";
import { CountPopover, type CountTarget } from "@/app/(app)/calling-sandbox/CountPopover";
import { CustomCallingsPanel } from "@/app/(app)/calling-sandbox/CustomCallingsPanel";
import { LockDialog } from "@/app/(app)/calling-sandbox/LockDialog";
import { PlanPanel } from "@/app/(app)/calling-sandbox/PlanPanel";
import { PoolsPanel } from "@/app/(app)/calling-sandbox/PoolsPanel";
import { ReceivedScenariosPanel } from "@/app/(app)/calling-sandbox/ReceivedScenariosPanel";
import { ScenariosBrowser, type BrowserState } from "@/app/(app)/calling-sandbox/ScenariosBrowser";
import { SendScenarioWindow, type SendTarget } from "@/app/(app)/calling-sandbox/SendScenarioWindow";
import { StepOnePanel } from "@/app/(app)/calling-sandbox/StepOnePanel";
import { Button } from "@/components/ui/Button";
import { ConfirmDeleteButton } from "@/components/ui/ConfirmDeleteButton";
import { FormError } from "@/components/ui/FormError";
import { buildModel, scenarioLabel } from "@/lib/callings/sandbox/display";
import { indexSandbox, replay } from "@/lib/callings/sandbox/engine";
import type { CallingSandboxView } from "@/lib/callings/sandbox/sandboxView";
import type { ReceivedScenario } from "@/lib/callings/sandbox/store";
import type {
  SandboxBaseline,
  SandboxRecipient,
  SandboxScenario,
  SandboxWorkspace,
  SavedWorkspace,
} from "@/lib/callings/sandbox/types";
import {
  addReceivedScenario,
  emptyWorkspace,
  goToSandboxHome,
  hasReceivedScenario,
  reset,
  resumeBranch,
  unlock,
  type IncomingScenario,
  type SandboxAction,
  type SandboxActionContext,
} from "@/lib/callings/sandbox/workspaceActions";
import { MAX_SANDBOX_BRANCHES } from "@/lib/validation/callingSandbox";

// THE CALLING SANDBOX'S CLIENT ROOT (ITER-060 cs3, plans/calling-sandbox.md Task 8).
//
// It owns the workspace, the undo and redo stacks and the autosave, and nothing else: every change is
// a pure reducer from workspaceActions.ts handed to `dispatch`, so an undo snapshot is simply the
// previous workspace. Undo and redo are not saved (P2) and stop at 100 steps.
//
// AUTOSAVE: 800 ms after the last change, a PUT naming the version this screen last saved. A stale
// version is a 409 (another window saved since) — the screen then STOPS saving and offers Reload, and
// never overwrites the other window's work. Leaving the page or hiding the tab saves what is pending.
//
// A finalized scenario is locked: the actions the prototype guards open the lock dialog instead
// (`requireUnlocked`). Undo, redo, Sandbox home, Start over, branch renames and deletes, and custom
// calling edits are not guarded, as in the prototype.

const UNDO_LIMIT = 100;
const SAVE_DEBOUNCE_MS = 800;
// A browser refuses a keepalive request body over 64 KB, so a larger sandbox saves normally.
const KEEPALIVE_BODY_LIMIT = 60_000;
const SAVE_FAILED_MESSAGE = "Could not save your sandbox. Your changes are still on this screen — try again.";

type SaveState = "idle" | "saved" | "saving" | "error" | "conflict";
type SaveOutcome = "saved" | "busy" | "failed";

const FLUSH_ATTEMPTS = 50;
const FLUSH_WAIT_MS = 200;
const ADD_SAVE_FAILED = "Could not save the copy into your sandbox, so it is still here. Try again.";
const SANDBOX_FULL = `Your sandbox already holds ${MAX_SANDBOX_BRANCHES} scenarios. Delete one first.`;

async function markReceived(id: string, action: "added" | "dismissed"): Promise<string | undefined> {
  try {
    const response = await fetch(`/api/calling-sandbox/received/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (response.ok) return undefined;
    return await readErrorMessage(response, "Could not update the scenario. Please try again.");
  } catch (error) {
    console.error("Updating a received calling scenario failed", error);
    return "Could not update the scenario. Check your connection and try again.";
  }
}

function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const parsed = (await response.json()) as { error?: unknown };
    return typeof parsed.error === "string" ? parsed.error : fallback;
  } catch {
    return fallback;
  }
}

async function saveView(view: CallingSandboxView): Promise<void> {
  const response = await fetch("/api/session/page-view", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ page: "calling_sandbox", view }),
  });
  if (!response.ok) throw new Error(await readErrorMessage(response, "Could not remember how you left this page."));
}

export type CallingSandboxScreenProps = {
  baseline: SandboxBaseline;
  initialWorkspace: SavedWorkspace;
  received: ReceivedScenario[];
  initialView: CallingSandboxView;
  wardTimezone: string;
  currentUserId: string;
  recipients: SandboxRecipient[];
};

export function CallingSandboxScreen({
  baseline,
  initialWorkspace,
  received,
  initialView,
  wardTimezone,
  recipients,
}: CallingSandboxScreenProps) {
  const [workspace, setWorkspace] = useState<SandboxWorkspace>(
    () => initialWorkspace.document ?? emptyWorkspace(newId),
  );
  const [undoStack, setUndoStack] = useState<SandboxWorkspace[]>([]);
  const [redoStack, setRedoStack] = useState<SandboxWorkspace[]>([]);
  const [uiEpoch, setUiEpoch] = useState(0);

  const [view, setView] = useState<CallingSandboxView>(initialView);
  const [viewError, setViewError] = useState<string | undefined>();
  const [expandedCallingId, setExpandedCallingId] = useState<string | null>(null);
  const [browser, setBrowser] = useState<BrowserState>({ open: false, filter: null });
  const [countTarget, setCountTarget] = useState<CountTarget | null>(null);
  const [lockOpen, setLockOpen] = useState(false);
  const [sendTarget, setSendTarget] = useState<SendTarget | null>(null);
  const [sendWindowKey, setSendWindowKey] = useState(0);

  const [saveState, setSaveState] = useState<SaveState>(initialWorkspace.version > 0 ? "saved" : "idle");
  const [saveMessage, setSaveMessage] = useState<string | undefined>();

  const workspaceRef = useRef(workspace);
  const versionRef = useRef(initialWorkspace.version);
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);
  const conflictRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveAgainRef = useRef<() => void>(() => undefined);

  const context: SandboxActionContext = useMemo(() => ({ baseline, newId }), [baseline]);
  const index = useMemo(() => indexSandbox(baseline, workspace.customCallings), [baseline, workspace.customCallings]);
  const draft = useMemo(() => replay(index, workspace.live), [index, workspace.live]);
  const model = useMemo(() => buildModel(index, draft), [index, draft]);

  const saveNow = useCallback(async (keepalive = false): Promise<SaveOutcome> => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (conflictRef.current) return "failed";
    if (savingRef.current) return "busy";
    if (!dirtyRef.current) return "saved";
    let outcome: SaveOutcome = "failed";

    const body = JSON.stringify({ baseVersion: versionRef.current, document: workspaceRef.current });
    savingRef.current = true;
    dirtyRef.current = false;
    setSaveState("saving");

    try {
      const response = await fetch("/api/calling-sandbox/workspace", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: keepalive && body.length <= KEEPALIVE_BODY_LIMIT,
      });
      if (response.status === 409) {
        conflictRef.current = true;
        setSaveState("conflict");
        setSaveMessage(await readErrorMessage(response, "This sandbox changed in another window. Reload to see the latest."));
        return "failed";
      }
      if (!response.ok) {
        dirtyRef.current = true;
        setSaveState("error");
        setSaveMessage(SAVE_FAILED_MESSAGE);
        console.error("Calling sandbox save failed", { status: response.status });
        return "failed";
      }
      const parsed = (await response.json()) as { version: number };
      versionRef.current = parsed.version;
      setSaveMessage(undefined);
      setSaveState(dirtyRef.current ? "saving" : "saved");
      outcome = "saved";
    } catch (error) {
      dirtyRef.current = true;
      setSaveState("error");
      setSaveMessage(SAVE_FAILED_MESSAGE);
      console.error("Calling sandbox save failed", error);
    } finally {
      savingRef.current = false;
    }

    if (dirtyRef.current && !conflictRef.current) saveAgainRef.current();
    return outcome;
  }, []);

  // Saves what is on screen NOW and says whether it was kept. A save already in flight may predate the
  // latest change, so it waits for that one and saves again.
  const flushSave = useCallback(async (): Promise<boolean> => {
    for (let attempt = 0; attempt < FLUSH_ATTEMPTS; attempt += 1) {
      const outcome = await saveNow();
      if (outcome !== "busy") return outcome === "saved";
      await new Promise((resolve) => setTimeout(resolve, FLUSH_WAIT_MS));
    }
    return false;
  }, [saveNow]);

  const scheduleSave = useCallback(() => {
    if (conflictRef.current) return;
    dirtyRef.current = true;
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => void saveNow(), SAVE_DEBOUNCE_MS);
  }, [saveNow]);

  // A change made while a save was in flight is saved once that one finishes.
  useEffect(() => {
    saveAgainRef.current = () => {
      timerRef.current = setTimeout(() => void saveNow(), SAVE_DEBOUNCE_MS);
    };
  }, [saveNow]);

  useEffect(() => {
    function onVisibilityChange() {
      if (document.visibilityState === "hidden" && dirtyRef.current) void saveNow(true);
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (dirtyRef.current) void saveNow(true);
    };
  }, [saveNow]);

  function show(next: SandboxWorkspace, previous: SandboxWorkspace, resetUi: boolean) {
    workspaceRef.current = next;
    setWorkspace(next);
    if (resetUi || next.live.id !== previous.live.id || next.started !== previous.started) {
      setUiEpoch((epoch) => epoch + 1);
      setExpandedCallingId(null);
    }
    scheduleSave();
  }

  function dispatch(action: SandboxAction): SandboxWorkspace {
    const current = workspaceRef.current;
    const next = action(current, context);
    if (next === current) return current;
    setUndoStack((stack) => [...stack, current].slice(-UNDO_LIMIT));
    setRedoStack([]);
    show(next, current, false);
    return next;
  }

  function undo() {
    const previous = undoStack[undoStack.length - 1];
    if (!previous) return;
    const current = workspaceRef.current;
    setUndoStack((stack) => stack.slice(0, -1));
    setRedoStack((stack) => [...stack, current].slice(-UNDO_LIMIT));
    show(previous, current, true);
  }

  function redo() {
    const next = redoStack[redoStack.length - 1];
    if (!next) return;
    const current = workspaceRef.current;
    setRedoStack((stack) => stack.slice(0, -1));
    setUndoStack((stack) => [...stack, current].slice(-UNDO_LIMIT));
    show(next, current, true);
  }

  function requireUnlocked(): boolean {
    if (!workspaceRef.current.finalized) return true;
    setLockOpen(true);
    return false;
  }

  function toggleEligibleOnly() {
    const next = { ...view, eligibleOnly: !view.eligibleOnly };
    setView(next);
    setViewError(undefined);
    saveView(next).catch((error: unknown) => {
      setViewError(error instanceof Error ? error.message : "Could not remember how you left this page.");
    });
  }

  function openSend(scenario: SandboxScenario) {
    setSendWindowKey((key) => key + 1);
    setSendTarget({ scenario, label: scenarioLabel(index, scenario) });
  }

  // Order on Add (P3): the copy is saved into this person's own workspace FIRST, and only then marked
  // added. A copy already present (an earlier Add whose mark failed) is just marked.
  async function addReceived(item: ReceivedScenario): Promise<string | undefined> {
    const current = workspaceRef.current;
    if (!hasReceivedScenario(current, item.id)) {
      if (current.branches.length >= MAX_SANDBOX_BRANCHES) return SANDBOX_FULL;
      const incoming: IncomingScenario = {
        receivedId: item.id,
        senderUserId: item.senderUserId,
        senderName: item.senderName,
        senderFirstName: item.senderFirstName,
        sentAt: item.sentAt,
        label: item.label,
        scenario: item.scenario,
        customCallings: item.customCallings,
      };
      dispatch((workspaceNow, actionContext) => addReceivedScenario(workspaceNow, actionContext, incoming));
    }
    if (!(await flushSave())) return ADD_SAVE_FAILED;
    return markReceived(item.id, "added");
  }

  const scenarioCount = workspace.branches.length + (workspace.started ? 1 : 0);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold text-foreground">Calling sandbox</h1>
          <p className="mt-1 max-w-[50ch] text-sm text-muted">
            Work the pools until every ripple is placed or accepted, then finalize. Nothing here changes a real calling.
          </p>
          <p aria-live="polite" className="mt-1 text-xs text-muted">
            {saveState === "saved" ? "Saved" : saveState === "saving" ? "Saving…" : null}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setBrowser({ open: true, filter: null })}>
            <GitBranch aria-hidden="true" size={13} /> Scenarios{scenarioCount > 0 ? ` (${scenarioCount})` : ""}
          </Button>
          <Button variant="secondary" onClick={undo} disabled={undoStack.length === 0}>
            <Undo2 aria-hidden="true" size={13} /> Undo
          </Button>
          <Button variant="secondary" onClick={redo} disabled={redoStack.length === 0}>
            <Redo2 aria-hidden="true" size={13} /> Redo
          </Button>
          {workspace.started ? (
            <Button
              variant="secondary"
              title="Park this scenario (if it has moves) and return to Step 1"
              onClick={() => dispatch((current, actionContext) => goToSandboxHome(current, actionContext))}
            >
              <Home aria-hidden="true" size={13} /> Sandbox home
            </Button>
          ) : null}
          {workspace.started ? (
            <ConfirmDeleteButton
              label="Start over"
              onConfirm={() => dispatch((current, actionContext) => reset(current, actionContext))}
            />
          ) : null}
        </div>
      </div>

      {saveState === "conflict" ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-danger p-3">
          <FormError message={saveMessage} />
          <Button variant="secondary" onClick={() => window.location.reload()}>
            Reload
          </Button>
        </div>
      ) : null}
      {saveState === "error" ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-danger p-3">
          <FormError message={saveMessage} />
          <Button variant="secondary" onClick={() => void saveNow()}>
            Try again
          </Button>
        </div>
      ) : null}
      <FormError message={viewError} />

      <ReceivedScenariosPanel
        received={received}
        wardTimezone={wardTimezone}
        onAdd={addReceived}
        onDismiss={(item) => markReceived(item.id, "dismissed")}
      />

      {workspace.started ? (
        <div key={uiEpoch} className="flex flex-col gap-5">
          <PoolsPanel
            model={model}
            dispatch={dispatch}
            expandedCallingId={expandedCallingId}
            onExpandCalling={setExpandedCallingId}
            eligibleOnly={view.eligibleOnly}
            onToggleEligibleOnly={toggleEligibleOnly}
            requireUnlocked={requireUnlocked}
          />
          <CustomCallingsPanel workspace={workspace} dispatch={dispatch} />
          <BranchesPanel workspace={workspace} dispatch={dispatch} requireUnlocked={requireUnlocked} />
          <PlanPanel
            workspace={workspace}
            model={model}
            dispatch={dispatch}
            requireUnlocked={requireUnlocked}
            onReopenCalling={setExpandedCallingId}
            onSend={() => openSend(workspace.live)}
          />
        </div>
      ) : (
        <StepOnePanel key={uiEpoch} workspace={workspace} model={model} dispatch={dispatch} onOpenCount={setCountTarget} />
      )}

      <CountPopover
        target={countTarget}
        branches={workspace.branches}
        onClose={() => setCountTarget(null)}
        onViewInScenarios={(target) => {
          setCountTarget(null);
          setBrowser({ open: true, filter: target });
        }}
      />
      <ScenariosBrowser
        state={browser}
        workspace={workspace}
        model={model}
        onClose={() => setBrowser({ open: false, filter: null })}
        onClearFilter={() => setBrowser({ open: true, filter: null })}
        onGoTo={(branchId) => {
          setBrowser({ open: false, filter: null });
          if (!requireUnlocked()) return;
          dispatch((current, actionContext) => resumeBranch(current, actionContext, branchId));
        }}
        onSend={(scenario) => {
          setBrowser({ open: false, filter: null });
          openSend(scenario);
        }}
      />
      <SendScenarioWindow
        key={`send-${sendWindowKey}`}
        target={sendTarget}
        customCallings={workspace.customCallings}
        recipients={recipients}
        onClose={() => setSendTarget(null)}
      />
      <LockDialog
        isOpen={lockOpen}
        onClose={() => setLockOpen(false)}
        onUnlock={() => {
          dispatch((current) => unlock(current));
          setLockOpen(false);
        }}
      />
    </div>
  );
}
