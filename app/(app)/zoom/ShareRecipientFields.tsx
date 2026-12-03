"use client";

import { useQuery } from "@tanstack/react-query";
import { memberDisplayName } from "@/app/(app)/zoom/InviteeFields";
import { MEMBERS_QUERY_KEY, MemberPicker, resolvePickerFilter } from "@/components/roster/MemberPicker";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { Member } from "@/lib/roster/queries";
import type { GeneralLinkRecipient } from "@/lib/validation/zoom";
import type { SessionUser, ZoomGeneralLinkRecipientKind } from "@/types/domain";

// WHO THE WARD'S GENERAL ZOOM LINK IS FOR (ITER-071): nobody named, a person (a roster member or a
// typed name), or an event. Shared by the general hand-out and Fix who for, so the two cannot
// drift. Phone and email are asked only on the hand-out — they are used to send, never stored (A5).

export type ShareRecipientDraft = {
  kind: ZoomGeneralLinkRecipientKind;
  personMode: "roster" | "typed";
  memberId: string | null;
  displayName: string;
  eventName: string;
  phone: string;
  email: string;
};

export const EMPTY_SHARE_RECIPIENT_DRAFT: ShareRecipientDraft = {
  kind: "person",
  personMode: "roster",
  memberId: null,
  displayName: "",
  eventName: "",
  phone: "",
  email: "",
};

// Null while the draft names nobody it says it names.
export function recipientFromDraft(draft: ShareRecipientDraft): GeneralLinkRecipient | null {
  if (draft.kind === "nobody") return { kind: "nobody" };
  if (draft.kind === "event") {
    const eventName = draft.eventName.trim();
    return eventName === "" ? null : { kind: "event", eventName };
  }
  const displayName = draft.displayName.trim();
  return displayName === "" ? null : { kind: "person", memberId: draft.memberId, displayName };
}

const KIND_LABELS: Record<ZoomGeneralLinkRecipientKind, string> = {
  nobody: "Nobody named",
  person: "A person",
  event: "An event",
};

export type ChoiceRowProps<T extends string> = {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
};

// LinkHandoff's pressed-button row, with radio semantics: one choice, the chosen one solid.
export function ChoiceRow<T extends string>({ label, options, value, onChange, disabled }: ChoiceRowProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-2">
      {options.map((option) => (
        <Button
          key={option.value}
          role="radio"
          aria-checked={option.value === value}
          variant={option.value === value ? "primary" : "secondary"}
          className="flex-1 basis-0 px-2"
          disabled={disabled}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </Button>
      ))}
    </div>
  );
}

async function fetchActiveMembers(statuses: readonly string[]): Promise<Member[]> {
  const params = new URLSearchParams();
  for (const status of statuses) params.append("status", status);
  const response = await fetch(`/api/members?${params.toString()}`);
  let payload: { members?: unknown; error?: unknown };
  try {
    payload = (await response.json()) as typeof payload;
  } catch (caught) {
    console.error("Could not read the ward's members for a Zoom share", caught);
    throw new Error("The server sent a response this page could not read.");
  }
  if (!response.ok) {
    throw new Error(typeof payload.error === "string" ? payload.error : "Could not load the ward's members.");
  }
  return (payload.members ?? []) as Member[];
}

export type ShareRecipientFieldsProps = {
  idPrefix: string;
  user: SessionUser;
  draft: ShareRecipientDraft;
  onChange: (draft: ShareRecipientDraft) => void;
  withContact: boolean;
  disabled?: boolean;
};

