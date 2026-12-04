// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

// ITER-060: THE CALLING SANDBOX IS QUERIED IN ONE PLACE AND CHANGES NOTHING REAL, READ OUT OF THE
// SOURCE.
//
// Both tables have no write policy (migration 110), so every query belongs in
// lib/callings/sandbox/store.ts behind the routes' canUseCallingSandbox(). A query, not a mention:
// the release catalog names the tables and never reads them.
//
// And the sandbox is planning only: nothing in its code may write a member, a calling or a user, or
// reach the functions that change a real calling. That is the plan's "nothing here changes a real
// calling", stated mechanically.

const STORE = "lib/callings/sandbox/store.ts";
const QUERY = /\.from\(\s*"calling_sandbox_(workspaces|received)"\s*\)/;

const SANDBOX_DIRECTORIES = ["lib/callings/sandbox", "app/(app)/calling-sandbox", "app/api/calling-sandbox"];
const REAL_TABLE_WRITE =
  /\.from\(\s*"(members|ward_role_assignments|users)"\s*\)\s*\.(insert|update|upsert|delete)\(/;
const REAL_CALLING_WRITERS = /\b(createCalling|updateCalling|endCalling)\b/;

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/[^\n]*/g, " ");
}

function read(path: string): string {
  return stripComments(readFileSync(join(process.cwd(), path), "utf8"));
}

function listSourceFiles(directory: string): string[] {
  const found: string[] = [];
  function walk(current: string): void {
    for (const entry of readdirSync(current)) {
      const full = join(current, entry);
      if (statSync(full).isDirectory()) {
        walk(full);
        continue;
      }
      if (entry.endsWith(".ts") || entry.endsWith(".tsx")) found.push(full);
    }
  }
  walk(join(process.cwd(), directory));
  return found.map((file) => relative(process.cwd(), file).split(sep).join("/"));
}

const sandboxFiles = SANDBOX_DIRECTORIES.flatMap(listSourceFiles);

describe("the calling sandbox's tables", () => {
  it("are queried by store.ts and by nothing else in lib/ or app/", () => {
    const touching = [...listSourceFiles("lib"), ...listSourceFiles("app")].filter((path) =>
      QUERY.test(read(path)),
    );
    expect(touching).toEqual([STORE]);
  });

  it("recognises both tables in store.ts (the anchor)", () => {
    const source = read(STORE);
    expect(source).toMatch(/\.from\(\s*"calling_sandbox_workspaces"\s*\)/);
    expect(source).toMatch(/\.from\(\s*"calling_sandbox_received"\s*\)/);
  });
});

describe("the calling sandbox changes nothing real", () => {
  it("has source files to check in every directory it owns", () => {
    for (const directory of SANDBOX_DIRECTORIES) {
      expect(sandboxFiles.some((path) => path.startsWith(`${directory}/`))).toBe(true);
    }
  });

  it("never writes members, ward_role_assignments or users", () => {
    expect(sandboxFiles.filter((path) => REAL_TABLE_WRITE.test(read(path)))).toEqual([]);
  });

  it("never reaches the functions that change a real calling", () => {
    expect(sandboxFiles.filter((path) => REAL_CALLING_WRITERS.test(read(path)))).toEqual([]);
  });

  it("would catch a real write (the anchor)", () => {
    expect(REAL_TABLE_WRITE.test('supabase.from("members").update({ status: "moved_out" })')).toBe(true);
    expect(REAL_TABLE_WRITE.test('service.from( "ward_role_assignments" ).insert(row)')).toBe(true);
    expect(REAL_TABLE_WRITE.test('client.from("users").select("id, first_name")')).toBe(false);
    expect(REAL_CALLING_WRITERS.test("await endCalling(params, service)")).toBe(true);
  });
});
