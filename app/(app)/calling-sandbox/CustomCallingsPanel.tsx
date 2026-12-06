"use client";

import { Lock, Plus } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { SandboxCalling, SandboxWorkspace } from "@/lib/callings/sandbox/types";
import {
  createCustomCalling,
  markEnteredInLcr,
  renameCustomCalling,
  type SandboxDispatch,
} from "@/lib/callings/sandbox/workspaceActions";

// Custom callings: one the ward list does not have yet, or another seat of a many-holder title (P5).
// The form is the prototype's, on Step 1 ("Add to selection") and in the vacant pool ("Add to pool").
// A custom calling stays renamable until it is marked entered in LCR.

export const TEXT_INPUT_CLASSES =
  "min-h-11 min-w-0 rounded-md border border-border bg-surface-raised px-3 py-2 text-base text-foreground " +
  "placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary " +
  "disabled:text-muted";

export function CustomCallingForm({
  submitLabel,
  dispatch,
  onAdded,
  beforeOpen,
}: {
  submitLabel: string;
  dispatch: SandboxDispatch;
  onAdded?: (calling: SandboxCalling) => void;
  beforeOpen?: () => boolean;
}) {
  const titleId = useId();
  const orgId = useId();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [org, setOrg] = useState("");

  function close() {
    setOpen(false);
    setTitle("");
    setOrg("");
  }

  function submit() {
    if (title.trim() === "") return;
    const next = dispatch((workspace, context) => createCustomCalling(workspace, context, title, org));
    const added = next.customCallings[next.customCallings.length - 1];
    close();
    if (added) onAdded?.(added);
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          if (beforeOpen && !beforeOpen()) return;
          setOpen(true);
        }}
        className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm text-pine"
      >
        <Plus aria-hidden="true" size={13} /> Add a custom calling
      </button>
    );
  }

  return (
    <div className="mt-2 flex max-w-sm flex-col gap-2 rounded-lg border border-border bg-background p-3">
      <label htmlFor={titleId} className="sr-only">
        Calling name
      </label>
      <input
        id={titleId}
        className={TEXT_INPUT_CLASSES}
        autoFocus
        placeholder="Calling name"
        value={title}
        maxLength={200}
        onChange={(event) => setTitle(event.target.value)}
      />
      <label htmlFor={orgId} className="sr-only">
        Organization (optional)
      </label>
      <input
        id={orgId}
        className={TEXT_INPUT_CLASSES}
        placeholder="Organization (optional)"
        value={org}
        maxLength={200}
        onChange={(event) => setOrg(event.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        <Button onClick={submit} disabled={title.trim() === ""}>
          {submitLabel}
        </Button>
        <Button variant="secondary" onClick={close}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function CustomCallingRow({ calling, dispatch }: { calling: SandboxCalling; dispatch: SandboxDispatch }) {
  const inputId = useId();
  const [draft, setDraft] = useState(calling.title);

  // A rename is one undo step: it is applied when the field is left or Enter is pressed, never per
  // keystroke (prototype bug 9's sibling).
  function commit() {
    if (draft.trim() === "" || draft.trim() === calling.title) {
      setDraft(calling.title);
      return;
    }
    dispatch((workspace, context) => renameCustomCalling(workspace, context, calling.id, draft));
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") event.currentTarget.blur();
  }

  return (
    <li className="flex flex-wrap items-center gap-2">
      <label htmlFor={inputId} className="sr-only">
        Custom calling name
      </label>
      <input
        id={inputId}
        value={draft}
        maxLength={200}
        disabled={calling.enteredInLcr}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={onKeyDown}
        className={`${TEXT_INPUT_CLASSES} flex-1`}
      />
      {calling.enteredInLcr ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-gold-soft px-2 py-0.5 text-xs font-semibold text-gold">
          <Lock aria-hidden="true" size={11} /> entered in LCR
        </span>
      ) : (
        <Button
          variant="secondary"
          onClick={() => dispatch((workspace, context) => markEnteredInLcr(workspace, context, calling.id))}
        >
          Mark entered in LCR
        </Button>
      )}
    </li>
  );
}

export function CustomCallingsPanel({
  workspace,
  dispatch,
}: {
  workspace: SandboxWorkspace;
  dispatch: SandboxDispatch;
}) {
  if (workspace.customCallings.length === 0) return null;
  return (
    <Card>
      <p className="text-xs text-muted">Custom callings you&apos;ve added</p>
      <h2 className="mb-3 font-display text-base font-semibold">Editable until entered in LCR</h2>
      <ul className="flex flex-col gap-2">
        {workspace.customCallings.map((calling) => (
          <CustomCallingRow key={`${calling.id}:${calling.title}`} calling={calling} dispatch={dispatch} />
        ))}
      </ul>
    </Card>
  );
}
