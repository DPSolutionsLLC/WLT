import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/audit/writeAuditLog";
import { ForbiddenError, InvalidInputError } from "@/lib/auth/errors";
import { resolveRoleAccess } from "@/lib/auth/permissions";
import { readJsonBody, respondToRouteError } from "@/lib/auth/routeErrors";
import { requireSessionUser } from "@/lib/auth/session";
import { canUseCallingSandbox } from "@/lib/callings/sandbox/access";
import { insertReceived } from "@/lib/callings/sandbox/store";
import { scenarioForSending } from "@/lib/callings/sandbox/workspaceActions";
import { emitNotification } from "@/lib/notifications/emitNotification";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createServiceSupabaseClient } from "@/lib/supabase/service";
import { NOT_A_SANDBOX_RECIPIENT, sendScenarioSchema } from "@/lib/validation/callingSandbox";
import { assertAssignableBishopricMember } from "@/lib/visits/assignmentChecks";

// SEND A COPY OF A CALLING SANDBOX SCENARIO (ITER-060 cs4, D1, P3). The recipient gets their own copy
// in calling_sandbox_received; nothing is written into their workspace, which their open page autosaves.
//
// The recipient is a SUBJECT column from a request body (CLAUDE.md §7), so it must hold a serving
// bishopric calling in this ward. The NOTIFICATION AND THE AUDIT ROW NAME NOBODY AND NO CALLING:
// calling deliberations are confidential, and each would be a second copy of one.

export async function POST(request: Request) {
  const user = await requireSessionUser();

  try {
    const supabase = await createServerSupabaseClient();
    const roleAccess = await resolveRoleAccess(supabase, user.wardId, user.orgType);
    if (!canUseCallingSandbox(user, roleAccess)) throw new ForbiddenError("calling_sandbox.use");

    const input = sendScenarioSchema.parse(await readJsonBody(request));
    if (input.recipientUserId === user.id) throw new InvalidInputError(NOT_A_SANDBOX_RECIPIENT);
    await assertAssignableBishopricMember(user.wardId, input.recipientUserId, supabase, NOT_A_SANDBOX_RECIPIENT);

    const copy = scenarioForSending(input.scenario, input.scenario.label, input.customCallings);
    const { id } = await insertReceived(
      {
        wardId: user.wardId,
        senderUserId: user.id,
        recipientUserId: input.recipientUserId,
        label: copy.scenario.label,
        scenario: copy.scenario,
        customCallings: copy.customCallings,
      },
      createServiceSupabaseClient(),
    );

    const senderName = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || "A bishopric member";
    await emitNotification({
      wardId: user.wardId,
      triggerKey: "calling_sandbox_scenario_received",
      title: "A calling scenario was sent to you",
      body: `${senderName} sent you a scenario in the Calling sandbox.`,
      recipientUserIds: [input.recipientUserId],
    });

    await writeAuditLog(
      {
        wardId: user.wardId,
        userId: user.id,
        action: "calling_sandbox_scenario_sent",
        module: "calling_sandbox",
        detail: {
          receivedId: id,
          recipientUserId: input.recipientUserId,
          eventCount: copy.scenario.history.length,
        },
      },
      supabase,
    );

    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    return respondToRouteError(error, {
      route: "POST /api/calling-sandbox/sent",
      fallbackMessage: "Could not send the scenario. Please try again.",
      detail: { wardId: user.wardId, userId: user.id },
    });
  }
}
