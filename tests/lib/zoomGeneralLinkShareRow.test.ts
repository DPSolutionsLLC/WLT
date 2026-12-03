import { describe, expect, it } from "vitest";
import type { GeneralLinkShare } from "@/lib/zoom/generalLink";
import { applyShareCorrection, describeGeneralLinkShare, describeGeneralLinkStatus } from "@/lib/zoom/generalLinkShareRow";

// The words on the general link's status line and on each "General link shared" row (ITER-071).

function share(overrides: Partial<GeneralLinkShare> = {}): GeneralLinkShare {
  return {
    id: "share-1",
    generalLinkId: "link-1",
    isCurrentLink: true,
    sharedByName: "Daniel Peterson",
    sharedAt: "2026-12-02T23:30:00Z",
    recipientKind: "person",
    memberId: null,
    displayName: "Ann Lee",
    eventName: null,
    methods: ["text"],
    correctedAt: null,
    ...overrides,
  };
}

describe("describeGeneralLinkStatus", () => {
  it("names who saved it and when, as a UTC date", () => {
    expect(
      describeGeneralLinkStatus({ id: "link-1", savedByName: "Dana Reyes", savedAt: "2026-12-02T23:30:00Z" }, true),
    ).toBe("Saved by Dana Reyes · 2 Dec 2026");
  });

  it("drops the name when nobody is recorded", () => {
    expect(describeGeneralLinkStatus({ id: "link-1", savedByName: null, savedAt: "2026-12-02T10:00:00Z" }, true)).toBe(
      "Saved 2 Dec 2026",
    );
  });

  it("says none was ever saved for a ward that never saved one", () => {
    expect(describeGeneralLinkStatus(null, false)).toBe("No general link saved yet.");
  });

  it("says it is turned off once a saved link has been turned off (walking scenario 108)", () => {
    expect(describeGeneralLinkStatus(null, true)).toBe("The general link is turned off.");
  });
});

describe("describeGeneralLinkShare", () => {
  it("words the success criterion's row", () => {
    const row = describeGeneralLinkShare(share(), true);
    expect(row.forLine).toBe("For Ann Lee");
    expect(row.methodsLine).toBe("Texted");
    expect(row.byLine).toBe("Daniel Peterson · 2 Dec 2026");
    expect(row.isOlderLink).toBe(false);
  });

  it("words an event and a nobody", () => {
    expect(
      describeGeneralLinkShare(share({ recipientKind: "event", displayName: null, eventName: "Primary Program" }), true)
        .forLine,
    ).toBe("For Primary Program (event)");
    expect(describeGeneralLinkShare(share({ recipientKind: "nobody", displayName: null }), true).forLine).toBe(
      "Nobody named",
    );
  });

  it("lists methods in a fixed order whatever order they were pressed", () => {
    const row = describeGeneralLinkShare(share({ methods: ["copy", "download", "qr", "email", "share", "text"] }), true);
    expect(row.methodsLine).toBe(
      "Texted · Shared · Emailed · Showed QR code · Downloaded QR · Copied message",
    );
  });

  it("says no button was pressed for an empty list", () => {
    expect(describeGeneralLinkShare(share({ methods: [] }), true).methodsLine).toBe("No send button pressed");
  });

  it("marks a corrected share and one sent on an earlier link", () => {
    const row = describeGeneralLinkShare(share({ correctedAt: "2026-12-03T10:00:00Z", isCurrentLink: false }), true);
    expect(row.byLine).toBe("Daniel Peterson · 2 Dec 2026 · corrected");
    expect(row.isOlderLink).toBe(true);
  });

  it("keeps the date alone when the sharer is gone", () => {
    expect(describeGeneralLinkShare(share({ sharedByName: null }), true).byLine).toBe("2 Dec 2026");
  });
});

describe("the Earlier link chip with no current link", () => {
  it("marks no row while the general link is turned off (walking scenario 108)", () => {
    expect(describeGeneralLinkShare(share({ isCurrentLink: false }), false).isOlderLink).toBe(false);
  });
});

describe("applyShareCorrection", () => {
  const at = "2026-12-03T13:29:18Z";

  it("turns a nobody into a typed person and stamps the correction", () => {
    const corrected = applyShareCorrection(
      share({ recipientKind: "nobody", displayName: null, methods: ["qr"] }),
      { kind: "person", memberId: null, displayName: "Walk Visitor" },
      at,
    );
    expect(corrected).toMatchObject({ recipientKind: "person", displayName: "Walk Visitor", correctedAt: at });
    expect(corrected.methods).toEqual(["qr"]);
    expect(describeGeneralLinkShare(corrected, true).byLine).toBe("Daniel Peterson · 2 Dec 2026 · corrected");
  });

  it("clears the person when it becomes an event, and everything when it becomes nobody", () => {
    const event = applyShareCorrection(
      share({ memberId: "member-1" }),
      { kind: "event", eventName: "Christmas Program" },
      at,
    );
    expect(event).toMatchObject({ recipientKind: "event", memberId: null, displayName: null, eventName: "Christmas Program" });
    const nobody = applyShareCorrection(event, { kind: "nobody" }, at);
    expect(nobody).toMatchObject({ recipientKind: "nobody", memberId: null, displayName: null, eventName: null });
  });
});
