import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { CallingSandboxScreen } from "@/app/(app)/calling-sandbox/CallingSandboxScreen";
import { SendScenarioWindow } from "@/app/(app)/calling-sandbox/SendScenarioWindow";
import { DEFAULT_CALLING_SANDBOX_VIEW } from "@/lib/callings/sandbox/sandboxView";
import type { ReceivedScenario } from "@/lib/callings/sandbox/store";
import type { SandboxScenario, SandboxWorkspace } from "@/lib/callings/sandbox/types";
import { BASELINE, freshWorkspace } from "@/tests/components/callingSandbox/sandboxHarness";

// ITER-060 cs4: sending a copy, and the order on Add — the copy is SAVED into the receiver's own
// workspace before it is marked added, never the other way round (P3). Made-up names only.

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  refresh.mockClear();
});

const RECEIVED_ID = "6f1c9b7e-2d4a-4c1e-9a0b-3e5f7d9c1a2b";

function scenario(): SandboxScenario {
  return {
    id: "scenario-sent",
    label: "Spring changes",
    parentId: null,
    roots: ["Bishop"],
    personRoots: [],
    plannedStarts: [],
    history: [{ id: "event-1", type: "assign", callingId: "Bishop", personId: "m-dane", fromCallingId: null }],
    receivedFrom: null,
  };
}

const RECEIVED: ReceivedScenario = {
  id: RECEIVED_ID,
  label: "Spring changes",
  senderUserId: "0c8a1f3e-5b7d-4e9a-8c2b-1d3f5a7c9e0b",
  senderName: "Arlo Example",
  senderFirstName: "Arlo",
  sentAt: "2026-12-05T17:04:11.123456+00:00",
  scenario: scenario(),
  customCallings: [],
};

type Call = { url: string; method: string; body: unknown };

function stubFetch(respond: (call: Call) => Response): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const call = { url, method: init.method ?? "GET", body: init.body ? JSON.parse(String(init.body)) : null };
      calls.push(call);
      return respond(call);
    }),
  );
  return calls;
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function renderScreen() {
  render(
    <CallingSandboxScreen
      baseline={BASELINE}
      initialWorkspace={{ document: freshWorkspace(), version: 4 }}
      received={[RECEIVED]}
      initialView={DEFAULT_CALLING_SANDBOX_VIEW}
      wardTimezone="America/Denver"
      currentUserId="00000000-0000-4000-8000-000000000001"
      recipients={[]}
    />,
  );
}

describe("Sent to you", () => {
  it("shows who sent it, the ward-zone date and the move count", () => {
    stubFetch(() => json(200, {}));
    renderScreen();
    expect(screen.getByRole("heading", { name: "Sent to you" })).toBeTruthy();
    expect(screen.getByText(/From Arlo Example · Dec 5, 2026 · 1 move/)).toBeTruthy();
  });

  it("saves the copy into the workspace FIRST, then marks it added, then re-reads the page", async () => {
    const calls = stubFetch((call) => (call.method === "PUT" ? json(200, { version: 5 }) : json(200, { ok: true })));
    renderScreen();

    fireEvent.click(screen.getByRole("button", { name: /Add to my scenarios/ }));
    expect(await screen.findByText("Added to your scenarios — open it from Scenarios.")).toBeTruthy();

    const writes = calls.filter((call) => call.url.startsWith("/api/calling-sandbox/"));
    expect(writes.map((call) => `${call.method} ${call.url}`)).toEqual([
      "PUT /api/calling-sandbox/workspace",
      `PATCH /api/calling-sandbox/received/${RECEIVED_ID}`,
    ]);
    const saved = writes[0].body as { baseVersion: number; document: SandboxWorkspace };
    expect(saved.baseVersion).toBe(4);
    expect(saved.document.branches.map((branch) => branch.label)).toEqual(["From Arlo: Spring changes"]);
    expect(writes[1].body).toEqual({ action: "added" });
    expect(screen.queryByText(/From Arlo Example ·/)).toBeNull();
    expect(refresh).toHaveBeenCalled();
  });

  it("never marks it added when the save fails, and keeps the row with a sentence", async () => {
    const calls = stubFetch((call) => (call.method === "PUT" ? json(500, { error: "boom" }) : json(200, { ok: true })));
    renderScreen();

    fireEvent.click(screen.getByRole("button", { name: /Add to my scenarios/ }));
    expect(
      await screen.findByText("Could not save the copy into your sandbox, so it is still here. Try again."),
    ).toBeTruthy();
    expect(calls.some((call) => call.method === "PATCH")).toBe(false);
    expect(screen.getByText(/From Arlo Example ·/)).toBeTruthy();
  });

  it("a second Add after a failed mark saves no duplicate and only marks it", async () => {
    let patchCount = 0;
    const calls = stubFetch((call) => {
      if (call.method === "PUT") return json(200, { version: 5 });
      patchCount += 1;
      return patchCount === 1 ? json(500, { error: "Could not update the scenario. Please try again." }) : json(200, { ok: true });
    });
    renderScreen();

    fireEvent.click(screen.getByRole("button", { name: /Add to my scenarios/ }));
    expect(await screen.findByText("Could not update the scenario. Please try again.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Add to my scenarios/ }));
    expect(await screen.findByText("Added to your scenarios — open it from Scenarios.")).toBeTruthy();

    const puts = calls.filter((call) => call.method === "PUT");
    expect(puts).toHaveLength(1);
    expect((puts[0].body as { document: SandboxWorkspace }).document.branches).toHaveLength(1);
    expect(calls.filter((call) => call.method === "PATCH")).toHaveLength(2);
  });

  it("Dismiss needs a second tap, then marks it dismissed", async () => {
    const calls = stubFetch(() => json(200, { ok: true }));
    renderScreen();

    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(calls).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Confirm?" }));

    await waitFor(() => expect(screen.queryByText(/From Arlo Example ·/)).toBeNull());
    expect(calls.map((call) => [call.method, call.body])).toEqual([["PATCH", { action: "dismissed" }]]);
  });
});

describe("Send a copy", () => {
  function renderWindow(recipients: { id: string; name: string }[]) {
    render(
      <SendScenarioWindow
        target={{ scenario: scenario(), label: "Spring changes" }}
        customCallings={[]}
        recipients={recipients}
        onClose={() => undefined}
      />,
    );
  }

  it("offers each other bishopric member and stays open on its sentence with Done", async () => {
    const calls = stubFetch(() => json(201, { id: RECEIVED_ID }));
    renderWindow([
      { id: "c1", name: "Bram Example" },
      { id: "c2", name: "Cyrus Example" },
    ]);

    expect(screen.getByRole("button", { name: /Send to Cyrus Example/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Send to Bram Example/ }));

    expect(await screen.findByText("Sent to Bram Example.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Done" })).toBeTruthy();
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      url: "/api/calling-sandbox/sent",
      method: "POST",
      body: { recipientUserId: "c1", scenario: { label: "Spring changes", receivedFrom: null }, customCallings: [] },
    });
  });

  it("says so when there is nobody else to send to", () => {
    stubFetch(() => json(201, {}));
    renderWindow([]);
    expect(screen.getByText("There's nobody else in the bishopric to send to.")).toBeTruthy();
  });

  it("shows the route's sentence when a send is refused", async () => {
    stubFetch(() => json(400, { error: "Choose one of the other bishopric members." }));
    renderWindow([{ id: "c1", name: "Bram Example" }]);
    fireEvent.click(screen.getByRole("button", { name: /Send to Bram Example/ }));
    expect(await screen.findByText("Choose one of the other bishopric members.")).toBeTruthy();
  });
});
