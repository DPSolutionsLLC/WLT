// @vitest-environment node
//
// The ward's general Zoom link routes (ITER-071): GET / PUT / DELETE /api/zoom/general-link,
// GET / POST /api/zoom/general-link/shares and PATCH /api/zoom/general-link/shares/[id]. Only the
// server client factory is mocked, so every query runs as the acting user. See
// tests/helpers/routeClient.ts.

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { actAs, jsonRequest, readResponse } from "@/tests/helpers/routeClient";
import { seedFixtures, type Fixtures } from "@/tests/helpers/seed";

vi.mock("@/lib/supabase/server", async () => {
  const { serverClientMock } = await import("@/tests/helpers/routeClient");
  return serverClientMock();
});

const BASE = "http://localhost/api/zoom/general-link";
const FIRST_URL = "https://us06web.zoom.us/webinar/register/WN_route_first";
const SECOND_URL = "https://us06web.zoom.us/webinar/register/WN_route_second";

async function getLink() {
  const { GET } = await import("@/app/api/zoom/general-link/route");
  return readResponse(await GET());
}

async function putLink(body: unknown) {
  const { PUT } = await import("@/app/api/zoom/general-link/route");
  return readResponse(await PUT(jsonRequest(BASE, { method: "PUT", body })));
}

async function deleteLink() {
  const { DELETE } = await import("@/app/api/zoom/general-link/route");
  return readResponse(await DELETE());
}

async function listShares(offset: number) {
  const { GET } = await import("@/app/api/zoom/general-link/shares/route");
  return readResponse(await GET(jsonRequest(`${BASE}/shares?offset=${offset}`)));
}

async function postShare(body: unknown) {
  const { POST } = await import("@/app/api/zoom/general-link/shares/route");
  return readResponse(await POST(jsonRequest(`${BASE}/shares`, { method: "POST", body })));
}

async function patchShare(id: string, body: unknown) {
  const { PATCH } = await import("@/app/api/zoom/general-link/shares/[id]/route");
  return readResponse(
    await PATCH(jsonRequest(`${BASE}/shares/${id}`, { method: "PATCH", body }), {
      params: Promise.resolve({ id }),
    }),
  );
}

