"use client";

import { useId, useRef, useState, useSyncExternalStore } from "react";
import { QrCodeFigure } from "@/app/(app)/zoom/QrCodeFigure";
import {
  EMPTY_SHARE_RECIPIENT_DRAFT,
  recipientFromDraft,
  ShareRecipientFields,
  type ShareRecipientDraft,
} from "@/app/(app)/zoom/ShareRecipientFields";
import { SmsHandoff } from "@/components/assignments/SmsHandoff";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/ui/FormError";
import type { GeneralLinkRecipient } from "@/lib/validation/zoom";
import { buildEventInviteMessage, buildGeneralLinkGreeting } from "@/lib/zoom/generalLinkMessage";
import type { SessionUser, ZoomGeneralLinkShareMethod } from "@/types/domain";

// SHARING THE WARD'S GENERAL ZOOM LINK (ITER-071; ITER-067's event invite): who it is for, then the
// same send buttons as a personal link — Text it, Share, Show QR code (with Download PNG), Email it.
// For an event, Show QR code leads and an editable ready-made message sits below with Copy.
//
// The URL lives only in this component's state. It is never logged, never stored in the browser and
// never put in a query string; Email it sends the VERSION id, and the server reads the link itself.
//
// EVERY SEND BUTTON PRESSED IS RECORDED (D3), never the window opening: the first press creates the
// share and later presses add to it. The calls run one after another through a promise chain, so two
// quick taps cannot make two rows. A record failure never blocks the send.

type Mode = "text" | "qr" | null;
type EmailState = "idle" | "sending" | "sent";
type Link = { id: string; url: string };

const RECORD_FAILED = "Sent, but this share could not be recorded.";

function subscribeToNothing(): () => void {
  return () => {};
}

function readCanShare(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.share === "function";
}

function readServerCanShare(): boolean {
  return false;
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const parsed = (await response.json()) as { error?: unknown };
    return typeof parsed.error === "string" ? parsed.error : fallback;
  } catch (caught) {
    console.error("Could not read the general link route's error response", caught);
    return fallback;
  }
}

function orNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export type GeneralLinkHandoffProps = {
  user: SessionUser;
  wardName: string | null;
  onRecorded: () => void;
};

