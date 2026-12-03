"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/ui/FormError";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";

// PASTE OR CHANGE THE WARD'S GENERAL ZOOM LINK (ITER-071). Never pre-filled: the page does not hold
// the URL, and Change means paste a new one. The other two bishopric members are notified (D4).

export type GeneralLinkModalProps = {
  isOpen: boolean;
  hasLink: boolean;
  onClose: () => void;
  onSaved: () => void;
};

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const parsed = (await response.json()) as { error?: unknown };
    return typeof parsed.error === "string" ? parsed.error : fallback;
  } catch (caught) {
    console.error("Could not read the general link route's error response", caught);
    return "The server sent a response this page could not read.";
  }
}

export function GeneralLinkModal({ isOpen, hasLink, onClose, onSaved }: GeneralLinkModalProps) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [isSaving, setIsSaving] = useState(false);

  function close() {
    setUrl("");
    setError(undefined);
    onClose();
  }

  async function save() {
    setIsSaving(true);
    setError(undefined);
    try {
      const response = await fetch("/api/zoom/general-link", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      if (!response.ok) {
        throw new Error(await readError(response, "Could not save the link. Please try again."));
      }
      onSaved();
      close();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the link.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={close} title={hasLink ? "Change the general link" : "Save the general link"}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (url.trim() !== "" && !isSaving) void save();
        }}
      >
        <div className="flex flex-col gap-1">
          <Input
            id="zoom-general-link-url"
            label="Zoom registration link"
            type="url"
            inputMode="url"
            autoComplete="off"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            maxLength={2000}
            disabled={isSaving}
            required
          />
          <p className="text-xs text-muted">
            The link from Zoom that lets a person register themselves. Anyone with it can sign up to watch.
          </p>
        </div>

        <FormError message={error} />

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={close} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" disabled={url.trim() === "" || isSaving}>
            {isSaving ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
