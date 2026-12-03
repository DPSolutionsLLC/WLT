// @vitest-environment node
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asRole } from "@/tests/helpers/asRole";
import { seedFixtures, type FixtureHandle, type Fixtures } from "@/tests/helpers/seed";
import type { Database } from "@/types/database";

// THE WARD'S GENERAL ZOOM LINK AT THE TABLE (ITER-071, migration 109).
//
// The bishopric alone reads both tables — no ward clerk or executive secretary arm, unlike 095. No
// signed-in client selects `join_url`, the bishop included, and none writes either table: every
// write is the service role behind canManageInvitees(). Refused writes are asserted by RE-READING.
// Every row a constraint test inserts passes every other check, so it is refused for the reason
// under test.

type Client = SupabaseClient<Database>;

const BISHOPRIC: FixtureHandle[] = ["bishop", "counselor1", "counselor2"];
const NOT_BISHOPRIC: FixtureHandle[] = ["wardSecretary", "executiveSecretary"];
const HANDLES: FixtureHandle[] = [...BISHOPRIC, ...NOT_BISHOPRIC, "wardBBishop"];

const CURRENT_URL = "https://us06web.zoom.us/webinar/register/WN_rls_current";

describe("zoom_general_links and zoom_general_link_shares RLS", () => {
  let fixtures: Fixtures;
  let service: Client;
  let linkId: string;
  let shareId: string;
  const clients: Partial<Record<FixtureHandle, Client>> = {};

  beforeAll(async () => {
    fixtures = await seedFixtures(HANDLES);
    service = fixtures.service;
    for (const handle of HANDLES) clients[handle] = await asRole(fixtures, handle);

    const { data: link, error: linkError } = await service.rpc("set_zoom_general_link", {
      p_ward_id: fixtures.wardAId,
      p_actor: fixtures.user("bishop").id,
      p_url: CURRENT_URL,
    });
    if (linkError || typeof link !== "string") throw new Error(linkError?.message ?? "no link id");
    linkId = link;

    const { data: share, error: shareError } = await service
      .from("zoom_general_link_shares")
      .insert({
        ward_id: fixtures.wardAId,
        general_link_id: linkId,
        shared_by: fixtures.user("bishop").id,
        recipient_kind: "event",
        event_name: "Primary Program",
        methods: ["qr"],
      })
      .select("id")
      .single();
    if (shareError) throw new Error(shareError.message);
    shareId = share.id;
  });

  afterAll(async () => {
    await service?.from("zoom_general_link_shares").delete().eq("ward_id", fixtures.wardAId);
    await service?.from("zoom_general_links").delete().eq("ward_id", fixtures.wardAId);
    await fixtures?.cleanup();
  });

  function validShare(overrides: Partial<Database["public"]["Tables"]["zoom_general_link_shares"]["Insert"]>) {
    return {
      ward_id: fixtures.wardAId,
      general_link_id: linkId,
      recipient_kind: "nobody",
      methods: ["text"],
      ...overrides,
    };
  }

  async function storedShare() {
    const { data, error } = await service
      .from("zoom_general_link_shares")
      .select("event_name, methods")
      .eq("id", shareId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  }

  async function currentLinkCount(): Promise<number> {
    const { count, error } = await service
      .from("zoom_general_links")
      .select("id", { count: "exact", head: true })
      .eq("ward_id", fixtures.wardAId)
      .is("replaced_at", null);
    if (error) throw new Error(error.message);
    return count ?? 0;
  }

  it.each(BISHOPRIC)("lets %s read ward A's link status and shares", async (handle) => {
    const client = clients[handle] as Client;
    const links = await client.from("zoom_general_links").select("id, created_at").eq("ward_id", fixtures.wardAId);
    expect(links.error).toBeNull();
    expect(links.data?.map((row) => row.id)).toContain(linkId);

    const shares = await client.from("zoom_general_link_shares").select("id").eq("ward_id", fixtures.wardAId);
    expect(shares.error).toBeNull();
    expect(shares.data?.map((row) => row.id)).toEqual([shareId]);
  });

  it.each(NOT_BISHOPRIC)("shows %s nothing from either table", async (handle) => {
    const client = clients[handle] as Client;
    const links = await client.from("zoom_general_links").select("id").eq("ward_id", fixtures.wardAId);
    expect(links.error).toBeNull();
    expect(links.data).toEqual([]);

    const shares = await client.from("zoom_general_link_shares").select("id").eq("ward_id", fixtures.wardAId);
    expect(shares.error).toBeNull();
    expect(shares.data).toEqual([]);
  });

  it("shows a ward B bishop nothing from ward A", async () => {
    const client = clients.wardBBishop as Client;
    expect((await client.from("zoom_general_links").select("id").eq("ward_id", fixtures.wardAId)).data).toEqual([]);
    expect(
      (await client.from("zoom_general_link_shares").select("id").eq("ward_id", fixtures.wardAId)).data,
    ).toEqual([]);
  });

  it("refuses the bishop the join_url column, by name and by select(*) (42501)", async () => {
    const byName = await (clients.bishop as Client).from("zoom_general_links").select("id, join_url");
    expect(byName.error?.code).toBe("42501");
    const star = await (clients.bishop as Client).from("zoom_general_links").select("*");
    expect(star.error?.code).toBe("42501");
  });

  it("refuses every signed-in INSERT, the bishop's included", async () => {
    const link = await (clients.bishop as Client)
      .from("zoom_general_links")
      .insert({ ward_id: fixtures.wardAId, join_url: "https://zoom.us/j/hijack" });
    expect(link.error?.code).toBe("42501");

    const share = await (clients.bishop as Client).from("zoom_general_link_shares").insert(validShare({}));
    expect(share.error?.code).toBe("42501");

    expect(await currentLinkCount()).toBe(1);
  });

  it("leaves a share unchanged when the bishop tries to UPDATE or DELETE it", async () => {
    await (clients.bishop as Client)
      .from("zoom_general_link_shares")
      .update({ event_name: "Changed by a client" })
      .eq("id", shareId);
    await (clients.bishop as Client).from("zoom_general_link_shares").delete().eq("id", shareId);
    expect(await storedShare()).toEqual({ event_name: "Primary Program", methods: ["qr"] });
  });

  it("leaves the link in place when the bishop tries to UPDATE or DELETE it", async () => {
    await (clients.bishop as Client)
      .from("zoom_general_links")
      .update({ replaced_at: new Date().toISOString() })
      .eq("id", linkId);
    await (clients.bishop as Client).from("zoom_general_links").delete().eq("id", linkId);
    expect(await currentLinkCount()).toBe(1);
  });

  it("refuses a second current link for one ward", async () => {
    const { error } = await service
      .from("zoom_general_links")
      .insert({ ward_id: fixtures.wardAId, join_url: "https://zoom.us/j/second-current" });
    expect(error?.code).toBe("23505");
  });

  it("refuses a link that is not https on zoom.us", async () => {
    const { error } = await service
      .from("zoom_general_links")
      .insert({ ward_id: fixtures.wardBId, join_url: "https://zoom.us.evil.com/j/1" });
    expect(error?.code).toBe("23514");
  });

  it("refuses an event carrying a person's name, and a nobody carrying an event", async () => {
    const event = await service
      .from("zoom_general_link_shares")
      .insert(validShare({ recipient_kind: "event", event_name: "Primary Program", display_name: "Ann Lee" }));
    expect(event.error?.code).toBe("23514");

    const nobody = await service
      .from("zoom_general_link_shares")
      .insert(validShare({ recipient_kind: "nobody", event_name: "Primary Program" }));
    expect(nobody.error?.code).toBe("23514");
  });

  it("refuses an unknown send method", async () => {
    const { error } = await service.from("zoom_general_link_shares").insert(validShare({ methods: ["fax"] }));
    expect(error?.code).toBe("23514");
  });

  it("refuses set_zoom_general_link and clear_zoom_general_link to a signed-in client", async () => {
    const set = await (clients.bishop as Client).rpc("set_zoom_general_link", {
      p_ward_id: fixtures.wardAId,
      p_actor: fixtures.user("bishop").id,
      p_url: "https://zoom.us/j/by-client",
    });
    expect(set.error?.code).toBe("42501");

    const clear = await (clients.bishop as Client).rpc("clear_zoom_general_link", {
      p_ward_id: fixtures.wardAId,
      p_actor: fixtures.user("bishop").id,
    });
    expect(clear.error?.code).toBe("42501");
    expect(await currentLinkCount()).toBe(1);
  });

  it("keeps the same version for an identical URL, and stamps the old one on a change", async () => {
    const same = await service.rpc("set_zoom_general_link", {
      p_ward_id: fixtures.wardAId,
      p_actor: fixtures.user("counselor1").id,
      p_url: CURRENT_URL,
    });
    expect(same.error).toBeNull();
    expect(same.data).toBe(linkId);

    const changed = await service.rpc("set_zoom_general_link", {
      p_ward_id: fixtures.wardAId,
      p_actor: fixtures.user("counselor1").id,
      p_url: "https://us06web.zoom.us/webinar/register/WN_rls_next",
    });
    expect(changed.error).toBeNull();
    expect(changed.data).not.toBe(linkId);

    const { data: old } = await service
      .from("zoom_general_links")
      .select("replaced_at, replaced_by")
      .eq("id", linkId)
      .single();
    expect(old?.replaced_at).not.toBeNull();
    expect(old?.replaced_by).toBe(fixtures.user("counselor1").id);
    expect(await currentLinkCount()).toBe(1);

    const { data: share } = await service
      .from("zoom_general_link_shares")
      .select("general_link_id")
      .eq("id", shareId)
      .single();
    expect(share?.general_link_id).toBe(linkId);
  });
});