export function GeneralLinkHandoff({ user, wardName, onRecorded }: GeneralLinkHandoffProps) {
  const [draft, setDraft] = useState<ShareRecipientDraft>(EMPTY_SHARE_RECIPIENT_DRAFT);
  const [link, setLink] = useState<Link | null>(null);
  const [recipient, setRecipient] = useState<GeneralLinkRecipient | null>(null);
  const [isOpening, setIsOpening] = useState(false);
  const [mode, setMode] = useState<Mode>(null);
  const [error, setError] = useState<string | undefined>();
  const [recordError, setRecordError] = useState<string | undefined>();
  const [emailState, setEmailState] = useState<EmailState>("idle");
  const [eventMessage, setEventMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const messageId = useId();

  const chain = useRef<Promise<void>>(Promise.resolve());
  const shareIdRef = useRef<string | null>(null);

  const canShare = useSyncExternalStore(subscribeToNothing, readCanShare, readServerCanShare);

  async function proceed() {
    const chosen = recipientFromDraft(draft);
    if (!chosen) return;
    setIsOpening(true);
    setError(undefined);
    try {
      const response = await fetch("/api/zoom/general-link", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(await readError(response, "Could not open the general link. Please try again."));
      }
      setLink((await response.json()) as Link);
      setRecipient(chosen);
      if (chosen.kind === "event") setEventMessage(buildEventInviteMessage({ eventName: chosen.eventName }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not open the general link.");
    } finally {
      setIsOpening(false);
    }
  }

  async function writeRecord(method: ZoomGeneralLinkShareMethod, generalLinkId: string, who: GeneralLinkRecipient) {
    const shareId = shareIdRef.current;
    const response = shareId
      ? await fetch(`/api/zoom/general-link/shares/${shareId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ addMethod: method }),
        })
      : await fetch("/api/zoom/general-link/shares", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ recipient: who, method, generalLinkId }),
        });
    if (!response.ok) throw new Error(await readError(response, RECORD_FAILED));
    if (!shareId) {
      const parsed = (await response.json()) as { shareId: string };
      shareIdRef.current = parsed.shareId;
    }
    onRecorded();
  }

  function record(method: ZoomGeneralLinkShareMethod): Promise<void> {
    if (!link || !recipient) return chain.current;
    const generalLinkId = link.id;
    const who = recipient;
    chain.current = chain.current.then(() =>
      writeRecord(method, generalLinkId, who).catch((caught: unknown) => {
        console.error("Could not record a general Zoom link share", caught instanceof Error ? caught.message : caught);
        setRecordError(RECORD_FAILED);
      }),
    );
    return chain.current;
  }

  if (!link || !recipient) {
    return (
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (recipientFromDraft(draft) && !isOpening) void proceed();
        }}
      >
        <ShareRecipientFields
          idPrefix="zoom-general"
          user={user}
          draft={draft}
          onChange={setDraft}
          withContact
          disabled={isOpening}
        />
        <FormError message={error} />
        <div className="flex justify-end">
          <Button type="submit" disabled={!recipientFromDraft(draft) || isOpening}>
            {isOpening ? "Opening…" : "Continue"}
          </Button>
        </div>
      </form>
    );
  }

  const isEvent = recipient.kind === "event";
  const displayName = recipient.kind === "person" ? recipient.displayName : null;
  const eventName = recipient.kind === "event" ? recipient.eventName : null;
  const phone = orNull(draft.phone);
  const email = orNull(draft.email);
  const leadText = isEvent ? eventMessage : buildGeneralLinkGreeting({ displayName, wardName });
  const buttonClass = "flex-1 basis-0 px-2";

  function showText() {
    setError(undefined);
    setMode("text");
    void record("text");
  }

  function showQr() {
    setError(undefined);
    setMode("qr");
    void record("qr");
  }

  async function share() {
    if (!link) return;
    setError(undefined);
    try {
      await navigator.share({ text: leadText, url: link.url });
      void record("share");
    } catch (caught) {
      if (isAbort(caught)) return;
      console.error("Could not open the share sheet for the general Zoom link", caught);
      setError("This phone would not open its share sheet. Use Text it or Show QR code instead.");
    }
  }

  async function copyMessage() {
    setCopied(false);
    setError(undefined);
    try {
      await navigator.clipboard.writeText(eventMessage);
      setCopied(true);
      void record("copy");
    } catch (caught) {
      console.error("Could not copy the event invite message", caught);
      setError("This device wouldn't copy the message. Select it and copy it by hand.");
    }
  }

  async function sendEmail() {
    if (!link || !recipient || !email) return;
    setError(undefined);
    setEmailState("sending");
    await chain.current;
    try {
      const response = await fetch("/api/zoom/general-link/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          generalLinkId: link.id,
          to: email,
          recipient,
          ...(shareIdRef.current ? { shareId: shareIdRef.current } : {}),
        }),
      });
      if (!response.ok) {
        throw new Error(await readError(response, "The email could not be sent. Please try again."));
      }
      const parsed = (await response.json()) as { shareId: string | null; warning?: string };
      if (parsed.shareId) {
        shareIdRef.current = parsed.shareId;
        onRecorded();
      }
      if (parsed.warning) setRecordError(parsed.warning);
      setEmailState("sent");
    } catch (caught) {
      console.error("Could not email the general Zoom link", caught instanceof Error ? caught.message : caught);
      setError(caught instanceof Error ? caught.message : "The email could not be sent.");
      setEmailState("idle");
    }
  }

  const textButton = (
    <Button key="text" className={buttonClass} variant={mode === "text" ? "primary" : "secondary"} aria-pressed={mode === "text"} onClick={showText}>
      Text it
    </Button>
  );
  const shareButton = canShare ? (
    <Button key="share" className={buttonClass} variant="secondary" onClick={() => void share()}>
      Share
    </Button>
  ) : null;
  const qrButton = (
    <Button key="qr" className={buttonClass} variant={mode === "qr" ? "primary" : "secondary"} aria-pressed={mode === "qr"} onClick={showQr}>
      Show QR code
    </Button>
  );

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-foreground">
        The ward&apos;s general link
        {displayName ? ` for ${displayName}` : eventName ? ` for the ${eventName}` : ""}. Send it now:
      </p>

      <div className="flex gap-2">{isEvent ? [qrButton, textButton, shareButton] : [textButton, shareButton, qrButton]}</div>

      <div className="flex flex-col gap-1">
        <Button variant="secondary" disabled={email === null || emailState === "sending"} onClick={() => void sendEmail()}>
          {emailState === "sending" ? "Emailing…" : emailState === "sent" ? "Email it again" : "Email it"}
        </Button>
        {email === null ? (
          <p className="text-sm text-muted">No email address was given.</p>
        ) : emailState === "sent" ? (
          <p role="status" className="text-sm text-foreground">
            Emailed.
          </p>
        ) : null}
      </div>

      <FormError message={error} />
      {recordError ? <p className="text-sm text-warning">{recordError}</p> : null}

      {mode === "text" && phone === null ? (
        <SmsHandoff phone={null} body={`${leadText}\n\n${link.url}`} subject="person" />
      ) : null}

      {mode === "text" && phone !== null ? (
        <ol className="flex flex-col gap-4">
          <li className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-foreground">1. Send the greeting</p>
            <SmsHandoff phone={phone} body={leadText} subject="person" />
          </li>
          <li className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-foreground">2. Then send the link on its own</p>
            <SmsHandoff phone={phone} body={link.url} subject="person" />
          </li>
        </ol>
      ) : null}

      {mode === "qr" ? (
        <QrCodeFigure
          url={link.url}
          alt={eventName ? `QR code for the ${eventName} on Zoom` : "QR code for the ward's Zoom link"}
          caption={isEvent ? "Print this, or have people scan it with their phone camera." : "Have them scan this with their phone camera."}
          downloadLabel={eventName ?? displayName}
          onDownload={() => void record("download")}
        />
      ) : null}

      {isEvent ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={messageId} className="text-sm font-medium text-foreground">
            Message to print or send with it
          </label>
          <textarea
            id={messageId}
            rows={4}
            maxLength={1000}
            value={eventMessage}
            onChange={(event) => {
              setEventMessage(event.target.value);
              setCopied(false);
            }}
            className="min-h-11 rounded-md border border-border bg-surface-raised px-3 py-2 text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          />
          <Button variant="secondary" className="self-start" onClick={() => void copyMessage()}>
            {copied ? "Message copied" : "Copy message"}
          </Button>
        </div>
      ) : null}

      <p className="break-all text-xs text-muted">{link.url}</p>
    </div>
  );
}
