import { CallingSandboxScreen } from "@/app/(app)/calling-sandbox/CallingSandboxScreen";
import { NotPermitted } from "@/components/ui/NotPermitted";
import { resolveRoleAccess } from "@/lib/auth/permissions";
import { requireSessionUser } from "@/lib/auth/session";
import { canUseCallingSandbox } from "@/lib/callings/sandbox/access";
import { loadBaselineForWard } from "@/lib/callings/sandbox/loadBaseline";
import { parseCallingSandboxView } from "@/lib/callings/sandbox/sandboxView";
import { listBishopricUsers } from "@/lib/calendar/queries";
import { listReceived, readWorkspace } from "@/lib/callings/sandbox/store";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { readPageView } from "@/lib/users/userSettings";
import { wardDateOnly } from "@/lib/ward/wardDate";
import { readWardTimezone } from "@/lib/ward/wardTimezone";

// The bishopric's private calling sandbox (ITER-060, plans/calling-sandbox.md).
//
// Everything is read through the reader's own client, so migration 110's owner-only policy decides
// what reaches this page. can()-style refusal rather than assertCan(): a ForbiddenError escaping a
// Server Component is a 500 whose message Next.js strips in production.
//
// "Today" is the ward's date (rule 12): it measures how long somebody has held a calling.

export default async function CallingSandboxPage() {
  const user = await requireSessionUser();
  const supabase = await createServerSupabaseClient();
  const roleAccess = await resolveRoleAccess(supabase, user.wardId, user.orgType);

  if (!canUseCallingSandbox(user, roleAccess)) {
    return <NotPermitted detail="The calling sandbox is for the bishop and his counselors." />;
  }

  const wardTimezone = await readWardTimezone(user.wardId, supabase);
  const today = wardDateOnly(new Date(), wardTimezone);

  const [saved, baseline, storedView, received, bishopric] = await Promise.all([
    readWorkspace(user.wardId, user.id, supabase),
    loadBaselineForWard(user.wardId, supabase, today),
    readPageView(user.id, "calling_sandbox", supabase),
    listReceived(user.wardId, user.id, supabase),
    listBishopricUsers(user.wardId, supabase),
  ]);
  const recipients = bishopric
    .filter((member) => member.id !== user.id)
    .map((member) => ({ id: member.id, name: `${member.firstName} ${member.lastName}`.trim() }));

  return (
    <CallingSandboxScreen
      baseline={baseline}
      initialWorkspace={saved ?? { document: null, version: 0 }}
      received={received}
      initialView={parseCallingSandboxView(storedView)}
      wardTimezone={wardTimezone}
      currentUserId={user.id}
      recipients={recipients}
    />
  );
}
