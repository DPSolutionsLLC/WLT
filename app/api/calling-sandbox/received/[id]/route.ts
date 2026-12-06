import { NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit/writeAuditLog";
import { ForbiddenError, InvalidInputError } from "@/lib/auth/errors";
import { resolveRoleAccess } from "@/lib/auth/permissions";
import { readJsonBody, respondToRouteError } from "@/lib/auth/routeErrors";
import { requireSessionUser } from "@/lib/auth/session";
import { canUseCallingSandbox } from "@/lib/callings/sandbox/access";
import { markReceived } from "@/lib/callings/sandbox/store";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createServiceSupabaseClient } from "@/lib/supabase/service";
import { receivedActionSchema } from "@/lib/validation/callingSandbox";

// MARK A RECEIVED CALLING SCENARIO ADDED OR DISMISSED (ITER-060 cs4). Only its recipient can: the
// update is scoped to the caller as recipient, so somebody else's id changes zero rows and answers the
// same sentence as one already decided — nothing says whose it was.
//
// ORDER ON ADD: the browser saves the copy into its own workspace FIRST and marks it added only after
// that save succeeded, so a scenario is never marked added without being kept.

const idSchema = z.uuid("That scenario could not be found.");

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireSessionUser();
  const { id: rawId } = await params;

  try {
    const supabase = await createServerSupabaseClient();
    const roleAccess = await resolveRoleAccess(supabase, user.wardId, user.orgType);
    if (!canUseCallingSandbox(user, roleAccess)) throw new ForbiddenError("calling_sandbox.use");

    const parsedId = idSchema.safeParse(rawId);
    if (!parsedId.success) throw new InvalidInputError("That scenario could not be found.");
    const input = receivedActionSchema.parse(await readJsonBody(request));

    await markReceived(
      { wardId: user.wardId, recipientUserId: user.id, id: parsedId.data, action: input.action },
      createServiceSupabaseClient(),
    );

    await writeAuditLog(
      {
        wardId: user.wardId,
        userId: user.id,
        action: input.action === "added" ? "calling_sandbox_scenario_added" : "calling_sandbox_scenario_dismissed",
        module: "calling_sandbox",
        detail: { receivedId: parsedId.data },
      },
      supabase,
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    return respondToRouteError(error, {
      route: "PATCH /api/calling-sandbox/received/[id]",
      fallbackMessage: "Could not update the scenario. Please try again.",
      detail: { wardId: user.wardId, userId: user.id, receivedId: rawId },
    });
  }
}
