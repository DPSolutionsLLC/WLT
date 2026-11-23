// @vitest-environment node
//
// lib/email/sendEmails.ts — the generic send loop (ITER-052 z3c). Resend is mocked at the module
// boundary, so no real email leaves this suite.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sendMock = vi.fn();
const configurationMock = vi.fn();

vi.mock("@/lib/email/resend", () => ({
  emailConfiguration: () => configurationMock(),
  getResendClient: () => ({ emails: { send: sendMock } }),
}));

const { sendEmails } = await import("@/lib/email/sendEmails");

const RECIPIENTS = [
  { key: "user-1", email: "first.private@example.org" },
  { key: "user-2", email: "second.private@example.org" },
  { key: "user-3", email: "third.private@example.org" },
];

function send(html?: string) {
  return sendEmails({
    to: RECIPIENTS,
    subject: "Subject",
    text: "Body",
    ...(html === undefined ? {} : { html }),
    logLabel: "a test email",
  });
}

describe("sendEmails", () => {
  let consoleError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    configurationMock.mockReset();
    configurationMock.mockReturnValue({ configured: true, fromAddress: "noreply@example.org" });
    sendMock.mockReset();
    sendMock.mockResolvedValue({ data: { id: "sent" }, error: null });
    consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  it("sends nothing and says so when email is not configured", async () => {
    configurationMock.mockReturnValue({ configured: false, reason: "Not set up." });

    const result = await send();

    expect(sendMock).not.toHaveBeenCalled();
    expect(result).toEqual({ sent: [], failed: [], notConfigured: true });
  });

  it("sends nothing to an empty list, without asking whether email is configured", async () => {
    const result = await sendEmails({ to: [], subject: "S", text: "T", logLabel: "a test email" });

    expect(configurationMock).not.toHaveBeenCalled();
    expect(result).toEqual({ sent: [], failed: [], notConfigured: false });
  });

  it("sends one email per recipient from the configured address", async () => {
    const result = await send();

    expect(result.sent).toEqual(["user-1", "user-2", "user-3"]);
    expect(sendMock).toHaveBeenCalledTimes(3);
    expect(sendMock.mock.calls[0]![0]).toEqual({
      from: "noreply@example.org",
      to: ["first.private@example.org"],
      subject: "Subject",
      text: "Body",
    });
  });

  it("passes the HTML copy only when one is given", async () => {
    await send("<p>Body</p>");
    expect(sendMock.mock.calls[0]![0]).toMatchObject({ html: "<p>Body</p>", text: "Body" });
  });

  it("keeps going after one refusal and one thrown error, and reports both", async () => {
    sendMock
      .mockResolvedValueOnce({ data: null, error: { name: "validation_error", message: "Refused" } })
      .mockRejectedValueOnce(new Error("Network down"))
      .mockResolvedValueOnce({ data: { id: "sent" }, error: null });

    const result = await send();

    expect(result.sent).toEqual(["user-3"]);
    expect(result.failed).toEqual([
      { key: "user-1", reason: "Refused" },
      { key: "user-2", reason: "Network down" },
    ]);
    expect(consoleError).toHaveBeenCalledTimes(2);
  });

  it("never puts an address in a log line", async () => {
    sendMock.mockResolvedValue({ data: null, error: { name: "validation_error", message: "Refused" } });

    await send();

    const logged = JSON.stringify(consoleError.mock.calls);
    for (const recipient of RECIPIENTS) expect(logged).not.toContain(recipient.email);
    expect(logged).toContain("user-1");
  });
});
