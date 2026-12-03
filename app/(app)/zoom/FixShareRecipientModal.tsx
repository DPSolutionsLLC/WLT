"use client";

import { useState } from "react";
import {
  EMPTY_SHARE_RECIPIENT_DRAFT,
  recipientFromDraft,
  ShareRecipientFields,
  type ShareRecipientDraft,
} from "@/app/(app)/zoom/ShareRecipientFields";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/ui/FormError";
import { Modal } from "@/components/ui/Modal";
import type { GeneralLinkShare } from "@/lib/zoom/generalLink";
import type { GeneralLinkRecipient } from "@/lib/validation/zoom";
import type { SessionUser } from "@/types/domain";

// FIX WHO A GENERAL-LINK SHARE WAS FOR (ITER-071, D2). A share is never deleted; any bishopric member
// may correct who it was for, and the audit row names the changed fields only.

export type FixShareRecipientModalProps = {
  share: GeneralLinkShare;
  user: SessionUser;
  onClose: () => void;
  onSaved: (saved: { recipient: GeneralLinkRecipient; changed: boolean }) => void;
};

function draftFromShare(share: GeneralLinkShare): ShareRecipientDraft {
  return {
    ...EMPTY_SHARE_RECIPIENT_DRAFT,
    kind: share.recipientKind,
    personMode: share.recipientKind === "person" && share.memberId === null ? "typed" : "roster",
    memberId: share.memberId,
    displayName: share.displayName ?? "",
    eventName: share.eventName ?? "",
  };
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const parsed = (await response.json()) as { error?: unknown };
    return typeof parsed.error === "string" ? parsed.error : fallback;
  } catch (caught) {
    console.error("Could not read the share route's error response", caught);
    return "The server sent a response this page could not read.";
  }
}

export function FixShareRecipientModal({ share, user, onClose, onSaved }: FixShareRecipientModalProps) {
  const [draft, setDraft] = useState<ShareRecipientDraft>(() => draftFromShare(share));
  const [error, setError] = useState<string | undefined>();
  const [isSaving, setIsSaving] = useState(false);

  const recipient = recipientFromDraft(draft);

  async function save() {
    if (!recipient) return;
    setIsSaving(true);
    setError(undefined);
    try {
      const response = await fetch(`/api/zoom/general-link/shares/${share.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipient }),
      });
      if (!response.ok) {
        throw new Error(await readError(response, "Could not save who it was for. Please try again."));
      }
      const parsed = (await response.json()) as { changedFields?: unknown };
      const changed = Array.isArray(parsed.changedFields) && parsed.changedFields.length > 0;
      onSaved({ recipient, changed });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save who it was for.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Modal isOpen onClose={onClose} title="Who was it for?">
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (recipient && !isSaving) void save();
        }}
      >
        <ShareRecipientFields
          idPrefix="zoom-share-fix"
          user={user}
          draft={draft}
          onChange={setDraft}
          withContact={false}
          disabled={isSaving}
        />

        <FormError message={error} />

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" disabled={!recipient || isSaving}>
            {isSaving ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
