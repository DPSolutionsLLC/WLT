"use client";

import { Check, ChevronDown, ChevronUp, GitBranch, RotateCcw } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { CustomCallingForm } from "@/app/(app)/calling-sandbox/CustomCallingsPanel";
import { TenureBadge } from "@/app/(app)/calling-sandbox/TenureBadge";
import { Button } from "@/components/ui/Button";
import { Pill } from "@/components/ui/Pill";
import { SearchBox } from "@/components/ui/SearchBox";
import {
  baselineSeatTitles,
  memberFirstName,
  memberName,
  seatLabel,
  seatOrg,
  seatTitle,
  type SandboxModel,
} from "@/lib/callings/sandbox/display";
import { isEligible, pickerCandidates } from "@/lib/callings/sandbox/engine";
import type { SandboxPoolEntry } from "@/lib/callings/sandbox/types";
import {
  resolveCalling,
  resolveMultiple,
  togglePoolStatus,
  type SandboxDispatch,
} from "@/lib/callings/sandbox/workspaceActions";

// THE TWO POOLS (the prototype's "Vacant callings" and "Members without a calling", its words kept).
// Two columns from 820px, one below. One vacant row and one member row may be open at a time, each
// independently, as in the prototype.
//
// Changes: the candidate list caps at 50 (P9) and says "Also holds: …" when somebody holding several
// callings gains another without losing them (the multi-calling rule); a member with no calling before
// reads "No calling before" (bug 4); a calling chip reads "· held by <first name>" (bug 6); and the
// member's calling list caps at 30 with a search above it, because a woman is eligible for about 100
// seats on a real ward — a phone departure.

const MEMBER_LOOKUP_LIMIT = 30;

function StatusPill({ entry }: { entry: SandboxPoolEntry }) {
  return entry.status === "open" ? <Pill tone="missing">needs attention</Pill> : <Pill tone="pending">ok for now</Pill>;
}

function PoolRowShell({
  entry,
  title,
  sub,
  expanded,
  onExpand,
  onToggleStatus,
  children,
  tag,
}: {
  entry: SandboxPoolEntry;
  title: string;
  sub: string;
  expanded: boolean;
  onExpand: () => void;
  onToggleStatus: () => void;
  children?: ReactNode;
  tag?: ReactNode;
}) {
  const open = entry.status === "open";
  return (
    <li
      className={`mb-2 overflow-hidden rounded-lg border ${
        open ? "border-rust" : "border-dashed border-border opacity-85"
      }`}
    >
      <div className={`flex items-center gap-2 pr-2 ${open ? "bg-rust-soft" : "bg-background"}`}>
        <button
          type="button"
          onClick={onExpand}
          aria-expanded={expanded}
          className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 px-3 py-2 text-left"
        >
          <span className="min-w-0">
            <span className="block text-sm font-semibold break-words">
              {title}
              {tag}
            </span>
            <span className="block text-xs text-muted">{sub}</span>
          </span>
          {expanded ? <ChevronUp aria-hidden="true" size={14} /> : <ChevronDown aria-hidden="true" size={14} />}
        </button>
        <StatusPill entry={entry} />
        <button
          type="button"
          onClick={onToggleStatus}
          aria-label={open ? `Mark ${title} ok for now` : `Reopen ${title}`}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-border bg-surface-raised"
        >
          {open ? <Check aria-hidden="true" size={13} /> : <RotateCcw aria-hidden="true" size={13} />}
        </button>
      </div>
      {children}
    </li>
  );
}

