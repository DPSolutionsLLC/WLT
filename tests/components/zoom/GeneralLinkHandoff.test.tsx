import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GeneralLinkHandoff } from "@/app/(app)/zoom/GeneralLinkHandoff";
import type { SessionUser } from "@/types/domain";

// Sharing the ward's general Zoom link from Give a Zoom link (ITER-071; ITER-067's event invite).
// Every send button pressed is recorded, never the window opening (D3), and quick taps never make
// two share rows.

// jsdom has no canvas, so qrcode cannot draw here; the file name helper stays real.
vi.mock("@/lib/zoom/joinLinkQr", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/zoom/joinLinkQr")>()),
  urlQrDataUri: vi.fn(async () => "data:image/png;base64,c2NyZWVu"),
  urlQrPrintDataUri: vi.fn(async () => "data:image/png;base64,cHJpbnQ="),
}));

const GENERAL_URL = "https://us06web.zoom.us/webinar/register/WN_component";
const LINK_ID = "11111111-1111-4111-8111-111111111111";
const SHARE_ID = "22222222-2222-4222-8222-222222222222";

const BISHOP: SessionUser = {
  id: "00000000-0000-4000-8000-000000000001",
  wardId: "00000000-0000-4000-8000-000000000002",
  homeWardId: "00000000-0000-4000-8000-000000000002",
  activeWardId: null,
  callingId: "00000000-0000-4000-8000-00000000ca11",
  role: "bishop",
  orgId: null,
  orgType: null,
  counselorPosition: null,
  firstName: "Test",
  lastName: "Bishop",
  username: null,
  themePreference: "system",
  isActive: true,
  releasedModules: null,
  isSuperAdmin: false,
};

type Call = { url: string; method: string; body: unknown };

let calls: Call[];

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function stubFetch() {
  calls = [];
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (url.startsWith("/api/members")) return jsonResponse({ members: [] });
    if (url === "/api/zoom/general-link") return jsonResponse({ id: LINK_ID, url: GENERAL_URL });
    if (url === "/api/zoom/general-link/shares" && method === "POST") {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return jsonResponse({ shareId: SHARE_ID }, 201);
    }
    if (url === `/api/zoom/general-link/shares/${SHARE_ID}`) return jsonResponse({ shareId: SHARE_ID });
    return jsonResponse({ error: "unexpected" }, 500);
  });
  vi.stubGlobal("fetch", fetchMock);
}

function shareCalls(): Call[] {
  return calls.filter((call) => call.url.startsWith("/api/zoom/general-link/shares"));
}

function renderHandoff(onRecorded = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <GeneralLinkHandoff user={BISHOP} wardName="Buffalo Ward" onRecorded={onRecorded} />
    </QueryClientProvider>,
  );
  return onRecorded;
}

async function continueAsEvent(eventName: string) {
  fireEvent.click(screen.getByRole("radio", { name: "An event" }));
  fireEvent.change(screen.getByLabelText("The event's name"), { target: { value: eventName } });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  await screen.findByRole("button", { name: "Show QR code" });
}

async function continueAsNobody() {
  fireEvent.click(screen.getByRole("radio", { name: "Nobody named" }));
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  await screen.findByRole("button", { name: "Show QR code" });
}

beforeEach(() => {
  stubFetch();
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(navigator, "share");
  Reflect.deleteProperty(navigator, "clipboard");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("GeneralLinkHandoff", () => {
  it("fetches the link on Continue and records nothing until a send button is pressed", async () => {
    const onRecorded = renderHandoff();
    await continueAsNobody();
    expect(calls.some((call) => call.url === "/api/zoom/general-link" && call.method === "GET")).toBe(true);
    expect(shareCalls()).toEqual([]);
    expect(onRecorded).not.toHaveBeenCalled();
  });

  it("turns quick taps into one POST and then PATCHes, never two POSTs", async () => {
    const onRecorded = renderHandoff();
    await continueAsNobody();

    fireEvent.click(screen.getByRole("button", { name: "Show QR code" }));
    fireEvent.click(screen.getByRole("button", { name: "Text it" }));
    fireEvent.click(await screen.findByRole("button", { name: "Show QR code" }));
    fireEvent.click(await screen.findByRole("link", { name: "Download PNG" }));

    await waitFor(() => expect(shareCalls()).toHaveLength(4));
    const [first, ...rest] = shareCalls();
    expect(first).toMatchObject({
      method: "POST",
      body: { recipient: { kind: "nobody" }, method: "qr", generalLinkId: LINK_ID },
    });
    expect(rest.map((call) => call.method)).toEqual(["PATCH", "PATCH", "PATCH"]);
    expect(rest.map((call) => (call.body as { addMethod: string }).addMethod)).toEqual(["text", "qr", "download"]);
    expect(onRecorded).toHaveBeenCalled();
  });

  it("leads an event with Show QR code, offers an editable message, and records Copy", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true, writable: true });
    renderHandoff();
    await continueAsEvent("Christmas Program");

    const sendButtons = screen.getAllByRole("button").filter((button) => ["Show QR code", "Text it"].includes(button.textContent ?? ""));
    expect(sendButtons[0]?.textContent).toBe("Show QR code");

    const box = screen.getByLabelText("Message to print or send with it") as HTMLTextAreaElement;
    expect(box.value).toContain("Scan to watch the Christmas Program on Zoom.");
    fireEvent.change(box, { target: { value: `${box.value} See you there!` } });

    fireEvent.click(screen.getByRole("button", { name: "Copy message" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0]?.[0]).toContain("See you there!");
    await waitFor(() => expect(shareCalls()).toHaveLength(1));
    expect(shareCalls()[0]).toMatchObject({
      method: "POST",
      body: { recipient: { kind: "event", eventName: "Christmas Program" }, method: "copy" },
    });
  });

  it("names the downloaded PNG after the event", async () => {
    renderHandoff();
    await continueAsEvent("Primary Program");
    fireEvent.click(screen.getByRole("button", { name: "Show QR code" }));
    const download = await screen.findByRole("link", { name: "Download PNG" });
    expect(download.getAttribute("download")).toBe("primary-program-zoom-qr.png");
  });

  it("records nothing when the share sheet is cancelled", async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>(() =>
      Promise.reject(new DOMException("cancelled", "AbortError")),
    );
    Object.defineProperty(navigator, "share", { value: share, configurable: true, writable: true });
    renderHandoff();
    await continueAsNobody();
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(share.mock.calls[0]?.[0]?.url).toBe(GENERAL_URL);
    expect(shareCalls()).toEqual([]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("records `share` once the share sheet finishes", async () => {
    Object.defineProperty(navigator, "share", { value: () => Promise.resolve(), configurable: true, writable: true });
    renderHandoff();
    await continueAsNobody();
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    await waitFor(() => expect(shareCalls()).toHaveLength(1));
    expect(shareCalls()[0]?.body).toMatchObject({ method: "share" });
  });

  it("says a press was not recorded, without blocking the send", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async (input) => {
        const url = String(input);
        if (url === "/api/zoom/general-link") return jsonResponse({ id: LINK_ID, url: GENERAL_URL });
        if (url.startsWith("/api/members")) return jsonResponse({ members: [] });
        return jsonResponse({ error: "nope" }, 500);
      }),
    );
    renderHandoff();
    await continueAsNobody();
    fireEvent.click(screen.getByRole("button", { name: "Show QR code" }));
    expect(await screen.findByText("Sent, but this share could not be recorded.")).toBeTruthy();
    expect(await screen.findByRole("img", { name: "QR code for the ward's Zoom link" })).toBeTruthy();
  });
});
