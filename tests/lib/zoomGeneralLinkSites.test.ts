// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

// ITER-071: THE WARD'S GENERAL ZOOM LINK IS QUERIED IN ONE PLACE, READ OUT OF THE SOURCE.
//
// `join_url` is a capability hidden by a column grant, and both tables have no write policy, so
// every query belongs in lib/zoom/generalLink.ts behind the routes' canManageInvitees(). A query,
// not a mention: the release catalog names the tables and never reads them.

const GENERAL_LINK = "lib/zoom/generalLink.ts";

const QUERY = /\.from\(\s*"zoom_general_link(s|_shares)"\s*\)|\.rpc\(\s*"(set|clear)_zoom_general_link"/;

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

describe("the general Zoom link's tables", () => {
  it("are queried by generalLink.ts and by nothing else in lib/ or app/", () => {
    const touching = [...listSourceFiles("lib"), ...listSourceFiles("app")].filter((path) =>
      QUERY.test(read(path)),
    );
    expect(touching).toEqual([GENERAL_LINK]);
  });

  it("recognises every query shape generalLink.ts uses (the anchor)", () => {
    const source = read(GENERAL_LINK);
    expect(source).toMatch(/\.from\(\s*"zoom_general_links"\s*\)/);
    expect(source).toMatch(/\.from\(\s*"zoom_general_link_shares"\s*\)/);
    expect(source).toMatch(/\.rpc\(\s*"set_zoom_general_link"/);
    expect(source).toMatch(/\.rpc\(\s*"clear_zoom_general_link"/);
  });

  it("never selects every column of zoom_general_links", () => {
    expect(read(GENERAL_LINK)).not.toMatch(/\.from\(\s*"zoom_general_links"\s*\)\s*\.select\(\s*"\*"/);
  });
});