const LINK_BUTTON_CLASS =
  "min-h-11 self-start text-sm font-medium text-primary underline-offset-2 hover:underline " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export function ShareRecipientFields({
  idPrefix,
  user,
  draft,
  onChange,
  withContact,
  disabled = false,
}: ShareRecipientFieldsProps) {
  const pickerFilter = resolvePickerFilter({ value: [], onChange: () => {}, user, wholeWard: true }, user);
  const membersQuery = useQuery({
    queryKey: [MEMBERS_QUERY_KEY, pickerFilter],
    queryFn: () => fetchActiveMembers(pickerFilter.statuses ?? ["active"]),
    enabled: draft.kind === "person" && draft.personMode === "roster",
  });

  function pickMember(memberIds: string[]) {
    const memberId = memberIds[0] ?? null;
    if (memberId === null) {
      onChange({ ...draft, memberId: null, displayName: "" });
      return;
    }
    const member = membersQuery.data?.find((candidate) => candidate.id === memberId);
    onChange({
      ...draft,
      memberId,
      displayName: member ? memberDisplayName(member) : draft.displayName,
      phone: draft.phone.trim() === "" && member?.phone ? member.phone : draft.phone,
      email: draft.email.trim() === "" && member?.email ? member.email : draft.email,
    });
  }

  function switchPersonMode(personMode: "roster" | "typed") {
    onChange({ ...draft, personMode, memberId: null, displayName: "" });
  }

  return (
    <div className="flex flex-col gap-4">
      <ChoiceRow
        label="Who is it for?"
        options={(["person", "event", "nobody"] as const).map((value) => ({ value, label: KIND_LABELS[value] }))}
        value={draft.kind}
        onChange={(kind) => onChange({ ...draft, kind })}
        disabled={disabled}
      />

      {draft.kind === "event" ? (
        <Input
          id={`${idPrefix}-event`}
          label="The event's name"
          placeholder="Primary Program"
          value={draft.eventName}
          onChange={(event) => onChange({ ...draft, eventName: event.target.value })}
          maxLength={120}
          autoComplete="off"
          disabled={disabled}
          required
        />
      ) : null}

      {draft.kind === "person" && draft.personMode === "roster" ? (
        <div className="flex flex-col gap-1">
          <MemberPicker
            value={draft.memberId === null ? [] : [draft.memberId]}
            onChange={pickMember}
            user={user}
            multiple={false}
            wholeWard
            mode="inline"
            label="Who is it for?"
            disabled={disabled}
          />
          {membersQuery.isError ? (
            <p role="alert" className="text-sm text-danger">
              {membersQuery.error instanceof Error ? membersQuery.error.message : "Could not load the ward's members."}
            </p>
          ) : null}
          <button type="button" onClick={() => switchPersonMode("typed")} disabled={disabled} className={LINK_BUTTON_CLASS}>
            Not on the roster? Type their name
          </button>
        </div>
      ) : null}

      {draft.kind === "person" && draft.personMode === "typed" ? (
        <div className="flex flex-col gap-1">
          <Input
            id={`${idPrefix}-name`}
            label="Their name"
            value={draft.displayName}
            onChange={(event) => onChange({ ...draft, memberId: null, displayName: event.target.value })}
            maxLength={120}
            autoComplete="off"
            disabled={disabled}
            required
          />
          <button type="button" onClick={() => switchPersonMode("roster")} disabled={disabled} className={LINK_BUTTON_CLASS}>
            Pick from the roster instead
          </button>
        </div>
      ) : null}

      {withContact && draft.kind === "person" ? (
        <>
          <Input
            id={`${idPrefix}-phone`}
            label="Phone (optional)"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={draft.phone}
            onChange={(event) => onChange({ ...draft, phone: event.target.value })}
            maxLength={40}
            disabled={disabled}
          />
          <Input
            id={`${idPrefix}-email`}
            label="Email (optional)"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={draft.email}
            onChange={(event) => onChange({ ...draft, email: event.target.value })}
            maxLength={254}
            disabled={disabled}
          />
          <p className="text-xs text-muted">Used to send it now. Not saved.</p>
        </>
      ) : null}

      {withContact && draft.kind !== "person" ? (
        <Input
          id={`${idPrefix}-email`}
          label="Email it to (optional)"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={draft.email}
          onChange={(event) => onChange({ ...draft, email: event.target.value })}
          maxLength={254}
          disabled={disabled}
        />
      ) : null}
    </div>
  );
}
