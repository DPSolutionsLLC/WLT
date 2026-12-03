import { NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit/writeAuditLog";
import { ForbiddenError } from "@/lib/auth/errors";
import { resolveRoleAccess } from "@/lib/auth/permissions";
import { readJsonBody, respondToRouteError } from "@/lib/auth/routeErrors";
import { requireSessionUser } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createServiceSupabaseClient } from "@/lib/supabase/service";
import { createGeneralLinkShareSchema } from "@/lib/validation/zoom";
import { canManageInvitees } from "@/lib/zoom/access";
import {
  GENERAL_LINK_SHARES_PAGE_SIZE,
  listGeneralLinkShares,
  readGeneralLinkStatus,
  recordGeneralLinkShare,
} from "@/lib/zoom/generalLink";
import { assertPickableMember } from "@/lib/zoom/invitees";

// WHO WAS SENT THE WARD'S GENERAL ZOOM LINK (ITER-071, D2, D3). The bishopric only. GET pages the
// list through the CALLER's client (RLS admits the bishopric alone) and carries no URL. POST records
// one hand-out with the first send button pressed; later presses PATCH the same row.

const offsetSchema = z.coerce
  .number({ error: "That page of shares isn't one this list has." })
  .int()
  .min(0)
  .max(100000);

export async function GET(request: Request) {
  const user = await requireSessionUser();

  try {
    const supabase = await createServerSupabaseClient();
    const roleAccess = await resolveRoleAccess(supabase, user.wardId, user.orgType);
    if (!canManageInvitees(user, roleAccess)) throw new ForbiddenError("zoom.manage_invitees");

    const offset = offsetSchema.parse(new URL(request.url).searchParams.get("offset") ?? 0);
    const status = await readGeneralLinkStatus(supabase);
    const page = await listGeneralLinkShares(supabase, {
      limit: GENERAL_LINK_SHARES_PAGE_SIZE,
      offset,
      currentLinkId: status?.id ?? null,
    });

    return NextResponse.json(page);
  } catch (error) {
    return respondToRouteError(error, {
      route: "GET /api/zoom/general-link/shares",
      fallbackMessage: "Could not read who was sent the general link. Please try again.",
      detail: { wardId: user.wardId, userId: user.id },
    });
  }
}

export async function POST(request: Request) {
  const user = await requireSessionUser();

  try {
    const supabase = await createServerSupabaseClient();
    const roleAccess = await resolveRoleAccess(supabase, user.wardId, user.orgType);
    if (!canManageInvitees(user, roleAccess)) throw new ForbiddenError("zoom.manage_invitees");

    const input = createGeneralLinkShareSchema.parse(await readJsonBody(request));
    const memberId = input.recipient.kind === "person" ? input.recipient.memberId : null;
    if (memberId) await assertPickableMember(supabase, memberId);

    const shareId = await recordGeneralLinkShare(
      {
        wardId: user.wardId,
        actorUserId: user.id,
        generalLinkId: input.generalLinkId,
        recipient: input.recipient,
        method: input.method,
      },
      createServiceSupabaseClient(),
    );

    await writeAuditLog(
      {
        wardId: user.wardId,
        userId: user.id,
        action: "zoom_general_link_shared",
        module: "zoom",
        detail: {
          shareId,
          generalLinkId: input.generalLinkId,
          recipientKind: input.recipient.kind,
          memberId,
          method: input.method,
        },
      },
      supabase,
    );

    return NextResponse.json({ shareId }, { status: 201 });
  } catch (error) {
    return respondToRouteError(error, {
      route: "POST /api/zoom/general-link/shares",
      fallbackMessage: "Could not record who was sent the link. Please try again.",
      detail: { wardId: user.wardId, userId: user.id },
    });
  }
}
