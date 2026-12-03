import { describe, expect, it } from "vitest";
import { qrDownloadFileName, urlQrDataUri, urlQrPrintDataUri } from "@/lib/zoom/joinLinkQr";

// A print-quality QR and the name its PNG downloads under (ITER-067).

describe("qrDownloadFileName", () => {
  it("names the file after an event", () => {
    expect(qrDownloadFileName("Primary Program")).toBe("primary-program-zoom-qr.png");
  });

  it("names the file after a person", () => {
    expect(qrDownloadFileName("Ann Lee")).toBe("ann-lee-zoom-qr.png");
  });

  it("collapses dashes and punctuation into single dashes", () => {
    expect(qrDownloadFileName("General – Primary Program")).toBe("general-primary-program-zoom-qr.png");
    expect(qrDownloadFileName("  --O'Brien,  Sean!!  ")).toBe("o-brien-sean-zoom-qr.png");
  });

  it("falls back to a plain name when there is no label", () => {
    expect(qrDownloadFileName("")).toBe("zoom-qr.png");
    expect(qrDownloadFileName("   ")).toBe("zoom-qr.png");
    expect(qrDownloadFileName("–––")).toBe("zoom-qr.png");
    expect(qrDownloadFileName(null)).toBe("zoom-qr.png");
  });

  it("caps a long label at 60 characters without a trailing dash", () => {
    const name = qrDownloadFileName("ab ".repeat(70));
    const slug = name.replace(/-zoom-qr\.png$/, "");
    expect(slug.length).toBeLessThanOrEqual(60);
    expect(slug.endsWith("-")).toBe(false);
    expect(name.endsWith("-zoom-qr.png")).toBe(true);
  });
});

describe("urlQrPrintDataUri", () => {
  it("draws a PNG data URI larger than the on-screen one", async () => {
    const url = "https://us06web.zoom.us/webinar/register/WN_abc";
    const print = await urlQrPrintDataUri(url);
    const screen = await urlQrDataUri(url);
    expect(print.startsWith("data:image/png")).toBe(true);
    expect(print.length).toBeGreaterThan(screen.length);
  });

  it("refuses an empty link", async () => {
    await expect(urlQrPrintDataUri("   ")).rejects.toThrow("empty link");
  });
});
