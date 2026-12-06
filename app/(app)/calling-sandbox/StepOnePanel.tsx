"use client";

import { X } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { CallingListPicker } from "@/app/(app)/calling-sandbox/CallingListPicker";
import { CountBadge, type CountTarget } from "@/app/(app)/calling-sandbox/CountPopover";
import { CustomCallingForm } from "@/app/(app)/calling-sandbox/CustomCallingsPanel";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SearchBox } from "@/components/ui/SearchBox";
import { memberName, plural, seatLabel, seatTitle, type SandboxModel } from "@/lib/callings/sandbox/display";
import { isEligible, PICKER_CANDIDATE_LIMIT } from "@/lib/callings/sandbox/engine";
import type { SandboxMember, SandboxWorkspace } from "@/lib/callings/sandbox/types";
import {
  addPersonRoot,
  addPlannedStart,
  removePlannedStart,
  startSandbox,
  togglePersonRoot,
  toggleRoot,
  type SandboxDispatch,
} from "@/lib/callings/sandbox/workspaceActions";

// STEP 1 — CHOOSE YOUR STARTING POINTS (the prototype's landing box, its words kept).
//
// Callings to fill, people whose next calling is known, and pairs already decided. Changes from the
// prototype: "(n)" count badges sit on the chips here (P1, the agenda queue is not built); a calling
// already decided is not offered again (bug 8); "Not sure yet" only ever adds (bug 5); member lists
// over the real ward stop at 50 rows (P9); and a starting point no longer on the ward list is left
// out and counted in one line (D2).

const PERSON_SEARCH_LIMIT = 8;

// The ✕ sits outside the wrapping area so a long chip grows into a rounded box with the ✕
// still on its first line; 22px is fully round at the one-line height of 44px.
function StartChip({ children, removeLabel, onRemove }: { children: ReactNode; removeLabel: string; onRemove: () => void }) {
  return (
    <span className="inline-flex max-w-full items-start rounded-[22px] border border-border bg-surface-raised pl-3 text-sm">
      <span className="flex min-w-0 flex-wrap items-center gap-x-1">{children}</span>
      <RemoveChipButton label={removeLabel} onClick={onRemove} />
    </span>
  );
}

function RemoveChipButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Remove ${label}`}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-muted hover:text-rust"
    >
      <X aria-hidden="true" size={12} />
    </button>
  );
}

function ChipLinkButton({ children, onClick, label }: { children: ReactNode; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="inline-flex min-h-11 items-center px-1 text-sm text-pine hover:underline"
    >
      {children}
    </button>
  );
}

function MemberRows({
  members,
  model,
  onPick,
  total,
}: {
  members: readonly SandboxMember[];
  model: SandboxModel;
  onPick: (personId: string) => void;
  total: number;
}) {
  return (
    <div className="mt-2 max-h-72 overflow-y-auto rounded-lg border border-border bg-surface-raised">
      <ul>
        {members.map((member) => {
          const titles = (model.draft.holdings[member.id] ?? []).map((seatId) => seatTitle(model, seatId));
          return (
            <li key={member.id}>
              <button
                type="button"
                onClick={() => onPick(member.id)}
                className="flex min-h-11 w-full items-center justify-between gap-3 border-b border-border px-3 py-2 text-left last:border-b-0 hover:bg-pine-soft"
              >
                <span className="text-sm font-semibold">{member.name}</span>
                <span className="text-right text-xs text-muted">
                  {titles.length > 0 ? titles.join(", ") : <em>no current calling</em>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {members.length === 0 ? <p className="p-3 text-sm text-muted">No one matches.</p> : null}
      {total > members.length ? (
        <p className="border-t border-border p-3 text-xs text-muted">
          Showing {members.length} of {total} — type to narrow
        </p>
      ) : null}
    </div>
  );
}

export type StepOnePanelProps = {
  workspace: SandboxWorkspace;
  model: SandboxModel;
  dispatch: SandboxDispatch;
  onOpenCount: (target: CountTarget) => void;
};

export function StepOnePanel({ workspace, model, dispatch, onOpenCount }: StepOnePanelProps) {
  const pairingSearchId = useId();
  const personSearchId = useId();
  const { live, branches } = workspace;
  const { index } = model;

  const [pairingCallingId, setPairingCallingId] = useState<string | null>(null);
  const [pairingSearch, setPairingSearch] = useState("");
  const [planningFor, setPlanningFor] = useState<string | null>(null);
  const [planSearch, setPlanSearch] = useState("");
  const [callingListOpen, setCallingListOpen] = useState(false);
  const [planCallingOpen, setPlanCallingOpen] = useState(true);

  const roots = live.roots.filter((root) => index.callings.has(root));
  const personRoots = live.personRoots.filter((personId) => index.members.has(personId));
  const plannedStarts = live.plannedStarts
    .map((start, position) => ({ ...start, position }))
    .filter((start) => index.callings.has(start.callingId) && index.members.has(start.personId));
  const goneCount =
    live.roots.length - roots.length +
    (live.personRoots.length - personRoots.length) +
    (live.plannedStarts.length - plannedStarts.length);
  const selectedCount = roots.length + personRoots.length + plannedStarts.length;

  const plannedCallingIds = new Set(live.plannedStarts.map((start) => start.callingId));
  const takenPersonIds = new Set([...live.plannedStarts.map((start) => start.personId), ...live.personRoots]);
  const offeredCallings = index.allCallings.filter((calling) => !plannedCallingIds.has(calling.id));

  function pairPersonWith(callingId: string, personId: string) {
    dispatch((current, context) => addPlannedStart(current, context, callingId, personId));
    setPlanningFor(null);
    setPlanSearch("");
    setPlanCallingOpen(true);
    setPairingCallingId(null);
    setPairingSearch("");
  }

  const pairingQuery = pairingSearch.trim().toLowerCase();
  const pairingMatches = pairingCallingId
    ? index.baseline.members.filter(
        (member) =>
          isEligible(member, index.callings.get(pairingCallingId)) &&
          !takenPersonIds.has(member.id) &&
          member.name.toLowerCase().includes(pairingQuery),
      )
    : [];

  const planQuery = planSearch.trim().toLowerCase();
  const personMatches =
    planQuery === ""
      ? []
      : index.baseline.members.filter((member) => member.name.toLowerCase().includes(planQuery));
  const personRows = personMatches.filter((member) => !takenPersonIds.has(member.id)).slice(0, PERSON_SEARCH_LIMIT);

  const planningMember = planningFor ? index.members.get(planningFor) : undefined;
  const eligibleForPlanning = planningMember
    ? offeredCallings.filter((calling) => isEligible(planningMember, calling))
    : [];

  return (
    <Card className="p-5 md:p-6">
      <p className="text-sm text-muted">Step 1</p>
      <h2 className="font-display text-xl font-semibold">Choose your starting points</h2>
      <p className="mt-1 text-sm text-muted">
        Open callings to fill, people you already know where they&apos;re going — pick either, or both. The ripples
        between them will show up together.
      </p>

      <section className="mt-4" aria-labelledby={`${pairingSearchId}-callings`}>
        <h3 id={`${pairingSearchId}-callings`} className="font-display text-lg font-semibold">
          Pick one or more callings
        </h3>
        <p className="mb-3 text-sm text-muted">
          Select everything you already know needs attention. Know who already? Assign them right here.
        </p>
        {roots.length > 0 ? (
          <div className="mb-3 flex flex-wrap gap-2">
            {roots.map((callingId) => {
              const label = seatLabel(model, callingId);
              return (
                <StartChip
                  key={callingId}
                  removeLabel={label}
                  onRemove={() => dispatch((current, context) => toggleRoot(current, context, callingId))}
                >
                  <span className="py-2">{label}</span>
                  <CountBadge target={{ kind: "calling", id: callingId, label }} branches={branches} onOpen={onOpenCount} />
                  <ChipLinkButton
                    label={`Tie a person to ${label} now`}
                    onClick={() => {
                      setPairingCallingId(pairingCallingId === callingId ? null : callingId);
                      setPairingSearch("");
                    }}
                  >
                    (add person)
                  </ChipLinkButton>
                </StartChip>
              );
            })}
          </div>
        ) : null}

        {pairingCallingId ? (
          <div className="mb-3 rounded-lg border border-pine bg-pine-soft p-4">
            <p className="mb-2 font-display text-sm font-semibold">Who for {seatLabel(model, pairingCallingId)}?</p>
            <SearchBox
              id={pairingSearchId}
              label="Search members"
              placeholder="Search members..."
              value={pairingSearch}
              onValueChange={setPairingSearch}
            />
            <MemberRows
              members={pairingMatches.slice(0, PICKER_CANDIDATE_LIMIT)}
              total={pairingMatches.length}
              model={model}
              onPick={(personId) => pairPersonWith(pairingCallingId, personId)}
            />
            <button
              type="button"
              className="mt-2 min-h-11 text-xs font-semibold underline"
              onClick={() => setPairingCallingId(null)}
            >
              cancel
            </button>
          </div>
        ) : null}

        <CallingListPicker
          items={offeredCallings}
          model={model}
          selectedIds={live.roots}
          multi
          onPick={(callingId) => dispatch((current, context) => toggleRoot(current, context, callingId))}
          placeholder="Search callings..."
          open={callingListOpen}
          onToggleOpen={setCallingListOpen}
        />
        <CustomCallingForm submitLabel="Add to selection" dispatch={dispatch} />
      </section>

      <section className="mt-5 border-t border-border pt-5">
        <h3 className="font-display text-lg font-semibold">Start with a person</h3>
        <p className="mb-3 text-sm text-muted">
          Search a member. Pick their calling now, or add them with it still undecided.
        </p>
        {personRoots.length > 0 ? (
          <div className="mb-3 flex flex-wrap gap-2">
            {personRoots.map((personId) => {
              const name = memberName(model, personId);
              return (
                <StartChip
                  key={personId}
                  removeLabel={name}
                  onRemove={() => dispatch((current, context) => togglePersonRoot(current, context, personId))}
                >
                  <span className="py-2">{name}</span>
                  <CountBadge target={{ kind: "person", id: personId, label: name }} branches={branches} onOpen={onOpenCount} />
                  <ChipLinkButton label={`Pick a calling for ${name} now`} onClick={() => setPlanningFor(personId)}>
                    (calling TBD)
                  </ChipLinkButton>
                </StartChip>
              );
            })}
          </div>
        ) : null}

        {planningMember === undefined ? (
          <>
            <SearchBox
              id={personSearchId}
              label="Search a member"
              placeholder="Search a member..."
              value={planSearch}
              onValueChange={setPlanSearch}
            />
            {planQuery !== "" ? (
              personMatches.length === 0 ? (
                <p className="mt-2 text-sm text-muted">No one matches.</p>
              ) : (
                <MemberRows
                  members={personRows}
                  total={personRows.length}
                  model={model}
                  onPick={(personId) => {
                    setPlanningFor(personId);
                    setPlanSearch("");
                  }}
                />
              )
            ) : null}
          </>
        ) : (
          <div>
            <p className="mb-2 text-sm text-muted">
              Which calling for <strong className="text-foreground">{planningMember.name}</strong>?{" "}
              <button type="button" className="min-h-11 text-xs font-semibold underline" onClick={() => setPlanningFor(null)}>
                change person
              </button>
            </p>
            <CallingListPicker
              items={eligibleForPlanning}
              model={model}
              multi={false}
              onPick={(callingId) => pairPersonWith(callingId, planningMember.id)}
              placeholder="Filter their eligible callings..."
              open={planCallingOpen}
              onToggleOpen={setPlanCallingOpen}
            />
            <button
              type="button"
              className="mt-2 inline-flex min-h-11 items-center text-sm text-pine"
              onClick={() => {
                dispatch((current, context) => addPersonRoot(current, context, planningMember.id));
                setPlanningFor(null);
              }}
            >
              Not sure yet — add without a calling
            </button>
          </div>
        )}
      </section>

      {plannedStarts.length > 0 ? (
        <section className="mt-5 border-t border-border pt-5">
          <h3 className="font-display text-lg font-semibold">Already decided</h3>
          <p className="mb-3 text-sm text-muted">Resolved from either side above.</p>
          <div className="flex flex-wrap gap-2">
            {plannedStarts.map((start) => {
              const name = memberName(model, start.personId);
              const title = seatLabel(model, start.callingId);
              return (
                <StartChip
                  key={`${start.callingId}:${start.personId}`}
                  removeLabel={`${name} to ${title}`}
                  onRemove={() => dispatch((current, context) => removePlannedStart(current, context, start.position))}
                >
                  <span className="py-2">{name}</span>
                  <CountBadge target={{ kind: "person", id: start.personId, label: name }} branches={branches} onOpen={onOpenCount} />
                  <span aria-hidden="true">&rarr;</span>
                  <span className="sr-only">to</span>
                  <span className="py-2">{title}</span>
                  <CountBadge target={{ kind: "calling", id: start.callingId, label: title }} branches={branches} onOpen={onOpenCount} />
                </StartChip>
              );
            })}
          </div>
        </section>
      ) : null}

      {goneCount > 0 ? (
        <p className="mt-4 text-sm text-rust">
          {plural(goneCount, "starting point")} {goneCount === 1 ? "is" : "are"} no longer on the ward list and{" "}
          {goneCount === 1 ? "was" : "were"} left out.
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-muted">{selectedCount} selected</span>
        <Button disabled={selectedCount === 0} onClick={() => dispatch((current, context) => startSandbox(current, context))}>
          Start sandbox{selectedCount > 1 ? ` with ${selectedCount} starting points` : ""}
        </Button>
      </div>
    </Card>
  );
}
