import type { SupabaseClient } from "@supabase/supabase-js";
import { InvalidInputError } from "@/lib/auth/errors";
import type { SandboxCalling, SandboxScenario, SandboxWorkspace, SavedWorkspace } from "@/lib/callings/sandbox/types";
import { receivedPayloadSchema, sandboxWorkspaceSchema } from "@/lib/validation/callingSandbox";
import type { Database, Json } from "@/types/database";

// THE CALLING SANDBOX'S STORE (ITER-060, migration 110).
//
// THE ONLY MODULE THAT NAMES `calling_sandbox_workspaces` OR `calling_sandbox_received`
// (tests/lib/callingSandboxSites.test.ts holds it).
//
// Reads take the CALLER's client, so RLS proves ownership: a workspace is readable by its owner
// alone, a received row by its sender and recipient alone, and both only under a bishopric calling.
// Every write takes the SERVICE client behind canUseCallingSandbox() in the route — neither table has
// a write policy. Every query filters `ward_id` (rule 1). Errors are logged with ids only, never the
// document: a calling deliberation is confidential.

type Client = SupabaseClient<Database>;

export const WORKSPACE_CONFLICT_MESSAGE =
  "This sandbox changed in another window. Reload to see the latest.";

// P2. Mapped by the route to a 409 with the sentence above; never widened into respondToRouteError.
export class WorkspaceConflictError extends Error {
  constructor() {
    super(WORKSPACE_CONFLICT_MESSAGE);
    this.name = "WorkspaceConflictError";
  }
}

const UNIQUE_VIOLATION = "23505";

function parseStoredWorkspace(value: unknown, context: { wardId: string; userId: string }): SandboxWorkspace {
  const parsed = sandboxWorkspaceSchema.safeParse(value);
  if (!parsed.success) {
    console.error("A stored calling sandbox did not match its schema", context);
    throw new Error("Your saved calling sandbox could not be read.");
  }
  return parsed.data;
}

export async function readWorkspace(
  wardId: string,
  userId: string,
  client: Client,
): Promise<SavedWorkspace | null> {
  const { data, error } = await client
    .from("calling_sandbox_workspaces")
    .select("document, version")
    .eq("ward_id", wardId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    console.error(`Could not read a calling sandbox — ${error.message}`, { wardId, userId });
    throw new Error(`Could not read your calling sandbox: ${error.message}`);
  }
  if (!data) return null;
  return { document: parseStoredWorkspace(data.document, { wardId, userId }), version: data.version };
}

// Returns the new version, and whether this save created the document (the route names its audit row by it).
export async function saveWorkspace(
  params: { wardId: string; userId: string; baseVersion: number; document: SandboxWorkspace },
  service: Client,
): Promise<{ version: number; created: boolean }> {
  const document = params.document as unknown as NonNullable<Json>;
  const context = { wardId: params.wardId, userId: params.userId, baseVersion: params.baseVersion };

  if (params.baseVersion === 0) {
    const { data, error } = await service
      .from("calling_sandbox_workspaces")
      .insert({ ward_id: params.wardId, user_id: params.userId, document, version: 1 })
      .select("version")
      .single();

    if (error) {
      if (error.code === UNIQUE_VIOLATION) throw new WorkspaceConflictError();
      console.error(`Could not create a calling sandbox — ${error.message}`, context);
      throw new Error(`Could not save your calling sandbox: ${error.message}`);
    }
    return { version: data.version, created: true };
  }

  const { data, error } = await service
    .from("calling_sandbox_workspaces")
    .update({ document, version: params.baseVersion + 1, updated_at: new Date().toISOString() })
    .eq("ward_id", params.wardId)
    .eq("user_id", params.userId)
    .eq("version", params.baseVersion)
    .select("version");

  if (error) {
    console.error(`Could not save a calling sandbox — ${error.message}`, context);
    throw new Error(`Could not save your calling sandbox: ${error.message}`);
  }
  // Zero rows: another window saved first (or nothing was ever saved at this version).
  if (!data || data.length === 0) throw new WorkspaceConflictError();
  return { version: data[0].version, created: false };
}

// ---------------------------------------------------------------------------
// SENT COPIES (D1, P3) — read by cs4's page and routes
// ---------------------------------------------------------------------------

