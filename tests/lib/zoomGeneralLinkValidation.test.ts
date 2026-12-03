import { describe, expect, it } from "vitest";
import {
  createGeneralLinkShareSchema,
  emailGeneralLinkSchema,
  generalLinkRecipientSchema,
  setGeneralLinkSchema,
  updateGeneralLinkShareSchema,
} from "@/lib/validation/zoom";

// The ward's general Zoom link at the boundary (ITER-071). Each refused input is otherwise valid, so
// it is refused for the reason under test.

const LINK_ID = "11111111-1111-4111-8111-111111111111";
const SHARE_ID = "22222222-2222-4222-8222-222222222222";
const ZOOM_SENTENCE = "Paste the Zoom registration link — it starts with https:// and is on zoom.us.";

function urlError(url: string): string | undefined {
  const parsed = setGeneralLinkSchema.safeParse({ url });
  return parsed.success ? undefined : parsed.error.issues[0]?.message;
}

describe("setGeneralLinkSchema", () => {
  it("accepts a Zoom registration link exactly as pasted, trimmed", () => {
    const url = "https://us06web.zoom.us/webinar/register/WN_abc";
    expect(setGeneralLinkSchema.parse({ url: `  ${url}  ` })).toEqual({ url });
    expect(setGeneralLinkSchema.parse({ url: "https://zoom.us/meeting/register/xyz" }).url).toBe(
      "https://zoom.us/meeting/register/xyz",
    );
  });

  it("refuses http, a look-alike host, and another site with one sentence", () => {
    expect(urlError("http://us06web.zoom.us/webinar/register/WN_abc")).toBe(ZOOM_SENTENCE);
    expect(urlError("https://zoom.us.evil.com/webinar/register/WN_abc")).toBe(ZOOM_SENTENCE);
    expect(urlError("https://evilzoom.us/webinar/register/WN_abc")).toBe(ZOOM_SENTENCE);
    expect(urlError("https://example.com/webinar/register/WN_abc")).toBe(ZOOM_SENTENCE);
    expect(urlError("")).toBe(ZOOM_SENTENCE);
  });

  it("refuses any other field", () => {
    expect(setGeneralLinkSchema.safeParse({ url: "https://zoom.us/j/1", extra: true }).success).toBe(false);
  });
});

describe("generalLinkRecipientSchema", () => {
  it("accepts each kind", () => {
    expect(generalLinkRecipientSchema.parse({ kind: "nobody" })).toEqual({ kind: "nobody" });
    expect(
      generalLinkRecipientSchema.parse({ kind: "person", memberId: null, displayName: " Ann Lee " }),
    ).toEqual({ kind: "person", memberId: null, displayName: "Ann Lee" });
    expect(generalLinkRecipientSchema.parse({ kind: "event", eventName: "Primary Program" })).toEqual({
      kind: "event",
      eventName: "Primary Program",
    });
  });

  it("refuses an event with a blank name", () => {
    const parsed = generalLinkRecipientSchema.safeParse({ kind: "event", eventName: "   " });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0]?.message).toBe("Enter the event's name.");
  });

  it("refuses a person with no name and a nobody carrying a name", () => {
    expect(generalLinkRecipientSchema.safeParse({ kind: "person", memberId: null, displayName: "" }).success).toBe(
      false,
    );
    expect(generalLinkRecipientSchema.safeParse({ kind: "nobody", eventName: "Primary Program" }).success).toBe(
      false,
    );
  });
});

describe("createGeneralLinkShareSchema", () => {
  const valid = { recipient: { kind: "nobody" }, method: "qr", generalLinkId: LINK_ID };

  it("accepts a share with a known method", () => {
    expect(createGeneralLinkShareSchema.parse(valid)).toEqual(valid);
  });

  it("refuses an unknown method", () => {
    expect(createGeneralLinkShareSchema.safeParse({ ...valid, method: "fax" }).success).toBe(false);
  });
});

describe("updateGeneralLinkShareSchema", () => {
  it("accepts a method or a recipient", () => {
    expect(updateGeneralLinkShareSchema.parse({ addMethod: "download" })).toEqual({ addMethod: "download" });
    expect(updateGeneralLinkShareSchema.parse({ recipient: { kind: "nobody" } })).toEqual({
      recipient: { kind: "nobody" },
    });
  });

  it("refuses a body carrying both", () => {
    expect(
      updateGeneralLinkShareSchema.safeParse({ addMethod: "download", recipient: { kind: "nobody" } }).success,
    ).toBe(false);
  });
});

describe("emailGeneralLinkSchema", () => {
  const valid = { generalLinkId: LINK_ID, to: "Ann@Example.org", recipient: { kind: "nobody" }, shareId: SHARE_ID };

  it("lower-cases the address and keeps the share id optional", () => {
    expect(emailGeneralLinkSchema.parse(valid).to).toBe("ann@example.org");
    const withoutShare = { generalLinkId: LINK_ID, to: "ann@example.org", recipient: { kind: "nobody" } };
    expect(emailGeneralLinkSchema.parse(withoutShare).shareId).toBeUndefined();
  });

  it("refuses a blank address", () => {
    expect(emailGeneralLinkSchema.safeParse({ ...valid, to: "  " }).success).toBe(false);
  });
});
