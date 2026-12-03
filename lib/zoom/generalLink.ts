import type { SupabaseClient } from "@supabase/supabase-js";
import { InvalidInputError } from "@/lib/auth/errors";
import type { GeneralLinkRecipient } from "@/lib/validation/zoom";
import type { Database } from "@/types/database";
import type { ZoomGeneralLinkRecipientKind, ZoomGeneralLinkShareMethod } from "@/types/domain";

// THE WARD'S GENERAL ZOOM LINK AND WHO IT WAS SHARED WITH (ITER-071, migration 109).
//
// THE ONLY MODULE THAT NAMES `zoom_general_links` OR `zoom_general_link_shares`
// (tests/lib/zoomGeneralLinkSites.test.ts holds it).
//
// The status and the shares list are read through the CALLER's client, where RLS admits the
// bishopric alone. Every write, and every read of `join_url`, is the service role behind
// canManageInvitees() in the route: neither table has a write policy, and no signed-in client may
// select `join_url` at all. Every service-role call filters `ward_id` (rule 1). Errors are logged
// with ids only — never the URL.

type Client = SupabaseClient<Database>;
type ShareRowUpdate = Database["public"]["Tables"]["zoom_general_link_shares"]["Update"];

type OneOrMany<T> = T | T[] | null;

function first<T>(value: OneOrMany<T>): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function fullName(person: { first_name: string; last_name: string } | null): string | null {
  return person ? `${person.first_name} ${person.last_name}`.trim() : null;
}

export type GeneralLinkStatus = { id: string; savedByName: string | null; savedAt: string } | null;

type StatusRow = {
  id: string;
  created_at: string;
  saver: OneOrMany<{ first_name: string; last_name: string }>;
};

export async function readGeneralLinkStatus(supabase: Client): Promise<GeneralLinkStatus> {
  const { data, error } = await supabase
    .from("zoom_general_links")
    .select("id, created_at, saver:users!zoom_general_links_created_by_fkey (first_name, last_name)")
    .is("replaced_at", null)
    .returns<StatusRow[]>()
    .maybeSingle();

  if (error) {
    console.error(`Could not read the ward's general Zoom link — ${error.message}`);
    throw new Error(`Could not read the general Zoom link: ${error.message}`);
  }
  if (!data) return null;
  return { id: data.id, savedByName: fullName(first(data.saver)), savedAt: data.created_at };
}

// Whether the ward ever saved a general link, so a turned-off link reads as turned off rather than as
// never saved. A head count through the reader's own client (bishopric-only SELECT, migration 109).
export async function readGeneralLinkEverSaved(supabase: Client): Promise<boolean> {
  const { count, error } = await supabase
    .from("zoom_general_links")
    .select("id", { count: "exact", head: true });

  if (error) {
    console.error(`Could not count the ward's general Zoom link versions — ${error.message}`);
    throw new Error(`Could not read the general Zoom link: ${error.message}`);
  }
  return (count ?? 0) > 0;
}

export async function readCurrentGeneralLinkUrl(
  wardId: string,
  service: Client,
): Promise<{ id: string; url: string } | null> {
  const { data, error } = await service
    .from("zoom_general_links")
    .select("id, join_url")
    .eq("ward_id", wardId)
    .is("replaced_at", null)
    .maybeSingle();

  if (error) {
    console.error(`Could not read the ward's general Zoom link — ${error.message}`, { wardId });
    throw new Error(`Could not read the general Zoom link: ${error.message}`);
  }
  return data ? { id: data.id, url: data.join_url } : null;
}

// A version, current or replaced: an email sends what the window showed (A4).
export async function readGeneralLinkUrlById(
  params: { wardId: string; generalLinkId: string },
  service: Client,
): Promise<string | null> {
  const { data, error } = await service
    .from("zoom_general_links")
    .select("join_url")
    .eq("ward_id", params.wardId)
    .eq("id", params.generalLinkId)
    .maybeSingle();

  if (error) {
    console.error(`Could not read a general Zoom link version — ${error.message}`, params);
    throw new Error(`Could not read the general Zoom link: ${error.message}`);
  }
  return data?.join_url ?? null;
}

export const GENERAL_LINK_SHARES_PAGE_SIZE = 10;

const CONCURRENT_SAVE =
  "Someone else changed the link at the same moment. Refresh and try again.";

