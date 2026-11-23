import { emailConfiguration, getResendClient } from "@/lib/email/resend";

// "SEND THIS EMAIL TO THESE PEOPLE", ONCE (ITER-052 z3c, plans/zoom-self-registration.md Task 22).
//
// SERVER-ONLY: it imports lib/email/resend.ts, which throws in a browser by design.
//
// Each recipient carries an opaque `key` — a user id or a registration id — and only the key is
// ever logged, never the address (rule 8's spirit). One refusal does not stop the others, and
// nothing here throws: the caller's write already happened, and an email is the courtesy on top.
//
// This is the loop lib/email/musicEmails.ts runs. Music does not call it yet — moving music over is
// a follow-up, recorded in the retro rather than done inside this feature.

export type EmailRecipient = { key: string; email: string };

export type SendEmailsResult = {
  sent: string[];
  failed: { key: string; reason: string }[];
  notConfigured: boolean;
};

export async function sendEmails(params: {
  to: readonly EmailRecipient[];
  subject: string;
  text: string;
  html?: string;
  // Names the kind of email in a log line, e.g. "a Zoom sign-up email".
  logLabel: string;
}): Promise<SendEmailsResult> {
  const result: SendEmailsResult = { sent: [], failed: [], notConfigured: false };
  if (params.to.length === 0) return result;

  const configuration = emailConfiguration();
  if (!configuration.configured) {
    result.notConfigured = true;
    return result;
  }

  let client;
  try {
    client = getResendClient();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(`Could not start sending ${params.logLabel} — ${reason}`);
    result.failed = params.to.map((recipient) => ({ key: recipient.key, reason }));
    return result;
  }

  for (const recipient of params.to) {
    try {
      const { error } = await client.emails.send({
        from: configuration.fromAddress,
        to: [recipient.email],
        subject: params.subject,
        text: params.text,
        ...(params.html === undefined ? {} : { html: params.html }),
      });

      if (error) {
        console.error(`Resend refused ${params.logLabel} — ${error.message}`, {
          name: error.name,
          key: recipient.key,
        });
        result.failed.push({ key: recipient.key, reason: error.message });
        continue;
      }

      result.sent.push(recipient.key);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      console.error(`Could not send ${params.logLabel} — ${reason}`, { key: recipient.key });
      result.failed.push({ key: recipient.key, reason });
    }
  }

  return result;
}
