import { loadEnvironment } from "./envLoader.ts";
import { getAdminClient } from "./adminClient.ts";

loadEnvironment();
const db = getAdminClient();
const WARD = "11111111-1111-4111-8111-111111111111";
const collection = process.argv[2] ?? "people";
const match = process.argv[3];

const { data, error } = await db
  .from("planner_documents")
  .select("layer, collection, document_id, data, updated_at")
  .eq("ward_id", WARD)
  .eq("collection", collection)
  .eq("layer", "real")
  .order("document_id");
if (error) throw new Error(error.message);
for (const row of data ?? []) {
  if (match && !row.document_id.includes(match) && !JSON.stringify(row.data).includes(match)) continue;
  console.log(row.collection, row.document_id, row.updated_at, JSON.stringify(row.data));
}
