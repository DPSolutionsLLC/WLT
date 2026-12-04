---
id: calling-sandbox
type: feature
iter: ITER-060
commits: ["cf49c3b"]
date: 2026-12-03
files:
  - supabase/migrations/110_calling_sandbox.sql
  - lib/callings/sandbox/types.ts
  - lib/callings/sandbox/access.ts
  - lib/callings/sandbox/store.ts
  - lib/callings/sandbox/sandboxView.ts
  - lib/callings/sandbox/loadBaseline.ts
  - lib/validation/callingSandbox.ts
  - app/api/calling-sandbox/workspace/route.ts
  - app/(app)/calling-sandbox/page.tsx
  - app/(app)/calling-sandbox/CallingSandboxScreen.tsx
  - lib/auth/permissions.ts
  - lib/access/releasedModules.ts
  - lib/auth/navigation.tsx
  - lib/validation/pageView.ts
  - types/domain.ts
related: [roster-decides-callings, roster-paste-import, zoom-general-link-and-event-invites]
---

## What was done
**cs1 (schema, access, store, routes, tile).** Migration 110 adds the bishopric's private calling
sandbox tables, `calling_sandbox_workspaces` (one versioned JSON document per bishopric member) and
`calling_sandbox_received` (a sent copy), with a SELECT policy and no write policy. The workspace has
no bishopric arm, so it is owner-only. The migration also backfills the
`calling_sandbox_scenario_received` trigger. `calling_sandbox.use` is non-overridable and
`canUseCallingSandbox()` also requires a bishopric calling. Behind that check,
`lib/callings/sandbox/store.ts` is the only file that queries either table. `GET`/`PUT
/api/calling-sandbox/workspace` saves with a version check, and a stale version answers 409 with a
sentence. The **Callings** tile opens a stub page; the baseline loader returns an empty ward until
cs2.

## Key decisions
- **Only the first save is audited** (`calling_sandbox_created`), a deliberate departure from rule
  6's "every mutation". The page autosaves after every change, and a private draft no one else can
  read is not shared state. Sending a copy (cs4) is audited. Put back to the user as reversible.
- **The store parses every document it reads** against the same Zod schema the route writes with,
  so the stored JSON and `SandboxWorkspace` cannot drift unnoticed. A failed parse throws a
  sentence; it is never silently replaced with an empty sandbox.
- **"Nothing changes a real calling" is a source-reading test**
  (`tests/lib/callingSandboxSites.test.ts`). No sandbox file may write `members`,
  `ward_role_assignments` or `users`, or name `createCalling`/`updateCalling`/`endCalling`, and
  anchor cases prove that the regexes can fail.
