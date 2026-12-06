---
id: calling-sandbox
type: feature
iter: ITER-060
commits: ["cf49c3b", "387d113", "52375e0", "f8affb3"]
date: 2026-12-03
files:
  - supabase/migrations/110_calling_sandbox.sql
  - lib/callings/sandbox/types.ts
  - lib/callings/sandbox/access.ts
  - lib/callings/sandbox/store.ts
  - lib/callings/sandbox/sandboxView.ts
  - lib/callings/sandbox/loadBaseline.ts
  - lib/callings/sandbox/standardCallings.ts
  - lib/callings/sandbox/baseline.ts
  - lib/callings/sandbox/engine.ts
  - lib/callings/sandbox/workspaceActions.ts
  - lib/callings/lcrCallingMap.ts
  - lib/validation/callingSandbox.ts
  - lib/callings/sandbox/display.ts
  - app/(app)/calling-sandbox/StepOnePanel.tsx
  - app/(app)/calling-sandbox/PoolsPanel.tsx
  - app/(app)/calling-sandbox/PlanPanel.tsx
  - app/(app)/calling-sandbox/BranchesPanel.tsx
  - app/(app)/calling-sandbox/ScenariosBrowser.tsx
  - app/(app)/calling-sandbox/CallingListPicker.tsx
  - app/(app)/calling-sandbox/CountPopover.tsx
  - app/(app)/calling-sandbox/CustomCallingsPanel.tsx
  - app/(app)/calling-sandbox/LockDialog.tsx
  - app/(app)/calling-sandbox/ReceivedScenariosPanel.tsx
  - app/(app)/calling-sandbox/TenureBadge.tsx
  - app/api/calling-sandbox/workspace/route.ts
  - app/(app)/calling-sandbox/page.tsx
  - app/(app)/calling-sandbox/CallingSandboxScreen.tsx
  - lib/auth/permissions.ts
  - lib/access/releasedModules.ts
  - lib/auth/navigation.tsx
  - lib/validation/pageView.ts
  - types/domain.ts
  - app/(app)/calling-sandbox/SendScenarioWindow.tsx
  - app/api/calling-sandbox/sent/route.ts
  - app/api/calling-sandbox/received/[id]/route.ts
  - lib/notifications/triggerDefaults.ts
  - supabase/seed/notification_triggers.sql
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
- **Every save is audited, autosaves included.** cs1 shipped auditing only the first save, as a
  departure from rule 6; the user reversed that on 2026-12-04. The first save writes
  `calling_sandbox_created` and each later one `calling_sandbox_saved`, each with detail `{ version }`
  and never the document. A refused stale save (409) writes nothing.
- **The store parses every document it reads** against the same Zod schema the route writes with,
  so the stored JSON and `SandboxWorkspace` cannot drift unnoticed. A failed parse throws a
  sentence; it is never silently replaced with an empty sandbox.
- **"Nothing changes a real calling" is a source-reading test**
  (`tests/lib/callingSandboxSites.test.ts`). No sandbox file may write `members`,
  `ward_role_assignments` or `users`, or name `createCalling`/`updateCalling`/`endCalling`, and
  anchor cases prove that the regexes can fail.

## cs2 — baseline and engine (pure)
Files: `lib/callings/sandbox/standardCallings.ts`, `baseline.ts`, `engine.ts`,
`workspaceActions.ts`, `loadBaseline.ts` (completed), `lib/callings/lcrCallingMap.ts`
(`parseLcrCallingsWithDates()`), `lib/validation/callingSandbox.ts` (id rule widened).

- **A seat, not a title (P5), and a person may hold several.** The engine keeps occupancy and
  holdings; a move vacates the person's seat only when they hold exactly one. That is the one real
  model change from the prototype.
- **The plan's id rule would have refused real data.** `^[\w|:. -]+$` up to 120 characters refuses
  Buffalo's "Trek Manager/Scheduler", and a 200-character title plus `|memberId` passes 120. Widened
  to any non-control character, up to 260. Found by the plan's own one-off title count, which is
  worth keeping as a habit: read the real data's shape before fixing a validation rule to it.
- **No LCR dates in Buffalo's paste today**, so tenure badges will not show yet; the parser is ready.
- **Display name is first + last**, not `preferred_name` as the plan said: preferred name is LCR's
  "Last, First" form, from which first and last are split.
- **A parked scenario keeps a name somebody gave it**; only the default "Scenario" is relabelled
  "… — parked here" (the prototype relabelled every time, losing a rename on resume → park).
- **A pre-existing failure was fixed in passing**, at the user's choice:
  `tests/components/zoom/GeneralLinkHandoff.test.tsx` (from e393291) never mocked the QR helper, and
  jsdom has no canvas, so `qrcode` failed and "Download PNG" never rendered. It now mocks the two
  drawing functions and keeps the real `qrDownloadFileName`. Any component test that renders
  `QrCodeFigure` needs the same mock.
- `addReceivedScenario` was deferred to cs4, where the received shape (scenario plus its custom
  callings) is decided.

