import { CallingSandboxScreen } from "@/app/(app)/calling-sandbox/CallingSandboxScreen";
import { NotPermitted } from "@/components/ui/NotPermitted";
import { resolveRoleAccess } from "@/lib/auth/permissions";
import { requireSessionUser } from "@/lib/auth/session";
import { canUseCallingSandbox } from "@/lib/callings/sandbox/access";
import { loadBaselineForWard } from "@/lib/callings/sandbox/loadBaseline";
import { parseCallingSandboxView } from "@/lib/callings/sandbox/sandboxView";
import { readWorkspace, type ReceivedScenario } from "@/lib/callings/sandbox/store";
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

  // Sent copies arrive in slice cs4.
  const received: ReceivedScenario[] = [];
  const [saved, baseline, storedView] = await Promise.all([
    readWorkspace(user.wardId, user.id, supabase),
    loadBaselineForWard(user.wardId, supabase, today),
    readPageView(user.id, "calling_sandbox", supabase),
  ]);

  return (
    <CallingSandboxScreen
      baseline={baseline}
      initialWorkspace={saved ?? { document: null, version: 0 }}
      received={received}
      initialView={parseCallingSandboxView(storedView)}
      wardTimezone={wardTimezone}
      currentUserId={user.id}
    />
  );
}
