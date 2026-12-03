import { escapeHtml, firstNameOf, meetingName, NO_REPLY_SENTENCE, type JoinLinkEmail } from "@/lib/zoom/joinLinkMessage";

// The words a leader sends with the ward's GENERAL Zoom link (ITER-071) or prints beside its QR code
// for an event (ITER-067). Pure, and imports only joinLinkMessage.ts, which is itself import-free, so
// the hand-out window builds them in the browser.
//
// Unlike a personal link, the general link is MADE to be passed around: these words invite sharing
// and never say "just for you". A text still sends the greeting and the link as two messages, and
// the email still puts the link behind a button (plans/zoom-link-email-and-text.md).

const EMAIL_BUTTON_LABEL = "Watch on Zoom";

const ZOOM_ASKS = "Zoom will ask for your name and email the first time.";
const PLEASE_SHARE = "You're welcome to share it with anyone who'd like to come.";

function greetingLine(displayName: string | null): string {
  const firstName = displayName ? firstNameOf(displayName) : null;
  return firstName ? `Hi ${firstName}` : "Hi";
}

function watchWhat(eventName: string | null, wardName: string | null): string {
  return eventName ? `the ${eventName}` : meetingName(wardName);
}

export function buildGeneralLinkGreeting({
  displayName,
  wardName,
}: {
  displayName: string | null;
  wardName: string | null;
}): string {
  return (
    `${greetingLine(displayName)} — here is the link to watch ${meetingName(wardName)} on Zoom. ` +
    `${ZOOM_ASKS} ${PLEASE_SHARE}`
  );
}

// The ready-made words for a printed event invite. The leader edits them before copying.
export function buildEventInviteMessage({ eventName }: { eventName: string }): string {
  return (
    `Scan to watch the ${eventName.trim()} on Zoom. ` +
    "Please share this with anyone who would like to come closer to the Savior."
  );
}

export function buildGeneralLinkEmail({
  displayName,
  eventName,
  wardName,
  url,
}: {
  displayName: string | null;
  eventName: string | null;
  wardName: string | null;
  url: string;
}): JoinLinkEmail {
  const watching = watchWhat(eventName, wardName);
  const subject = `The link to watch ${watching} on Zoom`;
  const opening = `${greetingLine(displayName)} — here is the link to watch ${watching} on Zoom.`;

  const html = [
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#1f2937">',
    `<p>${escapeHtml(opening)}</p>`,
    '<p style="margin:24px 0">',
    `<a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 20px;border-radius:8px;` +
      `background:#1d4ed8;color:#ffffff;font-weight:bold;text-decoration:none">${EMAIL_BUTTON_LABEL}</a>`,
    "</p>",
    `<p>${escapeHtml(`${ZOOM_ASKS} ${PLEASE_SHARE}`)}</p>`,
    `<p style="font-size:13px;color:#6b7280">${escapeHtml(NO_REPLY_SENTENCE)}</p>`,
    "</div>",
  ].join("");

  const text = `${opening}\n\n${EMAIL_BUTTON_LABEL}: ${url}\n\n${ZOOM_ASKS} ${PLEASE_SHARE}\n\n${NO_REPLY_SENTENCE}`;

  return { subject, html, text };
}
