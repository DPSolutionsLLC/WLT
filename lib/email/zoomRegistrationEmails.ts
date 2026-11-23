import type { SupabaseClient } from "@supabase/supabase-js";
import { listBishopricUsers } from "@/lib/calendar/queries";
import { sendEmails, type SendEmailsResult } from "@/lib/email/sendEmails";
import { resolveSiteUrl } from "@/lib/program/queries";
import { readJoinUrl } from "@/lib/zoom/invitees";
import {
  buildJoinLinkEmail,
  firstNameOf,
  meetingName,
  NO_REPLY_SENTENCE,
} from "@/lib/zoom/joinLinkMessage";
import { DECLINED_STATUS_SENTENCE } from "@/lib/zoom/registrationRow";
import type { Database } from "@/types/database";

// THE ZOOM SIGN-UP EMAILS (ITER-052 z3c, plans/zoom-self-registration.md Tasks 23–24).
//
// SERVER-ONLY: it reaches lib/email/resend.ts, which throws in a browser by design.
//
// Every email is sent AFTER the write it describes and never changes that write's answer. The
// registrant has their status page either way, and the bishopric has the Sign-ups tab.
//
// THE BISHOPRIC EMAIL CARRIES A NAME AND NOTHING ELSE (P14): no phone, email or answer, because
// email is not a private channel. No address, link or token is ever logged; failures are logged
// against the registration id or the user id.
//
// A STATUS-PAGE LINK EXISTS ONLY AT SUBMIT TIME. Only the token's SHA-256 is stored (P6), so the
// emails sent when the bishopric decides later cannot carry it. The approved email carries the
// join link itself, which is what the person needs.

type Client = SupabaseClient<Database>;

export type EmailMessage = { subject: string; text: string; html?: string };

function joinLines(lines: readonly (string | null)[]): string {
  return lines.filter((line): line is string => line !== null).join("\n\n");
}

function greeting(displayName: string): string {
  const firstName = firstNameOf(displayName);
  return firstName ? `Hi ${firstName}` : "Hi";
}

// ---------------------------------------------------------------------------------------------
// THE MESSAGES — pure, so each is tested without a database or a vendor
// ---------------------------------------------------------------------------------------------

export function bishopricNewSignUpEmail(params: {
  displayName: string;
  wardName: string | null;
  approvedAutomatically: boolean;
  siteUrl: string | null;
}): EmailMessage {
  return {
    subject: `New stream sign-up: ${params.displayName}`,
    text: joinLines([
      `${params.displayName} asked for a link to watch ${meetingName(params.wardName)}.`,
      params.approvedAutomatically ? "Approved automatically." : "Waiting for your approval.",
      params.siteUrl === null
        ? "Open Zoom, then Sign-ups, to see the request."
        : `Open Zoom, then Sign-ups, to see the request: ${params.siteUrl}/zoom`,
    ]),
  };
}

export function registrantReceivedEmail(params: {
  displayName: string;
  wardName: string | null;
  statusUrl: string | null;
}): EmailMessage {
  const meeting = meetingName(params.wardName);
  return {
    subject: `We got your request to watch ${meeting}`,
    text: joinLines([
      `${greeting(params.displayName)} — we got your request for a link to watch ${meeting} on Zoom. ` +
        "The bishopric will look at it soon.",
      params.statusUrl === null
        ? "We'll email you once it's approved."
        : `Your own page shows where it stands, and your link will appear there: ${params.statusUrl}`,
      NO_REPLY_SENTENCE,
    ]),
  };
}

export function registrantApprovedEmail(params: {
  displayName: string;
  wardName: string | null;
  joinUrl: string;
}): EmailMessage {
  return buildJoinLinkEmail(params);
}

// Approved while the pool was empty: the link is on its way, and a member of the bishopric gives it.
export function registrantApprovedWaitingEmail(params: {
  displayName: string;
  wardName: string | null;
  statusUrl: string | null;
}): EmailMessage {
  const meeting = meetingName(params.wardName);
  return {
    subject: `You're approved to watch ${meeting}`,
    text: joinLines([
      `${greeting(params.displayName)} — you're approved to watch ${meeting} on Zoom. ` +
        "Your own link is on its way.",
      params.statusUrl === null
        ? "A member of the bishopric will send it to you."
        : `It will appear on your page as soon as it's ready: ${params.statusUrl}`,
      NO_REPLY_SENTENCE,
    ]),
  };
}

// The same neutral sentence as the status page (D2). No reason, ever.
export function registrantDeclinedEmail(params: {
  displayName: string;
  wardName: string | null;
}): EmailMessage {
  return {
    subject: `About your request to watch ${meetingName(params.wardName)}`,
    text: joinLines([`${greeting(params.displayName)} — ${DECLINED_STATUS_SENTENCE}`, NO_REPLY_SENTENCE]),
  };
}

// ---------------------------------------------------------------------------------------------
// READS
// ---------------------------------------------------------------------------------------------

async function readWardName(wardId: string, service: Client): Promise<string | null> {
  const { data, error } = await service.from("wards").select("name").eq("id", wardId).maybeSingle();
  if (error) {
    console.error(`Could not read the ward name for a Zoom sign-up email — ${error.message}`, { wardId });
    throw new Error(`Could not read the ward name: ${error.message}`);
  }
  return data?.name ?? null;
}

