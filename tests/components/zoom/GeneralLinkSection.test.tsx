import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GeneralLinkSection, type GeneralLinkSectionProps } from "@/app/(app)/zoom/GeneralLinkSection";
import type { GeneralLinkShare } from "@/lib/zoom/generalLink";
import type { SessionUser } from "@/types/domain";

// The General link section on the Invitees tab (ITER-071), as changed walking scenario 108: a
// correction shows at once even on a Show more row (defect 108-D1), a turned-off link reads as turned
// off with no "Earlier link" chips, and the section collapses.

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

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

function share(index: number, overrides: Partial<GeneralLinkShare> = {}): GeneralLinkShare {
  return {
    id: `00000000-0000-4000-8000-0000000005${String(index).padStart(2, "0")}`,
    generalLinkId: "link-current",
    isCurrentLink: true,
    sharedByName: "Mark Andersen",
    sharedAt: "2026-12-03T10:00:00Z",
    recipientKind: "person",
    memberId: null,
    displayName: `Person ${index}`,
    eventName: null,
    methods: ["text"],
    correctedAt: null,
    ...overrides,
  };
}

const FIRST_PAGE = Array.from({ length: 10 }, (_, index) => share(index));
const NOBODY = share(10, { recipientKind: "nobody", displayName: null, methods: ["qr"] });

let patches: unknown[] = [];

beforeEach(() => {
  patches = [];
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      if (url.startsWith("/api/zoom/general-link/shares?offset=")) {
        return new Response(JSON.stringify({ shares: [NOBODY], hasMore: false }), { status: 200 });
      }
      if (url === `/api/zoom/general-link/shares/${NOBODY.id}` && init?.method === "PATCH") {
        patches.push(JSON.parse(String(init.body)));
        return new Response(
          JSON.stringify({ shareId: NOBODY.id, changedFields: ["recipientKind", "displayName"] }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ members: [] }), { status: 200 });
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderSection(overrides: Partial<GeneralLinkSectionProps> = {}) {
  const props: GeneralLinkSectionProps = {
    status: { id: "link-current", savedByName: "Dana Whitmore", savedAt: "2026-12-02T10:00:00Z" },
    hasEverSaved: true,
    shares: FIRST_PAGE,
    hasMore: true,
    user: BISHOP,
    onChanged: () => {},
    collapsed: false,
    onToggleCollapsed: () => {},
    ...overrides,
  };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <GeneralLinkSection {...props} />
    </QueryClientProvider>,
  );
}

describe("GeneralLinkSection", () => {
  it("shows a correction at once on a row that came from Show more (defect 108-D1)", async () => {
    const onChanged = vi.fn();
    renderSection({ onChanged });

    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    fireEvent.click(await screen.findByRole("button", { name: "Fix who for — Nobody named" }));
    fireEvent.click(screen.getByRole("radio", { name: "A person" }));
    fireEvent.click(screen.getByRole("button", { name: /Type their name/ }));
    fireEvent.change(screen.getByLabelText("Their name"), { target: { value: "Walk Visitor" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("For Walk Visitor")).toBeTruthy();
    expect(screen.queryByText("Nobody named")).toBeNull();
    expect(patches).toEqual([{ recipient: { kind: "person", memberId: null, displayName: "Walk Visitor" } }]);
    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
  });

  it("says a turned-off link is turned off and marks no row as an earlier link", () => {
    renderSection({ status: null, hasEverSaved: true, shares: [share(1, { isCurrentLink: false })], hasMore: false });

    expect(screen.getByText("The general link is turned off.")).toBeTruthy();
    expect(screen.queryByText("Earlier link")).toBeNull();
    expect(screen.getByRole("button", { name: "Save the general link" })).toBeTruthy();
  });

  it("still marks an earlier-link row while a link is current", () => {
    renderSection({ shares: [share(1, { isCurrentLink: false })], hasMore: false });
    expect(screen.getByText("Earlier link")).toBeTruthy();
  });

  it("hides its body when collapsed and reports the toggle", () => {
    const onToggleCollapsed = vi.fn();
    renderSection({ collapsed: true, onToggleCollapsed });

    const heading = screen.getByRole("button", { name: "General link" });
    expect(heading.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("button", { name: "Change" })).toBeNull();

    fireEvent.click(heading);
    expect(onToggleCollapsed).toHaveBeenCalledTimes(1);
  });
});
