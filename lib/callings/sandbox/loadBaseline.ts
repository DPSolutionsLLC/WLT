import type { SupabaseClient } from "@supabase/supabase-js";
import type { SandboxBaseline } from "@/lib/callings/sandbox/types";
import type { Database } from "@/types/database";

// THE SANDBOX'S STARTING WARD (ITER-060). Reads the ward's active members and their LCR callings
// text and builds the baseline (lib/callings/sandbox/baseline.ts).
//
// cs1 ships the signature only, so the page, the gate and the release bounce can be tested end to
// end; slice cs2 fills it in (paged member read + the pure baseline). Until then the ward is empty.
export async function loadBaselineForWard(
  _wardId: string,
  _client: SupabaseClient<Database>,
  _today: string,
): Promise<SandboxBaseline> {
  return { callings: [], members: [], unknownTitleCount: 0 };
}
