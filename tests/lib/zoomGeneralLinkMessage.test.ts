import { describe, expect, it } from "vitest";
import {
  buildEventInviteMessage,
  buildGeneralLinkEmail,
  buildGeneralLinkGreeting,
} from "@/lib/zoom/generalLinkMessage";

// The words sent with the ward's general Zoom link (ITER-071) and printed for an event (ITER-067).

const URL = "https://us06web.zoom.us/webinar/register/WN_abc?x=1&y=2";

describe("buildGeneralLinkGreeting", () => {
  it("greets by first name and invites sharing", () => {
    const greeting = buildGeneralLinkGreeting({ displayName: "Ann Lee", wardName: "Buffalo Ward" });
    expect(greeting).toBe(
      "Hi Ann — here is the link to watch Buffalo Ward sacrament meeting on Zoom. Zoom will ask for your " +
        "name and email the first time. You're welcome to share it with anyone who'd like to come.",
    );
  });

  it("reads naturally with no name and no ward name", () => {
    const greeting = buildGeneralLinkGreeting({ displayName: null, wardName: null });
    expect(greeting.startsWith("Hi — here is the link to watch our sacrament meeting")).toBe(true);
  });

  it("never says the link is just for them", () => {
    for (const displayName of ["Ann Lee", null]) {
      expect(buildGeneralLinkGreeting({ displayName, wardName: "Buffalo Ward" })).not.toMatch(/just for you/i);
    }
    const email = buildGeneralLinkEmail({ displayName: "Ann Lee", eventName: null, wardName: null, url: URL });
    expect(email.text).not.toMatch(/just for you/i);
  });

  it("never holds the link, so the link can be its own text", () => {
    expect(buildGeneralLinkGreeting({ displayName: "Ann Lee", wardName: "Buffalo Ward" })).not.toContain("https://");
  });
});

describe("buildEventInviteMessage", () => {
  it("names the event", () => {
    expect(buildEventInviteMessage({ eventName: " Primary Program " })).toBe(
      "Scan to watch the Primary Program on Zoom. Please share this with anyone who would like to come " +
        "closer to the Savior.",
    );
  });
});

describe("buildGeneralLinkEmail", () => {
  it("titles an event email after the event, and a person's after the meeting", () => {
    expect(
      buildGeneralLinkEmail({ displayName: null, eventName: "Primary Program", wardName: "Buffalo Ward", url: URL })
        .subject,
    ).toBe("The link to watch the Primary Program on Zoom");
    expect(
      buildGeneralLinkEmail({ displayName: "Ann Lee", eventName: null, wardName: "Buffalo Ward", url: URL }).subject,
    ).toBe("The link to watch Buffalo Ward sacrament meeting on Zoom");
  });

  it("escapes every interpolated value in the HTML and keeps the full link in the text", () => {
    const email = buildGeneralLinkEmail({
      displayName: "<b>Ann</b> Lee",
      eventName: null,
      wardName: "Buffalo & Co",
      url: URL,
    });
    expect(email.html).not.toContain("<b>Ann</b>");
    expect(email.html).toContain("&lt;b&gt;Ann&lt;/b&gt;");
    expect(email.html).toContain("Buffalo &amp; Co");
    expect(email.html).toContain('href="https://us06web.zoom.us/webinar/register/WN_abc?x=1&amp;y=2"');
    expect(email.html).toContain("Watch on Zoom");
    expect(email.text).toContain(URL);
    expect(email.text).toContain("Replies to this email aren't read.");
  });
});
