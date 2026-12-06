import type { SupabaseClient } from "@supabase/supabase-js";
import { buildBaseline, type FormerRosterRow, type RosterRow } from "@/lib/callings/sandbox/baseline";
import type { SandboxBaseline, SandboxGender } from "@/lib/callings/sandbox/types";
import type { Database } from "@/types/database";

// THE SANDBOX'S STARTING WARD (ITER-060). Reads the ward's ACTIVE members and their LCR callings
// text, then builds the baseline (lib/callings/sandbox/baseline.ts). Reading `members.callings`
// here grants nothing: the sandbox is a planning tool and never writes a calling.
//
// Members who are no longer active are read by NAME ONLY, so a saved move naming somebody who has
// since moved out still shows who it was (decided walking scenario 110).
//
// Read in pages: PostgREST stops at `max_rows` (1000) without an error, and a ward cut short would
// silently lose every member past the cut.
const PAGE_SIZE = 1000;
const ROSTER_COLUMNS = "id, first_name, last_name, gender, category, callings";
const FORMER_COLUMNS = "id, first_name, last_name";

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

async function readActiveMembers(wardId: string, client: SupabaseClient<Database>): Promise<MemberRow[]> {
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
  return rows;
}

async function readFormerMembers(wardId: string, client: SupabaseClient<Database>): Promise<FormerRosterRow[]> {
  const rows: FormerRosterRow[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await client
      .from("members")
      .select(FORMER_COLUMNS)
      .eq("ward_id", wardId)
      .neq("status", "active")
      .order("id")
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      console.error(`Could not read former members for the calling sandbox — ${error.message}`, { wardId });
      throw new Error(`Could not read former members for the calling sandbox: ${error.message}`);
    }

    rows.push(...data.map((row) => ({ id: row.id, firstName: row.first_name, lastName: row.last_name })));
    if (data.length < PAGE_SIZE) break;
  }
  return rows;
}

export async function loadBaselineForWard(
  wardId: string,
  client: SupabaseClient<Database>,
  today: string,
): Promise<SandboxBaseline> {
  const [activeRows, formerMembers] = await Promise.all([
    readActiveMembers(wardId, client),
    readFormerMembers(wardId, client),
  ]);
  return buildBaseline({ members: activeRows.map(toRosterRow), formerMembers, today });
}
