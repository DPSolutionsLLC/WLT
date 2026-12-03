// @vitest-environment node
//
// POST /api/zoom/general-link/email — email the ward's general Zoom link (ITER-071). Only the server
// client factory is mocked for auth, so every query runs as the acting user. lib/email/resend.ts is
// replaced so nothing reaches a real inbox and a refusal can be switched on.

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { actAs, jsonRequest, readResponse } from "@/tests/helpers/routeClient";
import { seedFixtures, type Fixtures } from "@/tests/helpers/seed";

const state = vi.hoisted(() => ({
  configured: true,
  refuse: false,
  sends: [] as { to: string[]; subject: string; html: string; text: string }[],
}));

vi.mock("@/lib/supabase/server", async () => {
  const { serverClientMock } = await import("@/tests/helpers/routeClient");
  return serverClientMock();
});

vi.mock("@/lib/email/resend", () => ({
  emailConfiguration: () =>
    state.configured
      ? { configured: true, fromAddress: "zoom@example.org" }
      : { configured: false, reason: "Not configured in this test." },
  getResendClient: () => ({
    emails: {
      send: async (message: { to: string[]; subject: string; html: string; text: string }) => {
        if (state.refuse) return { data: null, error: { name: "validation_error", message: "Refused" } };
        state.sends.push(message);
        return { data: { id: "test" }, error: null };
      },
    },
  }),
}));

const GENERAL_URL = "https://us06web.zoom.us/webinar/register/WN_email_test";
const ADDRESS = "visitor.person@example.org";

async function emailGeneralLink(body: unknown) {
  const { POST } = await import("@/app/api/zoom/general-link/email/route");
  return readResponse(
    await POST(jsonRequest("http://localhost/api/zoom/general-link/email", { method: "POST", body })),
  );
}

describe("POST /api/zoom/general-link/email", () => {
  let fixtures: Fixtures;
  let linkId: string;

  async function shares() {
    const { data, error } = await fixtures.service
      .from("zoom_general_link_shares")
      .select("id, methods, recipient_kind, event_name")
      .eq("ward_id", fixtures.wardAId);
    if (error) throw new Error(error.message);
    return data ?? [];
  }

  async function auditDetails() {
    const { data, error } = await fixtures.service
      .from("audit_log")
      .select("detail")
      .eq("ward_id", fixtures.wardAId)
      .eq("action", "zoom_general_link_emailed");
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => row.detail);
  }

  beforeAll(async () => {
    fixtures = await seedFixtures(["bishop", "wardSecretary"]);
    const { data, error } = await fixtures.service.rpc("set_zoom_general_link", {
      p_ward_id: fixtures.wardAId,
      p_actor: fixtures.user("bishop").id,
      p_url: GENERAL_URL,
    });
    if (error || typeof data !== "string") throw new Error(error?.message ?? "no link id");
    linkId = data;
  });

  beforeEach(async () => {
    state.configured = true;
    state.refuse = false;
    state.sends = [];
    await fixtures.service.from("zoom_general_link_shares").delete().eq("ward_id", fixtures.wardAId);
    await fixtures.service.from("audit_log").delete().eq("ward_id", fixtures.wardAId).like("action", "zoom_%");
  });

  afterAll(async () => {
    await fixtures?.service.from("zoom_general_link_shares").delete().eq("ward_id", fixtures.wardAId);
    await fixtures?.service.from("zoom_general_links").delete().eq("ward_id", fixtures.wardAId);
    await fixtures?.cleanup();
  });

  it("sends the version's link and records `email` on a new share", async () => {
    await actAs(fixtures, "bishop");
    const { status, body } = await emailGeneralLink({
      generalLinkId: linkId,
      to: ADDRESS,
      recipient: { kind: "event", eventName: "Primary Program" },
    });
    expect(status).toBe(200);
    expect(state.sends).toHaveLength(1);
    expect(state.sends[0]?.to).toEqual([ADDRESS]);
    expect(state.sends[0]?.text).toContain(GENERAL_URL);
    expect(state.sends[0]?.subject).toBe("The link to watch the Primary Program on Zoom");

    const stored = await shares();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ methods: ["email"], recipient_kind: "event", event_name: "Primary Program" });
    expect((body as { shareId: string }).shareId).toBe(stored[0]?.id);
  });

  it("adds `email` to the share the window already made", async () => {
    await actAs(fixtures, "bishop");
    const { data: share, error } = await fixtures.service
      .from("zoom_general_link_shares")
      .insert({ ward_id: fixtures.wardAId, general_link_id: linkId, recipient_kind: "nobody", methods: ["qr"] })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    const { status } = await emailGeneralLink({
      generalLinkId: linkId,
      to: ADDRESS,
      recipient: { kind: "nobody" },
      shareId: share.id,
    });
    expect(status).toBe(200);
    const stored = await shares();
    expect(stored).toHaveLength(1);
    expect(stored[0]?.methods).toEqual(["qr", "email"]);
  });

  it("records nothing and answers 502 when the send fails", async () => {
    state.refuse = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    await actAs(fixtures, "bishop");
    const { status } = await emailGeneralLink({ generalLinkId: linkId, to: ADDRESS, recipient: { kind: "nobody" } });
    expect(status).toBe(502);
    expect(await shares()).toEqual([]);
    expect(await auditDetails()).toEqual([]);
  });

  it("answers 409 with a sentence when email is not set up", async () => {
    state.configured = false;
    await actAs(fixtures, "bishop");
    const { status } = await emailGeneralLink({ generalLinkId: linkId, to: ADDRESS, recipient: { kind: "nobody" } });
    expect(status).toBe(409);
    expect(await shares()).toEqual([]);
  });

  it("keeps the address and the link out of the audit row", async () => {
    await actAs(fixtures, "bishop");
    await emailGeneralLink({
      generalLinkId: linkId,
      to: ADDRESS,
      recipient: { kind: "person", memberId: null, displayName: "Visitor Person" },
    });
    const audits = await auditDetails();
    expect(audits).toHaveLength(1);
    const serialized = JSON.stringify(audits);
    expect(serialized).not.toContain("example.org");
    expect(serialized).not.toContain("zoom.us");
  });

  it("refuses the ward clerk (403) and sends nothing", async () => {
    await actAs(fixtures, "wardSecretary");
    const { status } = await emailGeneralLink({ generalLinkId: linkId, to: ADDRESS, recipient: { kind: "nobody" } });
    expect(status).toBe(403);
    expect(state.sends).toEqual([]);
  });
});
