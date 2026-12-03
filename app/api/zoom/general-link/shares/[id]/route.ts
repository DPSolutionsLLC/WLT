import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/audit/writeAuditLog";
import { ForbiddenError } from "@/lib/auth/errors";
import { resolveRoleAccess } from "@/lib/auth/permissions";
import { readJsonBody, respondToRouteError } from "@/lib/auth/routeErrors";
import { requireSessionUser } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createServiceSupabaseClient } from "@/lib/supabase/service";
import { generalLinkShareIdSchema, updateGeneralLinkShareSchema } from "@/lib/validation/zoom";
import { canManageInvitees } from "@/lib/zoom/access";
import { addShareMethod, correctShareRecipient } from "@/lib/zoom/generalLink";
import { assertPickableMember } from "@/lib/zoom/invitees";

// ONE GENERAL-LINK SHARE (ITER-071). A PATCH either adds a send button pressed (D3) or corrects who
// it was for (D2) — never both. A correction is audited by field NAME only. There is no DELETE: a
// share is never removed.

type RouteContext = { params: Promise<{ id: string }> };

const NOT_FOUND = "That share isn't on this ward's list.";

export async function PATCH(request: Request, { params }: RouteContext) {
  const user = await requireSessionUser();

  try {
    const supabase = await createServerSupabaseClient();
    const roleAccess = await resolveRoleAccess(supabase, user.wardId, user.orgType);
    if (!canManageInvitees(user, roleAccess)) throw new ForbiddenError("zoom.manage_invitees");

    const shareId = generalLinkShareIdSchema.parse((await params).id);
    const input = updateGeneralLinkShareSchema.parse(await readJsonBody(request));
    const service = createServiceSupabaseClient();

    if ("addMethod" in input) {
      const found = await addShareMethod(
        { wardId: user.wardId, shareId, method: input.addMethod },
        service,
      );
      if (!found) return NextResponse.json({ error: NOT_FOUND }, { status: 404 });

      await writeAuditLog(
        {
          wardId: user.wardId,
          userId: user.id,
          action: "zoom_general_link_share_method_added",
          module: "zoom",
          detail: { shareId, method: input.addMethod },
        },
        supabase,
      );
      return NextResponse.json({ shareId });
    }

    const memberId = input.recipient.kind === "person" ? input.recipient.memberId : null;
    if (memberId) await assertPickableMember(supabase, memberId);

    const result = await correctShareRecipient(
      { wardId: user.wardId, shareId, actorUserId: user.id, recipient: input.recipient },
      service,
    );
    if (!result) return NextResponse.json({ error: NOT_FOUND }, { status: 404 });

    if (result.changedFields.length > 0) {
      await writeAuditLog(
        {
          wardId: user.wardId,
          userId: user.id,
          action: "zoom_general_link_share_corrected",
          module: "zoom",
          detail: { shareId, changedFields: result.changedFields },
        },
        supabase,
      );
    }
    return NextResponse.json({ shareId, changedFields: result.changedFields });
  } catch (error) {
    return respondToRouteError(error, {
      route: "PATCH /api/zoom/general-link/shares/[id]",
      fallbackMessage: "Could not save the share. Please try again.",
      detail: { wardId: user.wardId, userId: user.id },
    });
  }
}
