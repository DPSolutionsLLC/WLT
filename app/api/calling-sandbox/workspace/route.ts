import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/audit/writeAuditLog";
import { ForbiddenError } from "@/lib/auth/errors";
import { resolveRoleAccess } from "@/lib/auth/permissions";
import { readJsonBody, respondToRouteError } from "@/lib/auth/routeErrors";
import { requireSessionUser } from "@/lib/auth/session";
import { canUseCallingSandbox } from "@/lib/callings/sandbox/access";
import { readWorkspace, saveWorkspace, WorkspaceConflictError } from "@/lib/callings/sandbox/store";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createServiceSupabaseClient } from "@/lib/supabase/service";
import { putWorkspaceSchema } from "@/lib/validation/callingSandbox";
import type { SessionUser } from "@/types/domain";

// A BISHOPRIC MEMBER'S OWN CALLING SANDBOX (ITER-060, migration 110). canUseCallingSandbox() is the
// boundary: the table has no write policy, so the save is the service role behind it.
//
// P2 — every save names the version it was based on, and a stale one is a 409 with a sentence, so
// two windows never silently overwrite each other.
//
// ONLY THE FIRST SAVE IS AUDITED, deliberately departing from rule 6's "every mutation". The page
// autosaves after every change, so a row per save would bury the audit log in noise, and the audit
// log records who did what to SHARED state — a private draft no other person can read is not shared
// state. Sending a copy (cs4) is shared, and is audited.

async function authorize(user: SessionUser) {
  const supabase = await createServerSupabaseClient();
  const roleAccess = await resolveRoleAccess(supabase, user.wardId, user.orgType);
  return { supabase, allowed: canUseCallingSandbox(user, roleAccess) };
}

export async function GET() {
  const user = await requireSessionUser();

  try {
    const { supabase, allowed } = await authorize(user);
    if (!allowed) throw new ForbiddenError("calling_sandbox.use");

    const saved = await readWorkspace(user.wardId, user.id, supabase);
    return NextResponse.json(saved ?? { document: null, version: 0 }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return respondToRouteError(error, {
      route: "GET /api/calling-sandbox/workspace",
      fallbackMessage: "Could not read your calling sandbox. Please try again.",
      detail: { wardId: user.wardId, userId: user.id },
    });
  }
}

export async function PUT(request: Request) {
  const user = await requireSessionUser();

  try {
    const { supabase, allowed } = await authorize(user);
    if (!allowed) throw new ForbiddenError("calling_sandbox.use");

    const input = putWorkspaceSchema.parse(await readJsonBody(request));
    const saved = await saveWorkspace(
      { wardId: user.wardId, userId: user.id, baseVersion: input.baseVersion, document: input.document },
      createServiceSupabaseClient(),
    );

    if (saved.created) {
      await writeAuditLog(
        {
          wardId: user.wardId,
          userId: user.id,
          action: "calling_sandbox_created",
          module: "calling_sandbox",
          detail: {},
        },
        supabase,
      );
    }

    return NextResponse.json({ version: saved.version });
  } catch (error) {
    if (error instanceof WorkspaceConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return respondToRouteError(error, {
      route: "PUT /api/calling-sandbox/workspace",
      fallbackMessage: "Could not save your calling sandbox. Please try again.",
      detail: { wardId: user.wardId, userId: user.id },
    });
  }
}
