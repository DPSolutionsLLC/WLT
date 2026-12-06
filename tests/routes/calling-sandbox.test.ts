// @vitest-environment node
//
// The calling sandbox routes (ITER-060): GET / PUT /api/calling-sandbox/workspace. Only the server
// client factory is mocked, so every read runs as the acting user. See tests/helpers/routeClient.ts.

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { actAs, jsonRequest, readResponse } from "@/tests/helpers/routeClient";
import { seedFixtures, type Fixtures } from "@/tests/helpers/seed";

vi.mock("@/lib/supabase/server", async () => {
  const { serverClientMock } = await import("@/tests/helpers/routeClient");
  return serverClientMock();
});

const BASE = "http://localhost/api/calling-sandbox/workspace";
const CONFLICT = "This sandbox changed in another window. Reload to see the latest.";

function validDocument(label = "Live scenario") {
  return {
    schemaVersion: 1,
    started: false,
    live: {
      id: "scenario-1",
      label,
      parentId: null,
      roots: ["Bishop"],
      personRoots: [],
      plannedStarts: [],
      history: [],
      receivedFrom: null,
    },
    branches: [],
    customCallings: [],
    finalized: false,
  };
}

async function getWorkspace() {
  const { GET } = await import("@/app/api/calling-sandbox/workspace/route");
  return readResponse(await GET());
}

async function putWorkspace(body: unknown) {
  const { PUT } = await import("@/app/api/calling-sandbox/workspace/route");
  return readResponse(await PUT(jsonRequest(BASE, { method: "PUT", body })));
}

describe("/api/calling-sandbox/workspace", () => {
  let fixtures: Fixtures;

  async function auditDetails(action: string): Promise<unknown[]> {
    const { data, error } = await fixtures.service
      .from("audit_log")
      .select("detail")
      .eq("ward_id", fixtures.wardAId)
      .eq("action", action);
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => row.detail);
  }

  beforeAll(async () => {
    fixtures = await seedFixtures(["bishop", "counselor1", "wardSecretary"]);
  });

  afterAll(async () => {
    await fixtures?.service.from("calling_sandbox_workspaces").delete().eq("ward_id", fixtures.wardAId);
    await fixtures?.service.from("audit_log").delete().eq("ward_id", fixtures.wardAId).like("action", "calling_sandbox_%");
    await fixtures?.cleanup();
  });

  it("answers an empty sandbox for a counselor with nothing saved", async () => {
    await actAs(fixtures, "counselor1");
    const { status, body } = await getWorkspace();
    expect(status).toBe(200);
    expect(body).toEqual({ document: null, version: 0 });
  });

  it("creates, then updates, then refuses a stale version with a sentence", async () => {
    await actAs(fixtures, "counselor1");

    const created = await putWorkspace({ baseVersion: 0, document: validDocument() });
    expect(created).toEqual({ status: 200, body: { version: 1 } });
    expect(await auditDetails("calling_sandbox_created")).toEqual([{ version: 1 }]);

    const updated = await putWorkspace({ baseVersion: 1, document: validDocument("Renamed") });
    expect(updated).toEqual({ status: 200, body: { version: 2 } });
    expect(await auditDetails("calling_sandbox_created")).toEqual([{ version: 1 }]);
    expect(await auditDetails("calling_sandbox_saved")).toEqual([{ version: 2 }]);

    const stale = await putWorkspace({ baseVersion: 1, document: validDocument("Other tab") });
    expect(stale.status).toBe(409);
    expect(stale.body).toEqual({ error: CONFLICT });
    expect(await auditDetails("calling_sandbox_saved")).toEqual([{ version: 2 }]);

    const read = await getWorkspace();
    expect(read.status).toBe(200);
    expect(read.body).toMatchObject({ version: 2, document: { live: { label: "Renamed" } } });
  });

  it("refuses a second create for the same person as a conflict", async () => {
    await actAs(fixtures, "counselor1");
    const again = await putWorkspace({ baseVersion: 0, document: validDocument() });
    expect(again.status).toBe(409);
    expect(again.body).toEqual({ error: CONFLICT });
  });

  it("refuses the ward clerk (403) on both verbs", async () => {
    await actAs(fixtures, "wardSecretary");
    expect((await getWorkspace()).status).toBe(403);
    expect((await putWorkspace({ baseVersion: 0, document: validDocument() })).status).toBe(403);

    const { count, error } = await fixtures.service
      .from("calling_sandbox_workspaces")
      .select("id", { count: "exact", head: true })
      .eq("ward_id", fixtures.wardAId)
      .eq("user_id", fixtures.user("wardSecretary").id);
    expect(error).toBeNull();
    expect(count).toBe(0);
  });

  it("refuses a malformed document (400): an unknown key, and too many moves", async () => {
    await actAs(fixtures, "bishop");

    const unknownKey = await putWorkspace({
      baseVersion: 0,
      document: { ...validDocument(), sneaky: true },
    });
    expect(unknownKey.status).toBe(400);

    const tooLong = validDocument();
    tooLong.live.history = Array.from({ length: 2001 }, (_, index) => ({
      id: `event-${index}`,
      type: "toggle",
      poolKind: "calling",
      key: "Bishop",
    })) as never;
    const tooMany = await putWorkspace({ baseVersion: 0, document: tooLong });
    expect(tooMany.status).toBe(400);

    const { count, error } = await fixtures.service
      .from("calling_sandbox_workspaces")
      .select("id", { count: "exact", head: true })
      .eq("ward_id", fixtures.wardAId)
      .eq("user_id", fixtures.user("bishop").id);
    expect(error).toBeNull();
    expect(count).toBe(0);
  });
});

