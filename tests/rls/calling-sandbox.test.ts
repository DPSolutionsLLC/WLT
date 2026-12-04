// @vitest-environment node
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asRole } from "@/tests/helpers/asRole";
import { seedFixtures, type FixtureHandle, type Fixtures } from "@/tests/helpers/seed";
import type { Database } from "@/types/database";

// THE CALLING SANDBOX AT THE TABLE (ITER-060, migration 110).
//
// A workspace is readable by its OWNER alone, under a bishopric calling — there is no bishopric arm,
// so a counselor cannot read the bishop's sandbox (D1). A received row is readable by its sender and
// recipient alone. Nobody else reads either table: not the clerk, not an organization president,
// not a super admin acting under a super_admin calling, not another ward's bishop. No signed-in
// client writes either table; refused updates and deletes are asserted by RE-READING.

type Client = SupabaseClient<Database>;

const OUTSIDERS: FixtureHandle[] = ["wardSecretary", "executiveSecretary", "eqPresident", "superAdmin", "wardBBishop"];
const HANDLES: FixtureHandle[] = ["bishop", "counselor1", "counselor2", ...OUTSIDERS];

const DOCUMENT = { schemaVersion: 1, started: false };
const SCENARIO = { id: "scenario-rls", label: "Spring changes" };

describe("calling_sandbox_workspaces and calling_sandbox_received RLS", () => {
  let fixtures: Fixtures;
  let service: Client;
  let bishopWorkspaceId: string;
  let counselorWorkspaceId: string;
  let receivedId: string;
  const clients: Partial<Record<FixtureHandle, Client>> = {};

  beforeAll(async () => {
    fixtures = await seedFixtures(HANDLES);
    service = fixtures.service;
    for (const handle of HANDLES) clients[handle] = await asRole(fixtures, handle);

    const { data: workspaces, error: workspaceError } = await service
      .from("calling_sandbox_workspaces")
      .insert([
        { ward_id: fixtures.wardAId, user_id: fixtures.user("bishop").id, document: DOCUMENT },
        { ward_id: fixtures.wardAId, user_id: fixtures.user("counselor1").id, document: DOCUMENT },
      ])
      .select("id, user_id");
    if (workspaceError) throw new Error(workspaceError.message);
    bishopWorkspaceId = workspaces.find((row) => row.user_id === fixtures.user("bishop").id)!.id;
    counselorWorkspaceId = workspaces.find((row) => row.user_id === fixtures.user("counselor1").id)!.id;

    const { data: received, error: receivedError } = await service
      .from("calling_sandbox_received")
      .insert({
        ward_id: fixtures.wardAId,
        sender_user_id: fixtures.user("bishop").id,
        recipient_user_id: fixtures.user("counselor1").id,
        label: "Spring changes",
        scenario: SCENARIO,
      })
      .select("id")
      .single();
    if (receivedError) throw new Error(receivedError.message);
    receivedId = received.id;
  });

  afterAll(async () => {
    await service?.from("ward_release_settings").delete().eq("ward_id", fixtures.wardAId);
    await service?.from("calling_sandbox_received").delete().eq("ward_id", fixtures.wardAId);
    await service?.from("calling_sandbox_workspaces").delete().eq("ward_id", fixtures.wardAId);
    await fixtures?.cleanup();
  });

  async function workspaceIdsFor(handle: FixtureHandle): Promise<string[]> {
    const { data, error } = await (clients[handle] as Client)
      .from("calling_sandbox_workspaces")
      .select("id")
      .eq("ward_id", fixtures.wardAId);
    expect(error).toBeNull();
    return (data ?? []).map((row) => row.id);
  }

  async function receivedIdsFor(handle: FixtureHandle): Promise<string[]> {
    const { data, error } = await (clients[handle] as Client)
      .from("calling_sandbox_received")
      .select("id")
      .eq("ward_id", fixtures.wardAId);
    expect(error).toBeNull();
    return (data ?? []).map((row) => row.id);
  }

  async function storedWorkspace(id: string) {
    const { data, error } = await service
      .from("calling_sandbox_workspaces")
      .select("document, version")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  }

  it("lets the bishop read only their own workspace", async () => {
    expect(await workspaceIdsFor("bishop")).toEqual([bishopWorkspaceId]);
  });

  it("lets a counselor read their own workspace and never the bishop's (no bishopric arm)", async () => {
    expect(await workspaceIdsFor("counselor1")).toEqual([counselorWorkspaceId]);
    expect(await workspaceIdsFor("counselor2")).toEqual([]);
  });

  it.each(OUTSIDERS)("shows %s nothing from either table", async (handle) => {
    expect(await workspaceIdsFor(handle)).toEqual([]);
    expect(await receivedIdsFor(handle)).toEqual([]);
  });

  it("lets the sender and the recipient read a received row, and nobody else in the bishopric", async () => {
    expect(await receivedIdsFor("bishop")).toEqual([receivedId]);
    expect(await receivedIdsFor("counselor1")).toEqual([receivedId]);
    expect(await receivedIdsFor("counselor2")).toEqual([]);
  });

  it("refuses every signed-in INSERT, the owner's included (42501)", async () => {
    const workspace = await (clients.counselor2 as Client)
      .from("calling_sandbox_workspaces")
      .insert({ ward_id: fixtures.wardAId, user_id: fixtures.user("counselor2").id, document: DOCUMENT });
    expect(workspace.error?.code).toBe("42501");

    const received = await (clients.bishop as Client).from("calling_sandbox_received").insert({
      ward_id: fixtures.wardAId,
      sender_user_id: fixtures.user("bishop").id,
      recipient_user_id: fixtures.user("counselor2").id,
      label: "Hijack",
      scenario: SCENARIO,
    });
    expect(received.error?.code).toBe("42501");
  });

  it("makes the owner's UPDATE and DELETE a zero-row no-op (re-read)", async () => {
    const owner = clients.bishop as Client;

    await owner
      .from("calling_sandbox_workspaces")
      .update({ document: { schemaVersion: 1, started: true }, version: 99 })
      .eq("id", bishopWorkspaceId);
    await owner.from("calling_sandbox_workspaces").delete().eq("id", bishopWorkspaceId);

    const after = await storedWorkspace(bishopWorkspaceId);
    expect(after).toEqual({ document: DOCUMENT, version: 1 });

    await (clients.counselor1 as Client)
      .from("calling_sandbox_received")
      .update({ added_at: new Date().toISOString() })
      .eq("id", receivedId);
    await (clients.counselor1 as Client).from("calling_sandbox_received").delete().eq("id", receivedId);

    const { data, error } = await service
      .from("calling_sandbox_received")
      .select("added_at")
      .eq("id", receivedId)
      .maybeSingle();
    expect(error).toBeNull();
    expect(data).toEqual({ added_at: null });
  });

  it("shows the owner nothing while the ward has not released the calling sandbox", async () => {
    const { error } = await service
      .from("ward_release_settings")
      .insert({ ward_id: fixtures.wardAId, released_modules: ["tithing"] });
    if (error) throw new Error(error.message);
    try {
      expect(await workspaceIdsFor("bishop")).toEqual([]);
      expect(await receivedIdsFor("counselor1")).toEqual([]);
    } finally {
      await service.from("ward_release_settings").delete().eq("ward_id", fixtures.wardAId);
    }
  });
});