describe("/api/zoom/general-link", () => {
  let fixtures: Fixtures;
  let wardAMemberId: string;
  let wardBMemberId: string;

  async function seedMember(wardId: string, firstName: string): Promise<string> {
    const { data, error } = await fixtures.service
      .from("members")
      .insert({
        ward_id: wardId,
        first_name: firstName,
        last_name: `General${fixtures.runId}`,
        category: "adult",
        status: "active",
      })
      .select("id")
      .single();
    if (error) throw new Error(`Could not seed a member: ${error.message}`);
    return data.id;
  }

  async function auditDetails(action: string) {
    const { data, error } = await fixtures.service
      .from("audit_log")
      .select("detail")
      .eq("ward_id", fixtures.wardAId)
      .eq("action", action);
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => row.detail);
  }

  async function storedShare(id: string) {
    const { data, error } = await fixtures.service
      .from("zoom_general_link_shares")
      .select("recipient_kind, member_id, display_name, event_name, methods, corrected_by")
      .eq("id", id)
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  async function saveFirstLink(): Promise<string> {
    await actAs(fixtures, "bishop");
    const saved = await putLink({ url: FIRST_URL });
    expect(saved.status).toBe(200);
    const read = await getLink();
    return (read.body as { id: string }).id;
  }

  beforeAll(async () => {
    fixtures = await seedFixtures(["bishop", "counselor1", "counselor2", "wardSecretary"], {
      notificationTriggers: [{ triggerKey: "admin_setting_changed", defaultRoles: ["bishop", "counselor"] }],
    });
    wardAMemberId = await seedMember(fixtures.wardAId, "Ann");
    wardBMemberId = await seedMember(fixtures.wardBId, "Elsewhere");
  });

  beforeEach(async () => {
    await fixtures.service.from("zoom_general_link_shares").delete().eq("ward_id", fixtures.wardAId);
    await fixtures.service.from("zoom_general_links").delete().eq("ward_id", fixtures.wardAId);
    await fixtures.service.from("audit_log").delete().eq("ward_id", fixtures.wardAId).like("action", "zoom_%");
    await fixtures.service.from("notifications").delete().eq("ward_id", fixtures.wardAId);
  });

  afterAll(async () => {
    await fixtures?.service.from("zoom_general_link_shares").delete().eq("ward_id", fixtures.wardAId);
    await fixtures?.service.from("zoom_general_links").delete().eq("ward_id", fixtures.wardAId);
    await fixtures?.cleanup();
  });

  it("answers 404 with a sentence before any link is saved", async () => {
    await actAs(fixtures, "bishop");
    const { status, body } = await getLink();
    expect(status).toBe(404);
    expect(body).toEqual({ error: "No general link is saved yet." });
  });

  it("saves, reads and turns off the link, and keeps the URL out of the audit row", async () => {
    await actAs(fixtures, "bishop");
    const saved = await putLink({ url: FIRST_URL });
    expect(saved.status).toBe(200);
    expect((saved.body as { status: { savedByName: string } }).status.savedByName).toBeTruthy();

    const read = await getLink();
    expect(read.status).toBe(200);
    expect((read.body as { url: string }).url).toBe(FIRST_URL);

    const audits = await auditDetails("zoom_general_link_saved");
    expect(audits).toHaveLength(1);
    expect(JSON.stringify(audits)).not.toContain("zoom.us");
    expect(audits[0]).toMatchObject({ replacedPrevious: false });

    const off = await deleteLink();
    expect(off.status).toBe(200);
    expect((await getLink()).status).toBe(404);
    expect(await auditDetails("zoom_general_link_turned_off")).toHaveLength(1);

    expect((await deleteLink()).status).toBe(404);
  });

  it("notifies the other two bishopric members and not the one who saved it", async () => {
    await actAs(fixtures, "counselor2");
    expect((await putLink({ url: FIRST_URL })).status).toBe(200);

    const { data, error } = await fixtures.service
      .from("notifications")
      .select("recipient_user_id")
      .eq("ward_id", fixtures.wardAId)
      .eq("title", "Zoom general link changed");
    expect(error).toBeNull();
    const recipients = (data ?? []).map((row) => row.recipient_user_id);
    expect(recipients).toContain(fixtures.user("bishop").id);
    expect(recipients).toContain(fixtures.user("counselor1").id);
    expect(recipients).not.toContain(fixtures.user("counselor2").id);
  });

  it("saving the same URL again changes nothing and notifies nobody", async () => {
    await saveFirstLink();
    await fixtures.service.from("notifications").delete().eq("ward_id", fixtures.wardAId);
    expect((await putLink({ url: FIRST_URL })).status).toBe(200);
    expect(await auditDetails("zoom_general_link_saved")).toHaveLength(1);
    const { count } = await fixtures.service
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("ward_id", fixtures.wardAId);
    expect(count).toBe(0);
  });

  it("refuses a link that is not on zoom.us with a sentence", async () => {
    await actAs(fixtures, "bishop");
    const { status, body } = await putLink({ url: "https://zoom.us.evil.com/webinar/register/WN_x" });
    expect(status).toBe(400);
    expect(JSON.stringify(body)).toContain("Paste the Zoom registration link");
  });

  it("refuses the ward clerk every route (403)", async () => {
    const linkId = await saveFirstLink();
    await actAs(fixtures, "wardSecretary");
    expect((await getLink()).status).toBe(403);
    expect((await putLink({ url: SECOND_URL })).status).toBe(403);
    expect((await deleteLink()).status).toBe(403);
    expect((await listShares(0)).status).toBe(403);
    const posted = await postShare({ recipient: { kind: "nobody" }, method: "qr", generalLinkId: linkId });
    expect(posted.status).toBe(403);

    await actAs(fixtures, "bishop");
    const share = await postShare({ recipient: { kind: "nobody" }, method: "qr", generalLinkId: linkId });
    const shareId = (share.body as { shareId: string }).shareId;
    await actAs(fixtures, "wardSecretary");
    expect((await patchShare(shareId, { addMethod: "download" })).status).toBe(403);
    expect((await storedShare(shareId)).methods).toEqual(["qr"]);
  });

  it("records a share for a ward member, and audits it without the URL", async () => {
    const linkId = await saveFirstLink();
    const { status, body } = await postShare({
      recipient: { kind: "person", memberId: wardAMemberId, displayName: "Ann Lee" },
      method: "text",
      generalLinkId: linkId,
    });
    expect(status).toBe(201);
    const shareId = (body as { shareId: string }).shareId;
    expect(await storedShare(shareId)).toMatchObject({
      recipient_kind: "person",
      member_id: wardAMemberId,
      display_name: "Ann Lee",
      methods: ["text"],
    });
    const audits = await auditDetails("zoom_general_link_shared");
    expect(audits[0]).toMatchObject({ shareId, generalLinkId: linkId, recipientKind: "person", method: "text" });
    expect(JSON.stringify(audits)).not.toContain("zoom.us");
  });

  it("refuses a member from another ward with a sentence (400)", async () => {
    const linkId = await saveFirstLink();
    const { status } = await postShare({
      recipient: { kind: "person", memberId: wardBMemberId, displayName: "Elsewhere" },
      method: "text",
      generalLinkId: linkId,
    });
    expect(status).toBe(400);
  });

  it("still accepts a share on a replaced version, and refuses an unknown one", async () => {
    const firstId = await saveFirstLink();
    expect((await putLink({ url: SECOND_URL })).status).toBe(200);
    expect(await auditDetails("zoom_general_link_saved")).toEqual(
      expect.arrayContaining([expect.objectContaining({ replacedPrevious: true })]),
    );

    const older = await postShare({ recipient: { kind: "nobody" }, method: "qr", generalLinkId: firstId });
    expect(older.status).toBe(201);

    const unknown = await postShare({
      recipient: { kind: "nobody" },
      method: "qr",
      generalLinkId: "00000000-0000-4000-8000-000000000000",
    });
    expect(unknown.status).toBe(400);
  });

  it("adds a method once however many times it is pressed", async () => {
    const linkId = await saveFirstLink();
    const share = await postShare({ recipient: { kind: "nobody" }, method: "qr", generalLinkId: linkId });
    const shareId = (share.body as { shareId: string }).shareId;

    expect((await patchShare(shareId, { addMethod: "download" })).status).toBe(200);
    expect((await patchShare(shareId, { addMethod: "download" })).status).toBe(200);
    expect((await storedShare(shareId)).methods).toEqual(["qr", "download"]);

    expect((await patchShare("00000000-0000-4000-8000-000000000000", { addMethod: "copy" })).status).toBe(404);
  });

  it("corrects who a share was for and audits field names only", async () => {
    const linkId = await saveFirstLink();
    const share = await postShare({ recipient: { kind: "nobody" }, method: "qr", generalLinkId: linkId });
    const shareId = (share.body as { shareId: string }).shareId;

    await actAs(fixtures, "counselor1");
    const fixed = await patchShare(shareId, { recipient: { kind: "event", eventName: "Christmas Program" } });
    expect(fixed.status).toBe(200);
    expect(await storedShare(shareId)).toMatchObject({
      recipient_kind: "event",
      event_name: "Christmas Program",
      corrected_by: fixtures.user("counselor1").id,
    });

    const audits = await auditDetails("zoom_general_link_share_corrected");
    expect(audits).toEqual([{ shareId, changedFields: ["recipientKind", "eventName"] }]);
    expect(JSON.stringify(audits)).not.toContain("Christmas");
  });

  it("refuses a PATCH that both adds a method and corrects the recipient", async () => {
    const linkId = await saveFirstLink();
    const share = await postShare({ recipient: { kind: "nobody" }, method: "qr", generalLinkId: linkId });
    const shareId = (share.body as { shareId: string }).shareId;
    const { status } = await patchShare(shareId, { addMethod: "copy", recipient: { kind: "nobody" } });
    expect(status).toBe(400);
  });

  it("offers no way to delete a share", async () => {
    const route = await import("@/app/api/zoom/general-link/shares/[id]/route");
    expect("DELETE" in route).toBe(false);
  });

  it("pages the shares newest first, ten at a time", async () => {
    const linkId = await saveFirstLink();
    const rows = Array.from({ length: 12 }, (_, index) => ({
      ward_id: fixtures.wardAId,
      general_link_id: linkId,
      recipient_kind: "event",
      event_name: `Event ${String(index).padStart(2, "0")}`,
      methods: ["qr"],
      shared_at: new Date(Date.UTC(2026, 11, 1, 12, index)).toISOString(),
    }));
    const { error } = await fixtures.service.from("zoom_general_link_shares").insert(rows);
    if (error) throw new Error(error.message);

    const first = await listShares(0);
    expect(first.status).toBe(200);
    const firstBody = first.body as { shares: { eventName: string; isCurrentLink: boolean }[]; hasMore: boolean };
    expect(firstBody.shares).toHaveLength(10);
    expect(firstBody.shares[0]?.eventName).toBe("Event 11");
    expect(firstBody.shares[0]?.isCurrentLink).toBe(true);
    expect(firstBody.hasMore).toBe(true);
    expect(JSON.stringify(firstBody)).not.toContain("zoom.us");

    const second = await listShares(10);
    const secondBody = second.body as { shares: { eventName: string }[]; hasMore: boolean };
    expect(secondBody.shares.map((share) => share.eventName)).toEqual(["Event 01", "Event 00"]);
    expect(secondBody.hasMore).toBe(false);
  });
});