## cs3 — the screens
Files: `CallingSandboxScreen.tsx` (root: undo/redo capped at 100, 800 ms debounced autosave, 409 →
"changed in another window" with Reload and no further saves), one panel per prototype region
(`StepOnePanel`, `PoolsPanel`, `PlanPanel`, `BranchesPanel`, `ScenariosBrowser`, `CountPopover`,
`LockDialog`, `CustomCallingsPanel`, `ReceivedScenariosPanel` as cs4's placeholder, `TenureBadge`,
`CallingListPicker`), and `lib/callings/sandbox/display.ts` for every name and label the panels
show. Scenario 110 seeds a started sandbox with a parked branch and a stale move; walked by Claude
2026-12-04 at 375px, with every write read back with the service role.

- **The walk found two layout defects and five checklist errors.** 110-D1: a saved branch's name
  field shrank to 26px beside Resume and Delete (fixed with `basis-full` on phones). 110-D2: a long
  Step 1 chip wrapped its ✕ to a second line (fixed by moving the ✕ outside the wrapping span). The
  checklist had been written from the plan, and five lines described states the app does not reach
  (e.g. "after cutting, Finalize is enabled": the cut calling reopens as needing attention).
- **Decided reviewing the walk (2026-12-05):** a moved-out member is loaded **by name only**
  (`SandboxFormerMember`, `buildBaseline`'s required `formerMembers`), so a stale move names them and
  they are never offered; an unknown title starting with an organization's name **files under that
  organization** (`orgForUnknownTitle()`), otherwise Other; and a parked or cut scenario's name
  **leads with its decided pairs** (`scenarioSummary()`, "Dana Whitmore → Bishop + …").
- **Test regexes written through a shell lost their backslashes.** `/^Dane Example\s*to\s*/` landed
  as `/^Dane Examples*tos*/`, which matched only by luck. Write test files with the editor, never
  through a `node -e` or heredoc string, and treat a regex that "still passes" after an escape-heavy
  edit as unproven.
- **A debounced autosave merges quick actions into one save**, so the audit shows one
  `calling_sandbox_saved` per pause, not per click. That is consistent with "every save is audited".
- **Not walked:** a non-409 save failure (needs the network cut mid-save), and Q3's scenario name in
  the browser (unit test only).

## cs4 — send a copy, Sent to you, the notification
Files: `SendScenarioWindow.tsx` (new), `ReceivedScenariosPanel.tsx` (rewritten from cs3's placeholder),
`CallingSandboxScreen.tsx`, `PlanPanel.tsx`, `ScenariosBrowser.tsx`, `page.tsx`,
`app/api/calling-sandbox/sent/route.ts` (POST) and `received/[id]/route.ts` (PATCH),
`lib/callings/sandbox/store.ts` and `workspaceActions.ts` (`scenarioForSending`, `addReceivedScenario`),
`lib/validation/callingSandbox.ts` (`receivedPayloadSchema`, `NOT_A_SANDBOX_RECIPIENT`), and the
`calling_sandbox_scenario_received` trigger in the three seed/default copies plus SPEC.md (migration
110c already backfilled it). Scenario 111 walked by Claude 2026-12-06 at 375px.

- **A sent copy carries the custom callings it names, in the existing jsonb column, with no
  migration.** `calling_sandbox_received.scenario` stores `{ scenario, customCallings }`, read
  back through `receivedPayloadSchema`. A custom calling with the same id and the same content is
  reused on Add; a clashing id with different content is given a new id and every reference
  (roots, plannedStarts, history, reportsTo) is remapped.
- **Add saves first, then marks (P3).** The copy is dispatched into the receiver's workspace and
  flushed (`flushSave()` waits out a save already running); only a successful save is followed by
  `PATCH … { action: "added" }`. A failed save leaves the row with a sentence and never marks it; a
  failed mark is recovered by pressing Add again, which sees the branch is already there
  (`hasReceivedScenario`) and only marks.
- **Nothing confidential leaves the sandbox.** The notification names only the sender; the audit
  rows (`calling_sandbox_scenario_sent` / `_added` / `_dismissed`) carry ids and a move count, never
  the label, a title or a member. A recipient must hold a bishopric calling in the ward
  (`assertAssignableBishopricMember`), never the sender.
- **Two defects found by the walk.** 111-D1: the send window's numeric `key` collided with the main
  panel's `key={uiEpoch}` (both 0), logging React's duplicate-key error on every load; sibling keys
  that count from zero must be prefixed. 111-D2: the scenario seed never called
  `seedNotificationTriggers()`, so the first send stored no notification and nothing on screen said
  so. **A harness scenario that checks a notification must seed the triggers.**
- **Checklist written from the plan asked for an unreachable state again:** "open the notification
  bell" — the bell is a placeholder until P12. Step 5 now reads the `notifications` row.
- **Open from the walk review:** whether Add should open the copy straight away for somebody with no
  sandbox yet (today it waits in Scenarios), and the Scenarios window saying "The live scenario is
  marked" when an empty live scenario is not listed.
