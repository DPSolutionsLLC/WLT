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
