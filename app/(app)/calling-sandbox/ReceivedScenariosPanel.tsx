"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDeleteButton } from "@/components/ui/ConfirmDeleteButton";
import { FormError } from "@/components/ui/FormError";
import { moveCountLabel } from "@/lib/callings/sandbox/display";
import type { ReceivedScenario } from "@/lib/callings/sandbox/store";

// "SENT TO YOU" (cs4, D1, P3) — copies another bishopric member sent. Shown at the top of both the
// landing and the started view. Add to my scenarios hands the row to the screen, which copies it into
// this person's own workspace, waits for that save, and only then marks it added. Dismiss asks twice.
//
// After either, the row leaves at once and the page re-reads the list, so a copy that arrived since
// shows up and a stale row never lingers (108-D1).
//
// The sent date is a timestamp, rendered in the WARD's zone (rule 12).

export type ReceivedAction = (item: ReceivedScenario) => Promise<string | undefined>;

export type ReceivedScenariosPanelProps = {
  received: readonly ReceivedScenario[];
  wardTimezone: string;
  onAdd: ReceivedAction;
  onDismiss: ReceivedAction;
};

const ADDED_SENTENCE = "Added to your scenarios — open it from Scenarios.";

function formatSentDate(sentAt: string, wardTimezone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: wardTimezone,
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(sentAt));
}

export function ReceivedScenariosPanel({ received, wardTimezone, onAdd, onDismiss }: ReceivedScenariosPanelProps) {
  const router = useRouter();
  const [hiddenIds, setHiddenIds] = useState<ReadonlySet<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | undefined>();

  const visible = received.filter((item) => !hiddenIds.has(item.id));

  async function run(item: ReceivedScenario, action: ReceivedAction, successMessage: string | undefined) {
    if (busyId !== null) return;
    setBusyId(item.id);
    setMessage(undefined);
    setErrors((current) => {
      const next = { ...current };
      delete next[item.id];
      return next;
    });
    try {
      const error = await action(item);
      if (error) {
        setErrors((current) => ({ ...current, [item.id]: error }));
        return;
      }
      setHiddenIds((current) => new Set([...current, item.id]));
      setMessage(successMessage);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  if (visible.length === 0 && !message) return null;

  return (
    <Card className="p-5">
      <h2 className="mb-3 font-display text-lg font-semibold">Sent to you</h2>
      {message ? (
        <p role="status" className="mb-3 text-sm font-semibold text-pine">
          {message}
        </p>
      ) : null}
      <ul className="flex flex-col gap-2">
        {visible.map((item) => (
          <li key={item.id} className="rounded-lg border border-border bg-surface-raised p-3">
            <p className="text-sm font-semibold break-words">{item.label}</p>
            <p className="text-xs text-muted">
              From {item.senderName ?? "a former bishopric member"} · {formatSentDate(item.sentAt, wardTimezone)} ·{" "}
              {moveCountLabel(item.scenario)}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button disabled={busyId !== null} onClick={() => void run(item, onAdd, ADDED_SENTENCE)}>
                <Plus aria-hidden="true" size={13} />
                {busyId === item.id ? "Adding…" : "Add to my scenarios"}
              </Button>
              <ConfirmDeleteButton
                label="Dismiss"
                disabled={busyId !== null}
                onConfirm={() => void run(item, onDismiss, undefined)}
              />
            </div>
            <FormError message={errors[item.id]} />
          </li>
        ))}
      </ul>
    </Card>
  );
}
