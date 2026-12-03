import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/audit/writeAuditLog";
import { displayName } from "@/lib/auth/adminUsers";
import { ForbiddenError } from "@/lib/auth/errors";
import { resolveRoleAccess } from "@/lib/auth/permissions";
import { readJsonBody, respondToRouteError } from "@/lib/auth/routeErrors";
import { requireSessionUser } from "@/lib/auth/session";
import { notifyOtherBishopric } from "@/lib/notifications/notifyOtherBishopric";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createServiceSupabaseClient } from "@/lib/supabase/service";
import { setGeneralLinkSchema } from "@/lib/validation/zoom";
import { canManageInvitees } from "@/lib/zoom/access";
import {
  clearGeneralLink,
  readCurrentGeneralLinkUrl,
  readGeneralLinkStatus,
  setGeneralLink,
} from "@/lib/zoom/generalLink";
import type { SessionUser } from "@/types/domain";

// THE WARD'S GENERAL ZOOM LINK (ITER-071, migration 109). The bishopric only: canManageInvitees() is
// the boundary, because neither table has a write policy and no signed-in client may select the URL.
// The URL is in GET's response because a leader is about to send it; it never enters an audit row.
// Saving, changing or turning it off notifies the other two (D4).

const NO_LINK = "No general link is saved yet.";

async function authorize(user: SessionUser) {
  const supabase = await createServerSupabaseClient();
  const roleAccess = await resolveRoleAccess(supabase, user.wardId, user.orgType);
  return { user, supabase, allowed: canManageInvitees(user, roleAccess) };
}

export async function GET() {
  const user = await requireSessionUser();

  try {
    const { allowed } = await authorize(user);
    if (!allowed) throw new ForbiddenError("zoom.manage_invitees");

    const current = await readCurrentGeneralLinkUrl(user.wardId, createServiceSupabaseClient());
    if (!current) return NextResponse.json({ error: NO_LINK }, { status: 404 });

    return NextResponse.json(current, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return respondToRouteError(error, {
      route: "GET /api/zoom/general-link",
      fallbackMessage: "Could not read the general Zoom link. Please try again.",
      detail: { wardId: user.wardId, userId: user.id },
    });
  }
}

export async function PUT(request: Request) {
  const user = await requireSessionUser();

  try {
    const { supabase, allowed } = await authorize(user);
    if (!allowed) throw new ForbiddenError("zoom.manage_invitees");

    const input = setGeneralLinkSchema.parse(await readJsonBody(request));
    const saved = await setGeneralLink(
      { wardId: user.wardId, actorUserId: user.id, url: input.url },
      createServiceSupabaseClient(),
    );

    if (saved.changed) {
      await writeAuditLog(
        {
          wardId: user.wardId,
          userId: user.id,
          action: "zoom_general_link_saved",
          module: "zoom",
          detail: { generalLinkId: saved.id, replacedPrevious: saved.replacedPrevious },
        },
        supabase,
      );
      await notifyOtherBishopric({
        wardId: user.wardId,
        actingUserId: user.id,
        title: "Zoom general link changed",
        description: `${displayName(user)} saved a new general Zoom link for the ward.`,
      });
    }

    const status = await readGeneralLinkStatus(supabase);
    return NextResponse.json({ status });
  } catch (error) {
    return respondToRouteError(error, {
      route: "PUT /api/zoom/general-link",
      fallbackMessage: "Could not save the general Zoom link. Please try again.",
      detail: { wardId: user.wardId, userId: user.id },
    });
  }
}

export async function DELETE() {
  const user = await requireSessionUser();

  try {
    const { supabase, allowed } = await authorize(user);
    if (!allowed) throw new ForbiddenError("zoom.manage_invitees");

    const cleared = await clearGeneralLink(
      { wardId: user.wardId, actorUserId: user.id },
      createServiceSupabaseClient(),
    );
    if (!cleared) return NextResponse.json({ error: NO_LINK }, { status: 404 });

    await writeAuditLog(
      {
        wardId: user.wardId,
        userId: user.id,
        action: "zoom_general_link_turned_off",
        module: "zoom",
        detail: {},
      },
      supabase,
    );
    await notifyOtherBishopric({
      wardId: user.wardId,
      actingUserId: user.id,
      title: "Zoom general link changed",
      description: `${displayName(user)} turned off the general Zoom link.`,
    });

    return NextResponse.json({ status: null });
  } catch (error) {
    return respondToRouteError(error, {
      route: "DELETE /api/zoom/general-link",
      fallbackMessage: "Could not turn off the general Zoom link. Please try again.",
      detail: { wardId: user.wardId, userId: user.id },
    });
  }
}