// The sender is null once their account is deleted (on delete set null); the copy stays the receiver's.
export type ReceivedScenario = {
  id: string;
  label: string;
  senderUserId: string | null;
  senderName: string | null;
  senderFirstName: string | null;
  sentAt: string;
  scenario: SandboxScenario;
  customCallings: SandboxCalling[];
};

type SenderName = { name: string; firstName: string };

const RECEIVED_LIMIT = 50;

export async function listReceived(
  wardId: string,
  userId: string,
  client: Client,
): Promise<ReceivedScenario[]> {
  const { data, error } = await client
    .from("calling_sandbox_received")
    .select("id, label, sender_user_id, sent_at, scenario")
    .eq("ward_id", wardId)
    .eq("recipient_user_id", userId)
    .is("added_at", null)
    .is("dismissed_at", null)
    .order("sent_at", { ascending: false })
    .limit(RECEIVED_LIMIT);

  if (error) {
    console.error(`Could not list received calling scenarios — ${error.message}`, { wardId, userId });
    throw new Error(`Could not read the scenarios sent to you: ${error.message}`);
  }

  const senderIds = [...new Set(data.map((row) => row.sender_user_id).filter((id): id is string => id !== null))];
  const senderNames = await readSenderNames(senderIds, client);

  return data.flatMap((row) => {
    const payload = receivedPayloadSchema.safeParse(row.scenario);
    if (!payload.success) {
      console.error("A received calling scenario did not match its schema", { wardId, receivedId: row.id });
      return [];
    }
    const sender = row.sender_user_id ? senderNames.get(row.sender_user_id) : undefined;
    return [
      {
        id: row.id,
        label: row.label,
        senderUserId: row.sender_user_id,
        senderName: sender?.name ?? null,
        senderFirstName: sender?.firstName ?? null,
        sentAt: row.sent_at,
        scenario: payload.data.scenario,
        customCallings: payload.data.customCallings,
      },
    ];
  });
}

// users_ward_select admits bishopric peers, so the caller's own client resolves the names.
async function readSenderNames(ids: string[], client: Client): Promise<Map<string, SenderName>> {
  if (ids.length === 0) return new Map();

  const { data, error } = await client.from("users").select("id, first_name, last_name").in("id", ids);
  if (error) {
    console.error(`Could not read the senders of calling scenarios — ${error.message}`, { ids });
    throw new Error(`Could not read the scenarios sent to you: ${error.message}`);
  }
  return new Map(
    data.map((user) => [
      user.id,
      {
        name: `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim(),
        firstName: (user.first_name ?? "").trim(),
      },
    ]),
  );
}

export async function insertReceived(
  params: {
    wardId: string;
    senderUserId: string;
    recipientUserId: string;
    label: string;
    scenario: SandboxScenario;
    customCallings: SandboxCalling[];
  },
  service: Client,
): Promise<{ id: string }> {
  const payload = { scenario: params.scenario, customCallings: params.customCallings };
  const { data, error } = await service
    .from("calling_sandbox_received")
    .insert({
      ward_id: params.wardId,
      sender_user_id: params.senderUserId,
      recipient_user_id: params.recipientUserId,
      label: params.label,
      scenario: payload as unknown as NonNullable<Json>,
    })
    .select("id")
    .single();

  if (error) {
    console.error(`Could not send a calling scenario — ${error.message}`, {
      wardId: params.wardId,
      senderUserId: params.senderUserId,
      recipientUserId: params.recipientUserId,
    });
    throw new Error(`Could not send the scenario: ${error.message}`);
  }
  return { id: data.id };
}

export async function markReceived(
  params: { wardId: string; recipientUserId: string; id: string; action: "added" | "dismissed" },
  service: Client,
): Promise<void> {
  const stamp = new Date().toISOString();
  const change = params.action === "added" ? { added_at: stamp } : { dismissed_at: stamp };

  const { data, error } = await service
    .from("calling_sandbox_received")
    .update(change)
    .eq("id", params.id)
    .eq("ward_id", params.wardId)
    .eq("recipient_user_id", params.recipientUserId)
    .is("added_at", null)
    .is("dismissed_at", null)
    .select("id");

  if (error) {
    console.error(`Could not update a received calling scenario — ${error.message}`, {
      wardId: params.wardId,
      receivedId: params.id,
    });
    throw new Error(`Could not update the scenario: ${error.message}`);
  }
  if (!data || data.length === 0) {
    throw new InvalidInputError("This scenario was already added or dismissed.");
  }
}