function CandidatePicker({
  callingId,
  model,
  eligibleOnly,
  onToggleEligibleOnly,
  dispatch,
  onResolved,
}: {
  callingId: string;
  model: SandboxModel;
  eligibleOnly: boolean;
  onToggleEligibleOnly: () => void;
  dispatch: SandboxDispatch;
  onResolved: () => void;
}) {
  const searchId = useId();
  const [search, setSearch] = useState("");
  const [multiMode, setMultiMode] = useState(false);
  const [multiSelected, setMultiSelected] = useState<string[]>([]);
  const { rows, total } = pickerCandidates(model.index, model.draft, callingId, { eligibleOnly, search });

  return (
    <div className="border-t border-border bg-surface-raised p-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <button type="button" onClick={onToggleEligibleOnly} className="min-h-11 text-left text-xs text-pine">
          {eligibleOnly ? "Showing eligible only — show everyone" : "Showing everyone — show eligible only"}
        </button>
        <button
          type="button"
          onClick={() => {
            setMultiMode((value) => !value);
            setMultiSelected([]);
          }}
          className="min-h-11 text-left text-xs text-pine"
        >
          {multiMode ? "Cancel multi-name" : "Submitting more than one name?"}
        </button>
      </div>
      <SearchBox
        id={searchId}
        label="Search members"
        placeholder="Search members..."
        value={search}
        onValueChange={setSearch}
        autoFocus
        className="mb-2"
      />
      <ul className="flex flex-col gap-1.5">
        {rows.map((candidate) => {
          const picked = multiSelected.includes(candidate.personId);
          const titles = candidate.draftSeatIds.map((seatId) => seatTitle(model, seatId));
          const meta =
            titles.length === 0
              ? "No current calling"
              : titles.length === 1
                ? `Currently: ${titles[0]}`
                : `Also holds: ${titles.join(", ")}`;
          return (
            <li key={candidate.personId}>
              <button
                type="button"
                aria-pressed={multiMode ? picked : undefined}
                onClick={() => {
                  if (!multiMode) {
                    dispatch((workspace, context) => resolveCalling(workspace, context, callingId, candidate.personId));
                    onResolved();
                    return;
                  }
                  setMultiSelected((selected) =>
                    picked ? selected.filter((id) => id !== candidate.personId) : [...selected, candidate.personId],
                  );
                }}
                className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left hover:border-pine ${
                  picked ? "border-pine bg-pine-soft" : "border-border bg-background"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  {multiMode ? (
                    <span
                      aria-hidden="true"
                      className={`inline-flex size-4 shrink-0 items-center justify-center rounded border ${
                        picked ? "border-pine bg-pine text-primary-foreground" : "border-border"
                      }`}
                    >
                      {picked ? <Check size={11} /> : null}
                    </span>
                  ) : null}
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{candidate.name}</span>
                    <span className="block text-xs text-muted">{meta}</span>
                  </span>
                </span>
                <TenureBadge months={candidate.tenureMonths} />
              </button>
            </li>
          );
        })}
      </ul>
      {rows.length === 0 ? <p className="py-2 text-sm text-muted">No one matches.</p> : null}
      {total > rows.length ? (
        <p className="py-2 text-xs text-muted">
          Showing {rows.length} of {total} — type to narrow
        </p>
      ) : null}
      {multiMode ? (
        <Button
          className="mt-2"
          disabled={multiSelected.length === 0}
          onClick={() => {
            dispatch((workspace, context) => resolveMultiple(workspace, context, callingId, multiSelected));
            onResolved();
          }}
        >
          <GitBranch aria-hidden="true" size={13} /> Play out {multiSelected.length || ""} name
          {multiSelected.length === 1 ? "" : "s"} as branches
        </Button>
      ) : null}
    </div>
  );
}

function MemberLookup({
  personId,
  model,
  dispatch,
  requireUnlocked,
  onResolved,
}: {
  personId: string;
  model: SandboxModel;
  dispatch: SandboxDispatch;
  requireUnlocked: () => boolean;
  onResolved: () => void;
}) {
  const searchId = useId();
  const [search, setSearch] = useState("");
  const member = model.index.members.get(personId);
  const query = search.trim().toLowerCase();
  const eligible = model.index.allCallings.filter(
    (calling) => isEligible(member, calling) && (query === "" || calling.title.toLowerCase().includes(query)),
  );
  const shown = eligible.slice(0, MEMBER_LOOKUP_LIMIT);

  return (
    <div className="border-t border-border bg-surface-raised p-3">
      <p className="mb-2 text-xs text-muted">
        Callings {memberFirstName(model, personId)} is eligible for — pick one to assign now:
      </p>
      <SearchBox
        id={searchId}
        label="Search callings"
        placeholder="Search callings..."
        value={search}
        onValueChange={setSearch}
        className="mb-2"
      />
      <div className="flex flex-wrap gap-1.5">
        {shown.map((calling) => {
          const occupant = model.draft.occupancy[calling.id] ?? null;
          return (
            <button
              key={calling.id}
              type="button"
              onClick={() => {
                if (!requireUnlocked()) return;
                dispatch((workspace, context) => resolveCalling(workspace, context, calling.id, personId));
                onResolved();
              }}
              className={`min-h-11 rounded-full border bg-surface-raised px-3 text-xs hover:border-pine ${
                occupant === null ? "border-rust text-rust" : "border-border"
              }`}
            >
              {calling.title}
              {occupant === null ? " · vacant" : ` · held by ${memberFirstName(model, occupant)}`}
            </button>
          );
        })}
      </div>
      {shown.length === 0 ? <p className="py-2 text-sm text-muted">No callings match.</p> : null}
      {eligible.length > shown.length ? (
        <p className="py-2 text-xs text-muted">
          Showing {shown.length} of {eligible.length} — type to narrow
        </p>
      ) : null}
    </div>
  );
}

export type PoolsPanelProps = {
  model: SandboxModel;
  dispatch: SandboxDispatch;
  expandedCallingId: string | null;
  onExpandCalling: (callingId: string | null) => void;
  eligibleOnly: boolean;
  onToggleEligibleOnly: () => void;
  requireUnlocked: () => boolean;
};

export function PoolsPanel({
  model,
  dispatch,
  expandedCallingId,
  onExpandCalling,
  eligibleOnly,
  onToggleEligibleOnly,
  requireUnlocked,
}: PoolsPanelProps) {
  const [memberLookup, setMemberLookup] = useState<string | null>(null);
  const vacant = Object.entries(model.draft.vacantPool);
  const people = Object.entries(model.draft.memberPool);
  const openVacant = vacant.filter(([, entry]) => entry.status === "open").length;
  const openPeople = people.filter(([, entry]) => entry.status === "open").length;

  return (
    <div className="grid grid-cols-1 gap-5 min-[820px]:grid-cols-2">
      <section className="rounded-lg border border-border bg-surface-raised p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-semibold">Vacant callings</h3>
          <span className="text-xs text-muted">
            {vacant.length} in play &middot; {openVacant} need a decision
          </span>
        </div>
        <CustomCallingForm
          submitLabel="Add to pool"
          dispatch={dispatch}
          beforeOpen={requireUnlocked}
          onAdded={(calling) => onExpandCalling(calling.id)}
        />
        {vacant.length === 0 ? <p className="py-2 text-sm text-muted">Nothing vacant yet.</p> : null}
        <ul className="mt-2">
          {vacant.map(([callingId, entry]) => {
            const expanded = expandedCallingId === callingId;
            return (
              <PoolRowShell
                key={callingId}
                entry={entry}
                title={seatLabel(model, callingId)}
                sub={entry.reason ?? seatOrg(model, callingId) ?? ""}
                tag={
                  model.index.callings.get(callingId)?.custom ? (
                    <span className="ml-2 rounded-full border border-border px-2 text-[10px] font-medium text-muted">custom</span>
                  ) : null
                }
                expanded={expanded}
                onExpand={() => {
                  if (!requireUnlocked()) return;
                  onExpandCalling(expanded ? null : callingId);
                }}
                onToggleStatus={() => {
                  if (!requireUnlocked()) return;
                  dispatch((workspace, context) => togglePoolStatus(workspace, context, "calling", callingId));
                }}
              >
                {expanded ? (
                  <CandidatePicker
                    callingId={callingId}
                    model={model}
                    eligibleOnly={eligibleOnly}
                    onToggleEligibleOnly={onToggleEligibleOnly}
                    dispatch={dispatch}
                    onResolved={() => {
                      onExpandCalling(null);
                      setMemberLookup(null);
                    }}
                  />
                ) : null}
              </PoolRowShell>
            );
          })}
        </ul>
      </section>

      <section className="rounded-lg border border-border bg-surface-raised p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-semibold">Members without a calling</h3>
          <span className="text-xs text-muted">
            {people.length} in play &middot; {openPeople} need a decision
          </span>
        </div>
        {people.length === 0 ? <p className="py-2 text-sm text-muted">No one&apos;s been left without a calling.</p> : null}
        <ul>
          {people.map(([personId, entry]) => {
            const expanded = memberLookup === personId;
            const before = baselineSeatTitles(model, personId);
            return (
              <PoolRowShell
                key={personId}
                entry={entry}
                title={memberName(model, personId)}
                sub={entry.reason ?? (before.length > 0 ? `Previously ${before.join(", ")}` : "No calling before")}
                expanded={expanded}
                onExpand={() => {
                  if (!requireUnlocked()) return;
                  setMemberLookup(expanded ? null : personId);
                }}
                onToggleStatus={() => {
                  if (!requireUnlocked()) return;
                  dispatch((workspace, context) => togglePoolStatus(workspace, context, "member", personId));
                }}
              >
                {expanded ? (
                  <MemberLookup
                    personId={personId}
                    model={model}
                    dispatch={dispatch}
                    requireUnlocked={requireUnlocked}
                    onResolved={() => {
                      setMemberLookup(null);
                      onExpandCalling(null);
                    }}
                  />
                ) : null}
              </PoolRowShell>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

