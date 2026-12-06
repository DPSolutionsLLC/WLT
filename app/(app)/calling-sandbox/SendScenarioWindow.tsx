"use client";

import { Send } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/ui/FormError";
import { Modal } from "@/components/ui/Modal";
import type { SandboxCalling, SandboxRecipient, SandboxScenario } from "@/lib/callings/sandbox/types";
import { scenarioForSending } from "@/lib/callings/sandbox/workspaceActions";

// "Send a copy of this scenario" (cs4, D1). One large button per OTHER bishopric member. After a send
// the window stays open on its sentence with Done rather than closing itself (102-D1), so the person
// sees it went. The parent remounts it per opening, so a second send starts fresh.

export type SendTarget = { scenario: SandboxScenario; label: string };

export type SendScenarioWindowProps = {
  target: SendTarget | null;
  customCallings: readonly SandboxCalling[];
  recipients: readonly SandboxRecipient[];
  onClose: () => void;
};

async function readErrorMessage(response: Response): Promise<string> {
  const fallback = "Could not send the scenario. Please try again.";
  try {
    const parsed = (await response.json()) as { error?: unknown };
    return typeof parsed.error === "string" ? parsed.error : fallback;
  } catch {
    return fallback;
  }
}

export function SendScenarioWindow({ target, customCallings, recipients, onClose }: SendScenarioWindowProps) {
  const [sendingTo, setSendingTo] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<SandboxRecipient | null>(null);
  const [error, setError] = useState<string | undefined>();

  async function send(recipient: SandboxRecipient) {
    if (!target || sendingTo !== null) return;
    setSendingTo(recipient.id);
    setError(undefined);
    const copy = scenarioForSending(target.scenario, target.label, customCallings);
    try {
      const response = await fetch("/api/calling-sandbox/sent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientUserId: recipient.id, ...copy }),
      });
      if (!response.ok) {
        setError(await readErrorMessage(response));
        return;
      }
      setSentTo(recipient);
    } catch (sendError) {
      console.error("Sending a calling scenario failed", sendError);
      setError("Could not send the scenario. Check your connection and try again.");
    } finally {
      setSendingTo(null);
    }
  }

  return (
    <Modal isOpen={target !== null} onClose={onClose} title="Send a copy of this scenario">
      <div className="flex flex-col gap-4">
        {sentTo ? (
          <p className="text-sm font-semibold" role="status">
            Sent to {sentTo.name}.
          </p>
        ) : (
          <>
            <p className="text-sm text-muted">They get their own copy to change as they like. Yours stays as it is.</p>
            {target ? <p className="text-sm font-semibold break-words">{target.label}</p> : null}
            {recipients.length === 0 ? (
              <p className="text-sm text-muted">There&apos;s nobody else in the bishopric to send to.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {recipients.map((recipient) => (
                  <Button
                    key={recipient.id}
                    className="min-h-14 justify-start text-base"
                    disabled={sendingTo !== null}
                    onClick={() => void send(recipient)}
                  >
                    <Send aria-hidden="true" size={16} />
                    {sendingTo === recipient.id ? `Sending to ${recipient.name}…` : `Send to ${recipient.name}`}
                  </Button>
                ))}
              </div>
            )}
            <FormError message={error} />
          </>
        )}
        <div className="flex justify-end">
          <Button variant={sentTo ? "primary" : "secondary"} onClick={onClose}>
            {sentTo ? "Done" : "Cancel"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
