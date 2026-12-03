import { PoolLowBanner } from "@/app/(app)/zoom/PoolLowBanner";
import { ZoomTabs } from "@/app/(app)/zoom/ZoomTabs";
import { ContextualBackLink } from "@/components/layout/ContextualBackLink";
import { listBishopricUsers } from "@/lib/calendar/queries";
import { NotPermitted } from "@/components/ui/NotPermitted";
import { can, resolveRoleAccess } from "@/lib/auth/permissions";
import { emailConfiguration } from "@/lib/email/resend";
import { requireSessionUser } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createServiceSupabaseClient } from "@/lib/supabase/service";
import { readPageView } from "@/lib/users/userSettings";
import {
  canManageInvitees,
  canManageRegistrationQuestions,
  canManageRemoteLinks,
  canViewInvitees,
} from "@/lib/zoom/access";
import {
  GENERAL_LINK_SHARES_PAGE_SIZE,
  listGeneralLinkShares,
  readGeneralLinkStatus,
  readGeneralLinkEverSaved,
} from "@/lib/zoom/generalLink";
import { listInvitees } from "@/lib/zoom/invitees";
import { describePoolLevel, listPool } from "@/lib/zoom/joinLinkPool";
import { resolveSiteUrl } from "@/lib/program/queries";
import { readDeclineNotes } from "@/lib/zoom/registrationApprovals";
import { listQuestions } from "@/lib/zoom/registrationQuestions";
import { listRegistrations } from "@/lib/zoom/registrations";
import { readRegistrationSettings } from "@/lib/zoom/registrationSettings";
import { registrationPageUrl } from "@/lib/zoom/registrationTokens";
import { describeRemoteLinkRow } from "@/lib/zoom/remoteLinkRow";
import { listRemoteLinkAdminEntries, readOwnRemoteLinkState } from "@/lib/zoom/remoteLinks";
import { initialZoomTab, parseZoomView, visibleZoomTabs } from "@/lib/zoom/zoomView";

// Zoom — each leader's stream remote control (ITER-051, plans/zoom-remote-links.md).
//
// The reader's own state is read through THEIR client, so migration 094's holder-only policy
// decides it. The bishopric's tab is read through the service role AFTER canManageRemoteLinks(),
// and selects no link: status only (D3). The join-link pool (ITER-053) is read through the
// reader's own client, whose column grant leaves out `join_url` — so no URL can reach this page.
//
// can() rather than assertCan(): a ForbiddenError escaping a Server Component is a 500 whose
// message Next.js strips in production.

type ZoomPageProps = {
  // A Promise in Next 16.
  searchParams: Promise<{ from?: string; remote?: string }>;
};

