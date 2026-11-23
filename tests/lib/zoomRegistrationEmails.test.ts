// @vitest-environment node
//
// The Zoom sign-up emails' words (ITER-052 z3c). Pure builders only; the sends are covered by the
// route suites with Resend mocked.

import { describe, expect, it } from "vitest";
import {
  bishopricNewSignUpEmail,
  describeRegistrantEmailProblem,
  registrantApprovedEmail,
  registrantApprovedWaitingEmail,
  registrantDeclinedEmail,
  registrantReceivedEmail,
} from "@/lib/email/zoomRegistrationEmails";
import { DECLINED_STATUS_SENTENCE } from "@/lib/zoom/registrationRow";

const SITE = "https://wards.example.org";
const STATUS_URL = `${SITE}/public/buffalo-stream/status/secret-token-value`;
const JOIN_URL = "https://example.zoom.us/j/123456?tk=private";

function wholeMessage(message: { subject: string; text: string; html?: string }): string {
  return `${message.subject}\n${message.text}\n${message.html ?? ""}`;
}

describe("bishopricNewSignUpEmail", () => {
  it("names the person, says it is waiting, and links to Zoom", () => {
    const message = bishopricNewSignUpEmail({
      displayName: "Ann Lee",
      wardName: "Buffalo Ward",
      approvedAutomatically: false,
      siteUrl: SITE,
    });

    expect(message.subject).toBe("New stream sign-up: Ann Lee");
    expect(message.text).toContain("Ann Lee asked for a link to watch Buffalo Ward sacrament meeting.");
    expect(message.text).toContain("Waiting for your approval.");
    expect(message.text).toContain(`${SITE}/zoom`);
  });

  it("says when it was approved automatically", () => {
    const message = bishopricNewSignUpEmail({
      displayName: "Ann Lee",
      wardName: "Buffalo Ward",
      approvedAutomatically: true,
      siteUrl: SITE,
    });
    expect(message.text).toContain("Approved automatically.");
    expect(message.text).not.toContain("Waiting for your approval.");
  });

  it("drops the link, not the instruction, when no site URL is configured", () => {
    const message = bishopricNewSignUpEmail({
      displayName: "Ann Lee",
      wardName: "Buffalo Ward",
      approvedAutomatically: false,
      siteUrl: null,
    });
    expect(message.text).toContain("Open Zoom, then Sign-ups");
    expect(message.text).not.toContain("http");
  });

  it("can carry nothing but the name — it takes no phone, email or answer at all (P14)", () => {
    const message = bishopricNewSignUpEmail({
      displayName: "Ann Lee",
      wardName: "Buffalo Ward",
      approvedAutomatically: false,
      siteUrl: SITE,
    });
    const text = wholeMessage(message);
    expect(text).not.toMatch(/\d{3}[-) ]\d{3}/);
    expect(text).not.toContain("@");
    expect(text).not.toContain("status");
  });
});

describe("registrantReceivedEmail", () => {
  it("greets by first name and carries their status page", () => {
    const message = registrantReceivedEmail({
      displayName: "Ann Lee",
      wardName: "Buffalo Ward",
      statusUrl: STATUS_URL,
    });
    expect(message.subject).toBe("We got your request to watch Buffalo Ward sacrament meeting");
    expect(message.text).toMatch(/^Hi Ann — /);
    expect(message.text).toContain(STATUS_URL);
  });

  it("drops the status link with no site URL and says they will be emailed", () => {
    const message = registrantReceivedEmail({ displayName: "Ann Lee", wardName: null, statusUrl: null });
    expect(message.text).not.toContain("http");
    expect(message.text).toContain("We'll email you once it's approved.");
    expect(message.subject).toContain("our sacrament meeting");
  });
});

describe("registrantApprovedEmail", () => {
  it("is the Email it message: the join link behind a button and in full in the text", () => {
    const message = registrantApprovedEmail({
      displayName: "Ann Lee",
      wardName: "Buffalo Ward",
      joinUrl: JOIN_URL,
    });
    expect(message.text).toContain(JOIN_URL);
    expect(message.html).toContain('href="https://example.zoom.us/j/123456?tk=private"');
    expect(message.text).toContain("just for you");
  });
});

describe("registrantApprovedWaitingEmail", () => {
  it("says the link is on its way and points at their page", () => {
    const message = registrantApprovedWaitingEmail({
      displayName: "Ann Lee",
      wardName: "Buffalo Ward",
      statusUrl: STATUS_URL,
    });
    expect(message.text).toContain("Your own link is on its way.");
    expect(message.text).toContain(STATUS_URL);
  });

  it("with no status link, says a member of the bishopric will send it", () => {
    const message = registrantApprovedWaitingEmail({
      displayName: "Ann Lee",
      wardName: "Buffalo Ward",
      statusUrl: null,
    });
    expect(message.text).toContain("A member of the bishopric will send it to you.");
    expect(message.text).not.toContain("http");
  });
});

describe("registrantDeclinedEmail", () => {
  it("carries the status page's neutral sentence and nothing else of substance (D2)", () => {
    const message = registrantDeclinedEmail({ displayName: "Ann Lee", wardName: "Buffalo Ward" });
    expect(message.text).toContain(DECLINED_STATUS_SENTENCE);
    expect(message.text).not.toContain("http");
  });
});

describe("describeRegistrantEmailProblem", () => {
  it("is null when the email went", () => {
    expect(describeRegistrantEmailProblem("Ann Lee", { sent: ["r"], failed: [], notConfigured: false })).toBeNull();
  });

  it("says email is not set up", () => {
    expect(
      describeRegistrantEmailProblem("Ann Lee", { sent: [], failed: [], notConfigured: true }),
    ).toBe("Email isn't set up yet, so Ann Lee wasn't emailed. Their status page shows it either way.");
  });

  it("says the email failed", () => {
    expect(
      describeRegistrantEmailProblem("Ann Lee", {
        sent: [],
        failed: [{ key: "r", reason: "Refused" }],
        notConfigured: false,
      }),
    ).toBe("The email to Ann Lee couldn't be sent. Their status page shows it either way.");
  });
});