export async function setGeneralLink(
  params: { wardId: string; actorUserId: string; url: string },
  service: Client,
): Promise<{ id: string; changed: boolean; replacedPrevious: boolean }> {
  const before = await readCurrentGeneralLinkUrl(params.wardId, service);

  const { data, error } = await service.rpc("set_zoom_general_link", {
    p_ward_id: params.wardId,
    p_actor: params.actorUserId,
    p_url: params.url,
  });

  if (error) {
    console.error(`Could not save the ward's general Zoom link — ${error.message}`, {
      wardId: params.wardId,
      code: error.code,
    });
    if (error.code === "23505") throw new InvalidInputError(CONCURRENT_SAVE);
    throw new Error(`Could not save the general Zoom link: ${error.message}`);
  }
  if (typeof data !== "string") {
    throw new Error("Saving the general Zoom link returned no id.");
  }
  const changed = data !== before?.id;
  return { id: data, changed, replacedPrevious: changed && before !== null };
}

export async function clearGeneralLink(
  params: { wardId: string; actorUserId: string },
  service: Client,
): Promise<boolean> {
  const { data, error } = await service.rpc("clear_zoom_general_link", {
    p_ward_id: params.wardId,
    p_actor: params.actorUserId,
  });

  if (error) {
    console.error(`Could not turn off the ward's general Zoom link — ${error.message}`, {
      wardId: params.wardId,
    });
    throw new Error(`Could not turn off the general Zoom link: ${error.message}`);
  }
  return data === true;
}

export type GeneralLinkShare = {
  id: string;
  generalLinkId: string;
  isCurrentLink: boolean;
  sharedByName: string | null;
  sharedAt: string;
  recipientKind: ZoomGeneralLinkRecipientKind;
  memberId: string | null;
  displayName: string | null;
  eventName: string | null;
  methods: ZoomGeneralLinkShareMethod[];
  correctedAt: string | null;
};

const SHARE_COLUMNS =
  "id, general_link_id, shared_at, recipient_kind, member_id, display_name, event_name, methods, " +
  "corrected_at, sharer:users!zoom_general_link_shares_shared_by_fkey (first_name, last_name)";

type ShareRow = {
  id: string;
  general_link_id: string;
  shared_at: string;
  recipient_kind: ZoomGeneralLinkRecipientKind;
  member_id: string | null;
  display_name: string | null;
  event_name: string | null;
  methods: ZoomGeneralLinkShareMethod[];
  corrected_at: string | null;
  sharer: OneOrMany<{ first_name: string; last_name: string }>;
};

function toShare(row: ShareRow, currentLinkId: string | null): GeneralLinkShare {
  return {
    id: row.id,
    generalLinkId: row.general_link_id,
    isCurrentLink: row.general_link_id === currentLinkId,
    sharedByName: fullName(first(row.sharer)),
    sharedAt: row.shared_at,
    recipientKind: row.recipient_kind,
    memberId: row.member_id,
    displayName: row.display_name,
    eventName: row.event_name,
    methods: row.methods,
    correctedAt: row.corrected_at,
  };
}

export async function listGeneralLinkShares(
  supabase: Client,
  params: { limit: number; offset: number; currentLinkId: string | null },
): Promise<{ shares: GeneralLinkShare[]; hasMore: boolean }> {
  const { data, error } = await supabase
    .from("zoom_general_link_shares")
    .select(SHARE_COLUMNS)
    .order("shared_at", { ascending: false })
    .order("id", { ascending: false })
    .range(params.offset, params.offset + params.limit)
    .returns<ShareRow[]>();

  if (error) {
    console.error(`Could not read who was sent the general Zoom link — ${error.message}`);
    throw new Error(`Could not read the general link's shares: ${error.message}`);
  }

  const rows = data ?? [];
  return {
    shares: rows.slice(0, params.limit).map((row) => toShare(row, params.currentLinkId)),
    hasMore: rows.length > params.limit,
  };
}

type RecipientColumns = {
  recipient_kind: ZoomGeneralLinkRecipientKind;
  member_id: string | null;
  display_name: string | null;
  event_name: string | null;
};

function recipientColumns(recipient: GeneralLinkRecipient): RecipientColumns {
  switch (recipient.kind) {
    case "nobody":
      return { recipient_kind: "nobody", member_id: null, display_name: null, event_name: null };
    case "person":
      return {
        recipient_kind: "person",
        member_id: recipient.memberId,
        display_name: recipient.displayName,
        event_name: null,
      };
    case "event":
      return { recipient_kind: "event", member_id: null, display_name: null, event_name: recipient.eventName };
  }
}

const LINK_CHANGED =
  "That link has been changed since you opened this window. Close it and start again.";

