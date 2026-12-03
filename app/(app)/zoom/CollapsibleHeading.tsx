"use client";

import { ChevronDown, ChevronRight } from "lucide-react";

// One collapsible section heading on the Invitees tab (decided walking scenario 108). The heading is
// the button, so the whole line is the tap target; the count shows only while collapsed, as on My
// Appointments' days.

export type CollapsibleHeadingProps = {
  id: string;
  title: string;
  count: number | null;
  collapsed: boolean;
  controlsId: string;
  onToggle: () => void;
};

export function CollapsibleHeading({ id, title, count, collapsed, controlsId, onToggle }: CollapsibleHeadingProps) {
  const Chevron = collapsed ? ChevronRight : ChevronDown;
  return (
    <h2 id={id} className="text-sm font-semibold text-foreground">
      <button
        type="button"
        aria-expanded={!collapsed}
        aria-controls={controlsId}
        onClick={onToggle}
        className="inline-flex min-h-11 items-center gap-2 rounded-md px-1 text-left hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <Chevron aria-hidden="true" className="h-4 w-4 shrink-0 text-muted" />
        <span>{title}</span>
        {collapsed && count !== null ? (
          <span className="text-xs font-normal text-muted tabular-nums">({count})</span>
        ) : null}
      </button>
    </h2>
  );
}
