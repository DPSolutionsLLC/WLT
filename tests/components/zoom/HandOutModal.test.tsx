import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { HandOutModal } from "@/app/(app)/zoom/HandOutModal";
import type { SessionUser } from "@/types/domain";

// Give a Zoom link opens on Their own link / The ward's general link only once a general link is
// saved (ITER-071). With none saved it is exactly today's form.

const BISHOP: SessionUser = {
  id: "00000000-0000-4000-8000-000000000001",
  wardId: "00000000-0000-4000-8000-000000000002",
  homeWardId: "00000000-0000-4000-8000-000000000002",
  activeWardId: null,
  callingId: "00000000-0000-4000-8000-00000000ca11",
  role: "bishop",
  orgId: null,
  orgType: null,
  counselorPosition: null,
  firstName: "Test",
  lastName: "Bishop",
  username: null,
  themePreference: "system",
  isActive: true,
  releasedModules: null,
  isSuperAdmin: false,
};

// jsdom has no <dialog>. The same minimal shim as AccountMenu.test.tsx: what the native dialog does
// is the harness's job.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

function renderModal(hasGeneralLink: boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <HandOutModal
        isOpen
        onClose={() => {}}
        onSaved={() => {}}
        user={BISHOP}
        wardName="Buffalo Ward"
        hasGeneralLink={hasGeneralLink}
      />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ members: [] }), { status: 200 })),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("HandOutModal", () => {
  it("shows no choice at all when no general link is saved", () => {
    renderModal(false);
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.getByRole("button", { name: "Give link" })).toBeTruthy();
    expect(screen.getByText("Given by Test Bishop")).toBeTruthy();
  });

  it("opens on Their own link when one is saved, and swaps to the general hand-out", () => {
    renderModal(true);
    const own = screen.getByRole("radio", { name: "Their own link" });
    expect(own.getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("button", { name: "Give link" })).toBeTruthy();

    fireEvent.click(screen.getByRole("radio", { name: "The ward's general link" }));
    expect(screen.queryByRole("button", { name: "Give link" })).toBeNull();
    expect(screen.getByRole("button", { name: "Continue" })).toBeTruthy();
  });
});
