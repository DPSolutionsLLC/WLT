import { describe, expect, it } from "vitest";
import { initialZoomTab, parseZoomView, toggleZoomSection, visibleZoomTabs, type ZoomView } from "@/lib/zoom/zoomView";

describe("visibleZoomTabs", () => {
  it("gives the bishopric every tab, in order", () => {
    expect(
      visibleZoomTabs({ canViewInvitees: true, canManageInvitees: true, canManageRemoteLinks: true }),
    ).toEqual(["remote", "invitees", "registrations", "pool", "links"]);
  });

  it("gives a clerk the remote control, the invitee list and the sign-ups, and nothing else", () => {
    expect(
      visibleZoomTabs({ canViewInvitees: true, canManageInvitees: false, canManageRemoteLinks: false }),
    ).toEqual(["remote", "invitees", "registrations"]);
  });

  it("gives a reader who cannot see invitees only the remote control", () => {
    expect(
      visibleZoomTabs({ canViewInvitees: false, canManageInvitees: false, canManageRemoteLinks: false }),
    ).toEqual(["remote"]);
  });
});

describe("initialZoomTab", () => {
  it("keeps a stored tab the reader can see", () => {
    expect(initialZoomTab("pool", ["remote", "pool", "links"])).toBe("pool");
  });

  it("falls back to remote for a stored tab the reader cannot see", () => {
    expect(initialZoomTab("pool", ["remote"])).toBe("remote");
  });
});

describe("parseZoomView", () => {
  it("accepts the new tabs and falls back on anything else", () => {
    expect(parseZoomView({ tab: "invitees", collapsed: [] })).toEqual({ tab: "invitees", collapsed: [] });
    expect(parseZoomView({ tab: "registrations", collapsed: [] })).toEqual({ tab: "registrations", collapsed: [] });
    expect(parseZoomView({ tab: "recipients" })).toEqual({ tab: "remote", collapsed: [] });
  });

  it("opens a view saved before sections could collapse with every section expanded", () => {
    expect(parseZoomView({ tab: "invitees" })).toEqual({ tab: "invitees", collapsed: [] });
  });

  it("keeps collapsed sections and refuses an unknown one", () => {
    expect(parseZoomView({ tab: "invitees", collapsed: ["general", "waiting"] }).collapsed).toEqual([
      "general",
      "waiting",
    ]);
    expect(parseZoomView({ tab: "invitees", collapsed: ["pool"] })).toEqual({ tab: "remote", collapsed: [] });
  });
});

describe("toggleZoomSection", () => {
  it("collapses an open section and opens a collapsed one, in a fixed order with no repeats", () => {
    const start: ZoomView = { tab: "invitees", collapsed: [] };
    const one = toggleZoomSection(start, "general");
    expect(one.collapsed).toEqual(["general"]);
    const two = toggleZoomSection(one, "waiting");
    expect(two.collapsed).toEqual(["waiting", "general"]);
    expect(toggleZoomSection(two, "general").collapsed).toEqual(["waiting"]);
    expect(two.tab).toBe("invitees");
  });
});
