import type { SupabaseClient } from "@supabase/supabase-js";
import { buildBaseline, type RosterRow } from "@/lib/callings/sandbox/baseline";
import type { SandboxBaseline, SandboxGender } from "@/lib/callings/sandbox/types";
import type { Database } from "@/types/database";

// THE SANDBOX'S STARTING WARD (ITER-060). Reads the ward's ACTIVE members and their LCR callings
// text, then builds the baseline (lib/callings/sandbox/baseline.ts). Reading `members.callings`
// here grants nothing: the sandbox is a planning tool and never writes a calling.
//
// Read in pages: PostgREST stops at `max_rows` (1000) without an error, and a ward cut short would
// silently lose every member past the cut.
const PAGE_SIZE = 1000;
const ROSTER_COLUMNS = "id, first_name, last_name, gender, category, callings";

type MemberRow = {
  id: string;
  first_name: string;
  last_name: string;
  gender: string | null;
  category: string | null;
  callings: string | null;
};

function toSandboxGender(gender: string | null): SandboxGender | null {
  return gender === "male" || gender === "female" ? gender : null;
}

function toRosterRow(row: MemberRow): RosterRow {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    gender: toSandboxGender(row.gender),
    category: row.category,
    callings: row.callings,
  };
}

export async function loadBaselineForWard(
  wardId: string,
  client: SupabaseClient<Database>,
  today: string,
): Promise<SandboxBaseline> {
  const rows: MemberRow[] = [];

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await client
      .from("members")
      .select(ROSTER_COLUMNS)
      .eq("ward_id", wardId)
      .eq("status", "active")
      .order("id")
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      console.error(`Could not read the ward list for the calling sandbox — ${error.message}`, { wardId });
      throw new Error(`Could not read the ward list for the calling sandbox: ${error.message}`);
    }

    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
  }

  return buildBaseline({ members: rows.map(toRosterRow), today });
}