// cs4: POST /api/calling-sandbox/sent and PATCH /api/calling-sandbox/received/[id].
describe("sending a calling sandbox scenario", () => {
  let fixtures: Fixtures;
  const SECRET_LABEL = "Spring changes for Quentin Placeholder";

  function sendBody(recipientUserId: string) {
    return {
      recipientUserId,
      scenario: {
        id: "scenario-send",
        label: SECRET_LABEL,
        parentId: "scenario-older",
        roots: ["Bishop", "custom-used"],
        personRoots: [],
        plannedStarts: [],
        history: [
          { id: "event-1", type: "assign", callingId: "custom-used", personId: "member-1", fromCallingId: null },
        ],
        receivedFrom: {
          receivedId: "6f1c9b7e-2d4a-4c1e-9a0b-3e5f7d9c1a2b",
          userId: null,
          name: "Forged sender",
          sentAt: "2026-12-01T00:00:00Z",
        },
      },
      customCallings: [
        { id: "custom-used", title: "Choir Librarian", org: "Custom", gender: "any", adultOnly: false, reportsTo: null, custom: true, enteredInLcr: false },
        { id: "custom-unused", title: "Hall Monitor", org: "Custom", gender: "any", adultOnly: false, reportsTo: null, custom: true, enteredInLcr: false },
      ],
    };
  }

  async function send(body: unknown) {
    const { POST } = await import("@/app/api/calling-sandbox/sent/route");
    return readResponse(
      await POST(jsonRequest("http://localhost/api/calling-sandbox/sent", { method: "POST", body })),
    );
  }

  async function mark(id: string, action: "added" | "dismissed") {
    const { PATCH } = await import("@/app/api/calling-sandbox/received/[id]/route");
    return readResponse(
      await PATCH(
        jsonRequest(`http://localhost/api/calling-sandbox/received/${id}`, { method: "PATCH", body: { action } }),
        { params: Promise.resolve({ id }) },
      ),
    );
  }

  async function receivedRows() {
    const { data, error } = await fixtures.service
      .from("calling_sandbox_received")
      .select("id, sender_user_id, recipient_user_id, label, scenario, added_at, dismissed_at")
      .eq("ward_id", fixtures.wardAId);
    if (error) throw new Error(error.message);
    return data ?? [];
  }

  async function auditRows(action: string) {
    const { data, error } = await fixtures.service
      .from("audit_log")
      .select("detail")
      .eq("ward_id", fixtures.wardAId)
      .eq("action", action);
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => row.detail);
  }

  async function firstNameOf(handle: "bishop" | "counselor2"): Promise<string> {
    const { data, error } = await fixtures.service
      .from("users")
      .select("first_name")
      .eq("id", fixtures.user(handle).id)
      .single();
    if (error || !data.first_name) throw new Error(error?.message ?? "no first name");
    return data.first_name;
  }

  beforeAll(async () => {
    fixtures = await seedFixtures(["bishop", "counselor1", "counselor2", "wardSecretary"], {
      notificationTriggers: [{ triggerKey: "calling_sandbox_scenario_received", defaultRoles: ["bishop", "counselor"] }],
    });
  });

  afterAll(async () => {
    await fixtures?.service.from("calling_sandbox_received").delete().eq("ward_id", fixtures.wardAId);
    await fixtures?.service.from("notifications").delete().eq("ward_id", fixtures.wardAId);
    await fixtures?.service.from("audit_log").delete().eq("ward_id", fixtures.wardAId).like("action", "calling_sandbox_%");
    await fixtures?.cleanup();
  });

  let receivedId: string;

  it("sends a stripped copy to a counselor, notifies them with no names, and audits ids only", async () => {
    await actAs(fixtures, "bishop");
    const counselorId = fixtures.user("counselor1").id;

    const { status, body } = await send(sendBody(counselorId));
    expect(status).toBe(201);
    receivedId = (body as { id: string }).id;

    const rows = await receivedRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: receivedId,
      sender_user_id: fixtures.user("bishop").id,
      recipient_user_id: counselorId,
      label: SECRET_LABEL,
      added_at: null,
      dismissed_at: null,
    });
    const stored = rows[0].scenario as { scenario: { receivedFrom: unknown }; customCallings: { id: string }[] };
    expect(stored.scenario.receivedFrom).toBeNull();
    expect(stored.customCallings.map((calling) => calling.id)).toEqual(["custom-used"]);

    const { data: notifications, error } = await fixtures.service
      .from("notifications")
      .select("recipient_user_id, title, body")
      .eq("ward_id", fixtures.wardAId)
      .eq("trigger_key", "calling_sandbox_scenario_received");
    expect(error).toBeNull();
    expect(notifications).toHaveLength(1);
    expect(notifications?.[0].recipient_user_id).toBe(counselorId);
    expect(notifications?.[0].body).toContain(await firstNameOf("bishop"));
    expect(`${notifications?.[0].title} ${notifications?.[0].body}`).not.toMatch(/Spring|Quentin|Choir|Bishop —/);

    const audits = await auditRows("calling_sandbox_scenario_sent");
    expect(audits).toEqual([{ receivedId, recipientUserId: counselorId, eventCount: 1 }]);
    expect(JSON.stringify(audits)).not.toContain("Spring");
  });

  it("refuses sending to yourself (400)", async () => {
    await actAs(fixtures, "bishop");
    const { status, body } = await send(sendBody(fixtures.user("bishop").id));
    expect(status).toBe(400);
    expect(body).toEqual({ error: "Choose one of the other bishopric members." });
  });

  it("refuses sending to the ward clerk (400) with a sentence, and stores nothing", async () => {
    await actAs(fixtures, "bishop");
    const { status, body } = await send(sendBody(fixtures.user("wardSecretary").id));
    expect(status).toBe(400);
    expect(body).toEqual({ error: "Choose one of the other bishopric members." });
    expect(await receivedRows()).toHaveLength(1);
  });

  it("refuses the ward clerk as a sender (403)", async () => {
    await actAs(fixtures, "wardSecretary");
    const { status } = await send(sendBody(fixtures.user("counselor1").id));
    expect(status).toBe(403);
    expect(await receivedRows()).toHaveLength(1);
  });

  it("refuses another counselor marking somebody else's copy, and leaves it unchanged", async () => {
    await actAs(fixtures, "counselor2");
    const { status, body } = await mark(receivedId, "added");
    expect(status).toBe(400);
    expect(body).toEqual({ error: "This scenario was already added or dismissed." });

    const [row] = await receivedRows();
    expect(row.added_at).toBeNull();
    expect(row.dismissed_at).toBeNull();
  });

  it("lets the recipient mark it added once, then refuses a second mark", async () => {
    await actAs(fixtures, "counselor1");
    const first = await mark(receivedId, "added");
    expect(first.status).toBe(200);

    const [row] = await receivedRows();
    expect(row.added_at).not.toBeNull();
    expect(await auditRows("calling_sandbox_scenario_added")).toEqual([{ receivedId }]);

    const second = await mark(receivedId, "dismissed");
    expect(second.status).toBe(400);
    expect(second.body).toEqual({ error: "This scenario was already added or dismissed." });
    expect(await auditRows("calling_sandbox_scenario_dismissed")).toEqual([]);
  });

  it("lists a waiting copy for its recipient alone, with the sender's name and the custom calling", async () => {
    await actAs(fixtures, "counselor2");
    const sent = await send(sendBody(fixtures.user("counselor1").id));
    expect(sent.status).toBe(201);
    const secondId = (sent.body as { id: string }).id;

    const { listReceived } = await import("@/lib/callings/sandbox/store");
    const { createServerSupabaseClient } = await import("@/lib/supabase/server");

    await actAs(fixtures, "counselor1");
    const forRecipient = await listReceived(fixtures.wardAId, fixtures.user("counselor1").id, await createServerSupabaseClient());
    expect(forRecipient.map((item) => item.id)).toEqual([secondId]);
    expect(forRecipient[0]).toMatchObject({
      label: SECRET_LABEL,
      senderUserId: fixtures.user("counselor2").id,
      senderFirstName: await firstNameOf("counselor2"),
      customCallings: [{ id: "custom-used" }],
    });

    await actAs(fixtures, "bishop");
    const forBishop = await listReceived(fixtures.wardAId, fixtures.user("counselor1").id, await createServerSupabaseClient());
    expect(forBishop).toEqual([]);

    await actAs(fixtures, "counselor1");
    expect((await mark(secondId, "dismissed")).status).toBe(200);
    expect(await auditRows("calling_sandbox_scenario_dismissed")).toEqual([{ receivedId: secondId }]);
  });
});
