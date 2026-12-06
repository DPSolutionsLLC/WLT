"use client";

import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { SearchBox } from "@/components/ui/SearchBox";
import { memberName, type SandboxModel } from "@/lib/callings/sandbox/display";
import type { SandboxCalling } from "@/lib/callings/sandbox/types";

// The prototype's calling list: collapsed until somebody types or presses Browse all. Each row is the
// title, the organization, and who held it at the last paste (or Vacant).
//
// ONE DEPARTURE: browsed unfiltered, rows sit under organization headings. A real ward has about 150
// titles where the prototype had 30, and a flat list of 150 is not browsable on a phone. A typed
// search is a flat list, as in the prototype.

export type CallingListPickerProps = {
  items: readonly SandboxCalling[];
  model: SandboxModel;
  selectedIds?: readonly string[];
  multi: boolean;
  onPick: (callingId: string) => void;
  placeholder: string;
  open: boolean;
  onToggleOpen: (open: boolean) => void;
};

function groupByOrg(items: readonly SandboxCalling[]): { org: string; items: SandboxCalling[] }[] {
  const groups: { org: string; items: SandboxCalling[] }[] = [];
  for (const item of items) {
    const group = groups.find((entry) => entry.org === item.org);
    if (group) group.items.push(item);
    else groups.push({ org: item.org, items: [item] });
  }
  return groups;
}

export function CallingListPicker({
  items,
  model,
  selectedIds = [],
  multi,
  onPick,
  placeholder,
  open,
  onToggleOpen,
}: CallingListPickerProps) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const trimmed = query.trim().toLowerCase();
  const filtered = useMemo(
    () => (trimmed === "" ? [...items] : items.filter((calling) => calling.title.toLowerCase().includes(trimmed))),
    [items, trimmed],
  );

  function renderRow(calling: SandboxCalling) {
    const holder = model.baselineHolder.get(calling.id);
    const isSelected = multi && selectedIds.includes(calling.id);
    return (
      <li key={calling.id}>
        <button
          type="button"
          onClick={() => onPick(calling.id)}
          aria-pressed={multi ? isSelected : undefined}
          className={`flex min-h-11 w-full items-center justify-between gap-3 border-b border-border px-3 py-2 text-left last:border-b-0 hover:bg-pine-soft ${isSelected ? "bg-pine-soft" : ""}`}
        >
          <span className="min-w-0">
            <span className="block text-sm font-semibold break-words text-foreground">
              {calling.title}
              {calling.custom ? (
                <span className="ml-2 rounded-full border border-border px-2 text-[10px] font-medium text-muted">custom</span>
              ) : null}
            </span>
            <span className="block text-xs text-muted">{calling.org}</span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            {holder ? (
              <span className="text-xs text-muted">{memberName(model, holder)}</span>
            ) : (
              <span className="text-xs text-muted italic">Vacant</span>
            )}
            {isSelected ? <Check aria-hidden="true" size={14} className="text-pine" /> : null}
          </span>
        </button>
      </li>
    );
  }

  return (
    <div className="mt-1">
      <div className="flex items-center gap-2">
        <SearchBox
          id={searchId}
          label={placeholder}
          placeholder={placeholder}
          value={query}
          onValueChange={(value) => {
            setQuery(value);
            if (value && !open) onToggleOpen(true);
          }}
          className="min-w-0 flex-1"
        />
        <button
          type="button"
          onClick={() => onToggleOpen(!open)}
          aria-expanded={open}
          className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md border border-border px-3 text-xs whitespace-nowrap text-pine hover:border-pine"
        >
          {open ? <ChevronUp aria-hidden="true" size={15} /> : <ChevronDown aria-hidden="true" size={15} />}
          {open ? "Hide list" : `Browse all (${filtered.length})`}
        </button>
      </div>
      {open ? (
        <div className="mt-2 max-h-72 overflow-y-auto rounded-lg border border-border bg-surface-raised">
          {filtered.length === 0 ? <p className="p-3 text-sm text-muted">No matches.</p> : null}
          {trimmed === "" ? (
            groupByOrg(filtered).map((group) => (
              <div key={group.org}>
                <p className="sticky top-0 border-b border-border bg-surface px-3 py-1 text-xs font-semibold tracking-wide text-muted uppercase">
                  {group.org}
                </p>
                <ul>{group.items.map(renderRow)}</ul>
              </div>
            ))
          ) : (
            <ul>{filtered.map(renderRow)}</ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
