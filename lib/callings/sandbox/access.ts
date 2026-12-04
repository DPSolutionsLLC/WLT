import { can, type RoleAccess } from "@/lib/auth/permissions";
import { isBishopricRole } from "@/lib/visits/visitOwnership";
import type { SessionUser } from "@/types/domain";

// WHO MAY USE THE CALLING SANDBOX (ITER-060): the permission AND a bishopric calling, the shape of
// canAssignVisits(). A super admin holds every permission through can()'s bypass, so the calling
// check is what keeps the sandbox with the bishop and counselors of THIS ward. Neither table has a
// write policy (migration 110), so the routes behind this are the write boundary.
export function canUseCallingSandbox(user: SessionUser, roleAccess: RoleAccess): boolean {
  return can(user, "calling_sandbox.use", roleAccess) && isBishopricRole(user.role);
}
