import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { CallingSandboxScreen } from "@/app/(app)/calling-sandbox/CallingSandboxScreen";
import { PlanPanel } from "@/app/(app)/calling-sandbox/PlanPanel";
import { DEFAULT_CALLING_SANDBOX_VIEW } from "@/lib/callings/sandbox/sandboxView";
import type { SandboxEvent, SandboxWorkspace } from "@/lib/callings/sandbox/types";
import { BASELINE, freshWorkspace, SandboxHarness } from "@/tests/components/callingSandbox/sandboxHarness";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

// ITER-060 cs3: the calling sandbox's plan box — cutting the timeline, D2's skipped moves, when
// Finalize is allowed, and the lock. Made-up names only.

// jsdom does not implement <dialog>; the same shim tests/components/layout/QuickLinksButton.test.tsx
// uses, so the screen's own lock logic is reachable.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

afterEach(cleanup);

function assign(id: string, callingId: string, personId: string, fromCallingId: string | null = null): SandboxEvent {
  return { id, type: "assign", callingId, personId, fromCallingId };
}

const TWO_MOVES = [assign("event-1", "Ward Clerk", "m-dane"), assign("event-2", "Relief Society President", "m-fay")];

function started(history: SandboxEvent[], rest: Partial<SandboxWorkspace> = {}, roots: string[] = []): SandboxWorkspace {
  return freshWorkspace({ history, roots }, { started: true, ...rest });
}

function renderPlan(initial: SandboxWorkspace, requireUnlocked: () => boolean = () => true) {
  const onChange = vi.fn<(workspace: SandboxWorkspace) => void>();
  const onReopenCalling = vi.fn<(callingId: string | null) => void>();
  const onSend = vi.fn<() => void>();
  render(
    <SandboxHarness
      initial={initial}
      onChange={onChange}
      panel={(props) => <PlanPanel {...props} requireUnlocked={requireUnlocked} onReopenCalling={onReopenCalling} onSend={onSend} />}
    />,
  );
  const latest = () => onChange.mock.calls[onChange.mock.calls.length - 1]?.[0];
  return { latest, onReopenCalling, onSend };
}

function openMove(name: RegExp) {
  fireEvent.click(screen.getByRole("button", { name }));
}

describe("PlanPanel", () => {
  it("Change this decision → Discard what follows cuts the move and what follows, and reopens its calling", () => {
    const { latest, onReopenCalling } = renderPlan(started(TWO_MOVES));
    openMove(/^Dane Example\s*to\s*Ward Clerk/);
    fireEvent.click(screen.getByRole("button", { name: "Change this decision" }));
    fireEvent.click(screen.getByRole("button", { name: "Discard what follows" }));

    expect(latest()?.live.history).toEqual([]);
    expect(latest()?.branches).toHaveLength(0);
    expect(onReopenCalling).toHaveBeenCalledWith("Ward Clerk");
  });

  it("Keep this → Save as a branch keeps the move, saves the whole timeline as a branch", () => {
    const { latest, onReopenCalling } = renderPlan(started(TWO_MOVES));
    openMove(/^Dane Example\s*to\s*Ward Clerk/);
    fireEvent.click(screen.getByRole("button", { name: "Keep this, explore what comes after" }));
    fireEvent.click(screen.getByRole("button", { name: /Save as a branch, then continue/ }));

    expect(latest()?.live.history.map((event) => event.id)).toEqual(["event-1"]);
    expect(latest()?.branches).toHaveLength(1);
    expect(latest()?.branches[0]?.history).toHaveLength(2);
    expect(onReopenCalling).toHaveBeenCalledWith(null);
  });

  it("Back returns to the first step of the point menu", () => {
    renderPlan(started(TWO_MOVES));
    openMove(/^Dane Example\s*to\s*Ward Clerk/);
    fireEvent.click(screen.getByRole("button", { name: "Change this decision" }));
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("button", { name: "Change this decision" })).toBeTruthy();
  });

  it("shows a skipped move in its place with its sentence (D2)", () => {
    renderPlan(started([assign("event-gone", "Ward Clerk", "m-moved-away"), assign("event-seat", "Gone Calling", "m-dane")]));
    expect(screen.getByText("No longer on the ward list")).toBeTruthy();
    expect(screen.getByText("This calling is no longer on the ward list")).toBeTruthy();
  });

  it("names a skipped move's person when they have moved out (decided walking scenario 110)", () => {
    renderPlan(started([assign("event-gone", "Ward Clerk", "m-ruby")]));
    expect(screen.getByText("Ruby Example")).toBeTruthy();
    expect(screen.getByText("No longer on the ward list")).toBeTruthy();
    expect(screen.queryByText("Someone no longer on the ward list")).toBeNull();
  });

  it("disables Finalize while a skipped move remains, and says why", () => {
    renderPlan(started([assign("event-1", "Ward Clerk", "m-dane"), assign("event-gone", "Bishop", "m-moved-away")]));
    expect((screen.getByRole("button", { name: "Finalize scenario" }) as HTMLButtonElement).disabled).toBe(true);
    expect(
      screen.getByText("1 move names someone or a calling no longer on the ward list — change or cut it first."),
    ).toBeTruthy();
  });

  it("disables Finalize while a pool item is open, and enables it once everything is placed", () => {
    renderPlan(started([assign("event-1", "Ward Clerk", "m-dane")], {}, ["Relief Society President"]));
    expect((screen.getByRole("button", { name: "Finalize scenario" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("1 item still needs a decision.")).toBeTruthy();

    cleanup();
    const { latest } = renderPlan(started([assign("event-1", "Ward Clerk", "m-dane")]));
    const finalizeButton = screen.getByRole("button", { name: "Finalize scenario" }) as HTMLButtonElement;
    expect(finalizeButton.disabled).toBe(false);
    fireEvent.click(finalizeButton);
    expect(latest()?.finalized).toBe(true);
    expect(screen.getByText("Saved as a draft plan. Only you can see it.")).toBeTruthy();
  });

  it("asks to unlock instead of opening the point menu while finalized", () => {
    const requireUnlocked = vi.fn(() => false);
    renderPlan(started(TWO_MOVES, { finalized: true }), requireUnlocked);
    openMove(/^Dane Example\s*to\s*Ward Clerk/);
    expect(requireUnlocked).toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Change this decision" })).toBeNull();
  });

  it("opens the lock dialog on the screen when a finalized move is clicked", () => {
    render(
      <CallingSandboxScreen
        baseline={BASELINE}
        initialWorkspace={{ document: started(TWO_MOVES, { finalized: true }), version: 3 }}
        received={[]}
        initialView={DEFAULT_CALLING_SANDBOX_VIEW}
        wardTimezone="America/Denver"
        currentUserId="00000000-0000-4000-8000-000000000001"
        recipients={[]}
      />,
    );
    const dialog = screen.getByText("This scenario is locked").closest("dialog") as HTMLDialogElement;
    expect(dialog.open).toBe(false);

    openMove(/^Dane Example\s*to\s*Ward Clerk/);
    expect(dialog.open).toBe(true);
    expect(screen.queryByRole("button", { name: "Change this decision" })).toBeNull();
  });
});
