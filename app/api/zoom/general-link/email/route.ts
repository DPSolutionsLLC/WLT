import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/audit/writeAuditLog";
import { ForbiddenError, InvalidInputError } from "@/lib/auth/errors";
import { resolveRoleAccess } from "@/lib/auth/permissions";
import { readJsonBody, respondToRouteError } from "@/lib/auth/routeErrors";
import { requireSessionUser } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createServiceSupabaseClient } from "@/lib/supabase/service";
import { emailGeneralLinkSchema, type GeneralLinkRecipient } from "@/lib/validation/zoom";
import { canManageInvitees } from "@/lib/zoom/access";
import { addShareMethod, readGeneralLinkUrlById, recordGeneralLinkShare } from "@/lib/zoom/generalLink";
import { buildGeneralLinkEmail } from "@/lib/zoom/generalLinkMessage";
import { assertPickableMember } from "@/lib/zoom/invitees";
import { JOIN_LINK_EMAIL_NOT_CONFIGURED, sendJoinLinkEmail } from "@/lib/zoom/joinLinkEmail";

// POST — email the ward's general Zoom link (ITER-071).
//
// The bishopric only. The browser sends the VERSION it was shown, never the URL; the server reads
// that version with the service role, so the person gets exactly what the window showed (A4). The
// typed address is used once and never stored, logged or audited (A5). The share is recorded only
// after the send succeeds, and a record failure after a send still answers 200: the person got the
// email, and saying otherwise would be untrue.

const LINK_CHANGED =
  "That link has been changed since you opened this window. Close it and start again.";

async function readWardName(
  wardId: string,
  service: ReturnType<typeof createServiceSupabaseClient>,
): Promise<string | null> {
  const { data, error } = await service.from("wards").select("name").eq("id", wardId).maybeSingle();
  if (error) {
    console.error(`Could not read the ward name for a general Zoom link email — ${error.message}`, { wardId });
    throw new Error(`Could not read the ward name: ${error.message}`);
  }
  return data?.name ?? null;
}

function emailNames(recipient: GeneralLinkRecipient): { displayName: string | null; eventName: string | null } {
  if (recipient.kind === "person") return { displayName: recipient.displayName, eventName: null };
  if (recipient.kind === "event") return { displayName: null, eventName: recipient.eventName };
  return { displayName: null, eventName: null };
}

export async function POST(request: Request) {
  const user = await requireSessionUser();

  try {
    const supabase = await createServerSupabaseClient();
    const roleAccess = await resolveRoleAccess(supabase, user.wardId, user.orgType);
    if (!canManageInvitees(user, roleAccess)) throw new ForbiddenError("zoom.manage_invitees");

    const input = emailGeneralLinkSchema.parse(await readJsonBody(request));
    const memberId = input.recipient.kind === "person" ? input.recipient.memberId : null;
    if (memberId) await assertPickableMember(supabase, memberId);

    const service = createServiceSupabaseClient();
    const url = await readGeneralLinkUrlById(
      { wardId: user.wardId, generalLinkId: input.generalLinkId },
      service,
    );
    if (!url) throw new InvalidInputError(LINK_CHANGED);

    const wardName = await readWardName(user.wardId, service);
    const result = await sendJoinLinkEmail({
      logContext: { generalLinkId: input.generalLinkId, ...(input.shareId ? { shareId: input.shareId } : {}) },
      to: input.to,
      email: buildGeneralLinkEmail({ ...emailNames(input.recipient), wardName, url }),
    });

    if (result.status === "not_configured") {
      return NextResponse.json({ error: JOIN_LINK_EMAIL_NOT_CONFIGURED }, { status: 409 });
    }
    if (result.status === "failed") {
      return NextResponse.json(
        { error: "The email could not be sent. Please try again, or use Text it." },
        { status: 502 },
      );
    }

    let shareId: string;
    try {
      const added = input.shareId
        ? await addShareMethod({ wardId: user.wardId, shareId: input.shareId, method: "email" }, service)
        : false;
      shareId =
        added && input.shareId
          ? input.shareId
          : await recordGeneralLinkShare(
              {
                wardId: user.wardId,
                actorUserId: user.id,
                generalLinkId: input.generalLinkId,
                recipient: input.recipient,
                method: "email",
              },
              service,
            );
    } catch (error) {
      console.error("A general Zoom link email was sent but could not be recorded", {
        wardId: user.wardId,
        generalLinkId: input.generalLinkId,
        reason: error instanceof Error ? error.message : String(error),
      });
      return NextResponse.json({ shareId: null, warning: "The email was sent, but it could not be recorded." });
    }

    await writeAuditLog(
      {
        wardId: user.wardId,
        userId: user.id,
        action: "zoom_general_link_emailed",
        module: "zoom",
        detail: { shareId, generalLinkId: input.generalLinkId },
      },
      supabase,
    );

    return NextResponse.json({ shareId });
  } catch (error) {
    return respondToRouteError(error, {
      route: "POST /api/zoom/general-link/email",
      fallbackMessage: "Could not email the general Zoom link. Please try again.",
      detail: { wardId: user.wardId, userId: user.id },
    });
  }
}
