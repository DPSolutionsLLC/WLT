import type { GeneralLinkRecipient } from "@/lib/validation/zoom";
import type { GeneralLinkShare, GeneralLinkStatus } from "@/lib/zoom/generalLink";
import { ZOOM_GENERAL_LINK_SHARE_METHODS, type ZoomGeneralLinkShareMethod } from "@/types/domain";

// The words for the ward's general link and one "General link shared" row (ITER-071). Pure, so the
// wording is tested without a browser. Imports a TYPE and a constant only — this runs in the client
// bundle.

// A date-only "when did this happen" stamp renders in UTC (CLAUDE.md rule 12, second case) — the
// same format as the Invitees rows.
const STAMP_DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

// Buttons pressed, not proof that anything was sent (D3).
const METHOD_WORDS: Record<ZoomGeneralLinkShareMethod, string> = {
  text: "Texted",
  share: "Shared",
  email: "Emailed",
  qr: "Showed QR code",
  download: "Downloaded QR",
  copy: "Copied message",
};

export const NO_GENERAL_LINK_SENTENCE = "No general link saved yet.";

export const GENERAL_LINK_TURNED_OFF_SENTENCE = "The general link is turned off.";

// "Turned off" and "never saved" are both no current link; only a ward that once saved one has turned
// it off (decided walking scenario 108).
export function describeGeneralLinkStatus(status: GeneralLinkStatus, hasEverSaved: boolean): string {
  if (status === null) return hasEverSaved ? GENERAL_LINK_TURNED_OFF_SENTENCE : NO_GENERAL_LINK_SENTENCE;
  const stamp = STAMP_DATE.format(new Date(status.savedAt));
  return status.savedByName ? `Saved by ${status.savedByName} · ${stamp}` : `Saved ${stamp}`;
}

export type GeneralLinkShareRow = {
  id: string;
  forLine: string;
  methodsLine: string;
  byLine: string;
  isOlderLink: boolean;
};

function forLine(share: GeneralLinkShare): string {
  if (share.recipientKind === "person" && share.displayName) return `For ${share.displayName}`;
  if (share.recipientKind === "event" && share.eventName) return `For ${share.eventName} (event)`;
  return "Nobody named";
}

function methodsLine(methods: readonly ZoomGeneralLinkShareMethod[]): string {
  const pressed = ZOOM_GENERAL_LINK_SHARE_METHODS.filter((method) => methods.includes(method));
  if (pressed.length === 0) return "No send button pressed";
  return pressed.map((method) => METHOD_WORDS[method]).join(" · ");
}

function byLine(share: GeneralLinkShare): string {
  const stamp = STAMP_DATE.format(new Date(share.sharedAt));
  const base = share.sharedByName ? `${share.sharedByName} · ${stamp}` : stamp;
  return share.correctedAt ? `${base} · corrected` : base;
}

// "Earlier link" contrasts a row with the CURRENT link, so with none saved no row is marked: every row
// would carry it, which reads as noise (decided walking scenario 108).
export function describeGeneralLinkShare(share: GeneralLinkShare, hasCurrentLink: boolean): GeneralLinkShareRow {
  return {
    id: share.id,
    forLine: forLine(share),
    methodsLine: methodsLine(share.methods),
    byLine: byLine(share),
    isOlderLink: hasCurrentLink && !share.isCurrentLink,
  };
}

// A correction the server accepted, applied to the row on screen at once (defect 108-D1). Rows from
// Show more are not re-read by a page refresh, so without this they kept the old recipient.
export function applyShareCorrection(
  share: GeneralLinkShare,
  recipient: GeneralLinkRecipient,
  correctedAt: string,
): GeneralLinkShare {
  return {
    ...share,
    recipientKind: recipient.kind,
    memberId: recipient.kind === "person" ? recipient.memberId : null,
    displayName: recipient.kind === "person" ? recipient.displayName : null,
    eventName: recipient.kind === "event" ? recipient.eventName : null,
    correctedAt,
  };
}