// Every serving bishopric member on an active account with an address on file. Keyed by user id.
async function readBishopricRecipients(
  wardId: string,
  service: Client,
): Promise<{ key: string; email: string }[]> {
  const bishopric = await listBishopricUsers(wardId, service);
  if (bishopric.length === 0) return [];

  const { data, error } = await service
    .from("users")
    .select("id, email")
    .in(
      "id",
      bishopric.map((member) => member.id),
    )
    .eq("is_active", true);

  if (error) {
    console.error(`Could not read the bishopric's email addresses — ${error.message}`, { wardId });
    throw new Error(`Could not read the bishopric's email addresses: ${error.message}`);
  }

  return (data ?? []).flatMap((row) =>
    row.email && row.email.trim() !== "" ? [{ key: row.id, email: row.email }] : [],
  );
}

async function messageForApproved(
  params: {
    wardId: string;
    displayName: string;
    wardName: string | null;
    inviteeId: string | null;
    statusUrl: string | null;
  },
  service: Client,
): Promise<EmailMessage> {
  const joinUrl = params.inviteeId
    ? await readJoinUrl({ wardId: params.wardId, inviteeId: params.inviteeId }, service)
    : null;
  return joinUrl
    ? registrantApprovedEmail({ displayName: params.displayName, wardName: params.wardName, joinUrl })
    : registrantApprovedWaitingEmail({
        displayName: params.displayName,
        wardName: params.wardName,
        statusUrl: params.statusUrl,
      });
}

function sendToRegistrant(
  registrationId: string,
  email: string,
  message: EmailMessage,
): Promise<SendEmailsResult> {
  return sendEmails({
    to: [{ key: registrationId, email }],
    ...message,
    logLabel: "a Zoom sign-up email to the registrant",
  });
}

// ---------------------------------------------------------------------------------------------
// THE SENDS
// ---------------------------------------------------------------------------------------------

// After a public sign-up is saved. Never throws, and the public never hears about a failure: they
// have their status page either way. With approvals needed — approvals on, or held by a cap — the
// bishopric is always emailed; an automatic approval emails them only if the ward asked for it.
export async function emailAfterSubmit(
  params: {
    wardId: string;
    registrationId: string;
    displayName: string;
    registrantEmail: string | null;
    status: "pending" | "approved";
    inviteeId: string | null;
    statusUrl: string | null;
    emailBishopricOnNew: boolean;
  },
  service: Client,
): Promise<void> {
  try {
    const wardName = await readWardName(params.wardId, service);
    const approved = params.status === "approved";

    if (params.registrantEmail) {
      const message = approved
        ? await messageForApproved({ ...params, wardName }, service)
        : registrantReceivedEmail({
            displayName: params.displayName,
            wardName,
            statusUrl: params.statusUrl,
          });
      await sendToRegistrant(params.registrationId, params.registrantEmail, message);
    }

    if (!approved || params.emailBishopricOnNew) {
      await sendEmails({
        to: await readBishopricRecipients(params.wardId, service),
        ...bishopricNewSignUpEmail({
          displayName: params.displayName,
          wardName,
          approvedAutomatically: approved,
          siteUrl: resolveSiteUrl(),
        }),
        logLabel: "a new Zoom sign-up email to the bishopric",
      });
    }
  } catch (error) {
    console.error("Could not send the emails for a new Zoom sign-up", {
      wardId: params.wardId,
      registrationId: params.registrationId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

// After the bishopric approves or declines. Returns one sentence for the person who pressed the
// button, or null when there is nothing to say (sent, or no address on file). Never throws.
export async function emailRegistrantAfterDecision(
  params: {
    wardId: string;
    registrationId: string;
    displayName: string;
    registrantEmail: string | null;
    decision: "approved" | "declined";
    inviteeId: string | null;
  },
  service: Client,
): Promise<string | null> {
  if (!params.registrantEmail) return null;

  try {
    const wardName = await readWardName(params.wardId, service);
    const message =
      params.decision === "approved"
        ? await messageForApproved({ ...params, wardName, statusUrl: null }, service)
        : registrantDeclinedEmail({ displayName: params.displayName, wardName });

    const result = await sendToRegistrant(params.registrationId, params.registrantEmail, message);
    return describeRegistrantEmailProblem(params.displayName, result);
  } catch (error) {
    console.error("Could not email a Zoom sign-up about the bishopric's decision", {
      wardId: params.wardId,
      registrationId: params.registrationId,
      error: error instanceof Error ? error.message : String(error),
    });
    return `The email to ${params.displayName} couldn't be sent. Their status page shows it either way.`;
  }
}

export function describeRegistrantEmailProblem(
  displayName: string,
  result: SendEmailsResult,
): string | null {
  if (result.notConfigured) {
    return `Email isn't set up yet, so ${displayName} wasn't emailed. Their status page shows it either way.`;
  }
  if (result.failed.length > 0) {
    return `The email to ${displayName} couldn't be sent. Their status page shows it either way.`;
  }
  return null;
}