export default async function ZoomPage({ searchParams }: ZoomPageProps) {
  const user = await requireSessionUser();
  const supabase = await createServerSupabaseClient();
  const roleAccess = await resolveRoleAccess(supabase, user.wardId, user.orgType);

  if (!can(user, "zoom.view", roleAccess)) {
    return <NotPermitted detail="Zoom is available to the bishopric, the ward clerk and the executive secretary." />;
  }

  const params = await searchParams;
  const ownState = await readOwnRemoteLinkState(supabase, user);

  const managesRemoteLinks = canManageRemoteLinks(user, roleAccess);
  const managesInvitees = canManageInvitees(user, roleAccess);

  const linkRows = managesRemoteLinks
    ? (await listRemoteLinkAdminEntries(user.wardId, createServiceSupabaseClient())).map(
        describeRemoteLinkRow,
      )
    : null;

  const viewsInvitees = canViewInvitees(user, roleAccess);

  // The ward's general link (ITER-071, migration 109) is the bishopric's alone, read through their own
  // client, whose column grant leaves out `join_url` — the status and the shares, never the URL.
  const [pool, invitees, wardName, registrations, registrationSettings, questions, bishopric, generalLink] =
    await Promise.all([
      managesInvitees ? listPool(supabase) : Promise.resolve(null),
      viewsInvitees ? listInvitees(supabase) : Promise.resolve(null),
      managesInvitees ? readWardName(user.wardId, supabase) : Promise.resolve(null),
      viewsInvitees ? listRegistrations(user.wardId, supabase) : Promise.resolve(null),
      viewsInvitees ? readRegistrationSettings(user.wardId, supabase) : Promise.resolve(null),
      viewsInvitees ? listQuestions(user.wardId, supabase) : Promise.resolve(null),
      viewsInvitees ? listBishopricUsers(user.wardId, supabase) : Promise.resolve(null),
      managesInvitees ? readGeneralLinkData(supabase) : Promise.resolve(null),
    ]);

  // The private decline notes (migration 098): no signed-in client can select the column, so the
  // bishopric's are read with the service role AFTER canManageInvitees(). Never for anybody else.
  const declineNotes =
    managesInvitees && registrations
      ? await readDeclineNotes(
          user.wardId,
          registrations
            .filter((registration) => registration.status === "declined")
            .map((registration) => registration.id),
          createServiceSupabaseClient(),
        )
      : {};

  // The public sign-ups (ITER-052), read through the reader's own client: migration 096's policy
  // admits the same three callings as the Invitees tab, and no status token is ever selected.
  const siteUrl = resolveSiteUrl();
  const signUps =
    registrations && questions
      ? {
          registrations,
          settings: registrationSettings,
          registrationUrl: registrationSettings
            ? registrationPageUrl(siteUrl, registrationSettings.slug)
            : null,
          siteIsTemporary: siteUrl !== null && new URL(siteUrl).hostname.endsWith(".vercel.app"),
          emailConfigured: emailConfiguration().configured,
          questions,
          canManageQuestions: canManageRegistrationQuestions(user, roleAccess),
          bishopric: (bishopric ?? []).map((member) => ({
            userId: member.id,
            name: [member.firstName, member.lastName].filter(Boolean).join(" "),
          })),
          declineNotes,
        }
      : null;

  const visibleTabs = visibleZoomTabs({
    canViewInvitees: viewsInvitees,
    canManageInvitees: managesInvitees,
    canManageRemoteLinks: managesRemoteLinks,
  });
  const initialView = parseZoomView(await readPageView(user.id, "zoom", supabase));

  return (
    <div className="flex flex-col gap-6">
      <ContextualBackLink from={params.from} />

      <div className="min-w-0">
        <h1 className="text-xl font-semibold text-foreground">Zoom</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Your remote control for the sacrament meeting stream.
        </p>
      </div>

      {pool ? <PoolLowBanner level={describePoolLevel(pool.freeCount)} /> : null}

      <ZoomTabs
        ownState={ownState}
        linkWentAway={params.remote === "none"}
        linkRows={linkRows}
        pool={pool}
        invitees={invitees}
        generalLink={generalLink}
        signUps={signUps}
        canManageInvitees={managesInvitees}
        user={user}
        wardName={wardName}
        visibleTabs={visibleTabs}
        initialTab={initialZoomTab(initialView.tab, visibleTabs)}
        initialCollapsed={initialView.collapsed}
      />
    </div>
  );
}

// The ward's name for the hand-out message ("watch Buffalo Ward sacrament meeting"). A failure is
// logged and the message says "our sacrament meeting" instead — one phrase of courtesy text must not
// take the page down (the dashboard's readWardName() precedent).
async function readWardName(
  wardId: string,
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
): Promise<string | null> {
  const { data, error } = await supabase.from("wards").select("name").eq("id", wardId).maybeSingle();

  if (error) {
    console.error("Could not read the ward name for the Zoom page", { wardId, error: error.message });
    return null;
  }

  return data?.name ?? null;
}

async function readGeneralLinkData(supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>) {
  const [status, hasEverSaved] = await Promise.all([
    readGeneralLinkStatus(supabase),
    readGeneralLinkEverSaved(supabase),
  ]);
  const page = await listGeneralLinkShares(supabase, {
    limit: GENERAL_LINK_SHARES_PAGE_SIZE,
    offset: 0,
    currentLinkId: status?.id ?? null,
  });
  return { status, hasEverSaved, shares: page.shares, hasMore: page.hasMore };
}