// A REPLACED version is still accepted: the leader really did send what they were shown (A4).
export async function recordGeneralLinkShare(
  params: {
    wardId: string;
    actorUserId: string;
    generalLinkId: string;
    recipient: GeneralLinkRecipient;
    method: ZoomGeneralLinkShareMethod;
  },
  service: Client,
): Promise<string> {
  const { wardId, generalLinkId } = params;

  const { data: version, error: versionError } = await service
    .from("zoom_general_links")
    .select("id")
    .eq("ward_id", wardId)
    .eq("id", generalLinkId)
    .maybeSingle();

  if (versionError) {
    console.error(`Could not check a general Zoom link version — ${versionError.message}`, {
      wardId,
      generalLinkId,
    });
    throw new Error(`Could not check the general Zoom link: ${versionError.message}`);
  }
  if (!version) throw new InvalidInputError(LINK_CHANGED);

  const { data, error } = await service
    .from("zoom_general_link_shares")
    .insert({
      ward_id: wardId,
      general_link_id: generalLinkId,
      shared_by: params.actorUserId,
      methods: [params.method],
      ...recipientColumns(params.recipient),
    })
    .select("id")
    .single();

  if (error) {
    console.error(`Could not record a general Zoom link share — ${error.message}`, { wardId, generalLinkId });
    throw new Error(`Could not record the share: ${error.message}`);
  }
  return data.id;
}

type StoredShare = RecipientColumns & { methods: ZoomGeneralLinkShareMethod[] };

async function readStoredShare(
  params: { wardId: string; shareId: string },
  service: Client,
): Promise<StoredShare | null> {
  const { data, error } = await service
    .from("zoom_general_link_shares")
    .select("recipient_kind, member_id, display_name, event_name, methods")
    .eq("ward_id", params.wardId)
    .eq("id", params.shareId)
    .returns<StoredShare[]>()
    .maybeSingle();

  if (error) {
    console.error(`Could not read a general Zoom link share — ${error.message}`, params);
    throw new Error(`Could not read the share: ${error.message}`);
  }
  return data;
}

async function updateShare(
  params: { wardId: string; shareId: string },
  patch: ShareRowUpdate,
  service: Client,
): Promise<void> {
  const { error } = await service
    .from("zoom_general_link_shares")
    .update(patch)
    .eq("ward_id", params.wardId)
    .eq("id", params.shareId);

  if (error) {
    console.error(`Could not update a general Zoom link share — ${error.message}`, params);
    throw new Error(`Could not save the share: ${error.message}`);
  }
}

// Read-then-write: the only race is one leader's own two quick taps, which the hand-out window
// serializes. Idempotent; false when the share does not exist.
export async function addShareMethod(
  params: { wardId: string; shareId: string; method: ZoomGeneralLinkShareMethod },
  service: Client,
): Promise<boolean> {
  const { wardId, shareId, method } = params;
  const stored = await readStoredShare({ wardId, shareId }, service);
  if (!stored) return false;
  if (stored.methods.includes(method)) return true;
  await updateShare({ wardId, shareId }, { methods: [...stored.methods, method] }, service);
  return true;
}

export const SHARE_RECIPIENT_FIELDS = ["recipientKind", "memberId", "displayName", "eventName"] as const;
export type ShareRecipientField = (typeof SHARE_RECIPIENT_FIELDS)[number];

// Field NAMES only, for the audit row (D2): never the values.
export function changedShareRecipientFields(
  current: RecipientColumns,
  next: RecipientColumns,
): ShareRecipientField[] {
  const pairs: [ShareRecipientField, unknown, unknown][] = [
    ["recipientKind", current.recipient_kind, next.recipient_kind],
    ["memberId", current.member_id, next.member_id],
    ["displayName", current.display_name, next.display_name],
    ["eventName", current.event_name, next.event_name],
  ];
  return pairs.filter(([, before, after]) => before !== after).map(([field]) => field);
}

export async function correctShareRecipient(
  params: { wardId: string; shareId: string; actorUserId: string; recipient: GeneralLinkRecipient },
  service: Client,
): Promise<{ changedFields: ShareRecipientField[] } | null> {
  const { wardId, shareId } = params;
  const stored = await readStoredShare({ wardId, shareId }, service);
  if (!stored) return null;

  const next = recipientColumns(params.recipient);
  const changedFields = changedShareRecipientFields(stored, next);
  if (changedFields.length === 0) return { changedFields };

  await updateShare(
    { wardId, shareId },
    { ...next, corrected_by: params.actorUserId, corrected_at: new Date().toISOString() },
    service,
  );
  return { changedFields };
}
