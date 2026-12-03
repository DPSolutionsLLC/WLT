import QRCode from "qrcode";

// A link as a QR code, shown on a leader's phone for the person beside them to scan (ITER-053), or
// downloaded as a PNG for printing (ITER-067). Browser-safe: it imports only `qrcode`. The same
// reasoning as lib/pdf/qrCode.ts holds for both sizes: error correction "M", the 4-module quiet zone
// the QR specification requires, and pure black on white, because a tinted or cramped code fails to
// scan.

const ERROR_CORRECTION_LEVEL = "M";
const QUIET_ZONE_MODULES = 4;
const RASTER_WIDTH = 320;
// Printed 3 cm wide this is about 870 DPI, so the module edges stay hard on any printer.
const PRINT_RASTER_WIDTH = 1024;
const FILE_NAME_LABEL_LIMIT = 60;

function qrOptions(width: number): QRCode.QRCodeToDataURLOptions {
  return {
    errorCorrectionLevel: ERROR_CORRECTION_LEVEL,
    margin: QUIET_ZONE_MODULES,
    width,
    color: { dark: "#000000ff", light: "#ffffffff" },
  };
}

async function drawQr(url: string, width: number): Promise<string> {
  const trimmed = url.trim();
  if (trimmed === "") {
    throw new Error("Cannot build a QR code for an empty link.");
  }
  return QRCode.toDataURL(trimmed, qrOptions(width));
}

export async function urlQrDataUri(url: string): Promise<string> {
  return drawQr(url, RASTER_WIDTH);
}

export async function urlQrPrintDataUri(url: string): Promise<string> {
  return drawQr(url, PRINT_RASTER_WIDTH);
}

// Named after a person or an event, never an id, so a saved file says what it is for.
export function qrDownloadFileName(label: string | null): string {
  const slug = (label ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, FILE_NAME_LABEL_LIMIT)
    .replace(/-+$/g, "");
  return slug === "" ? "zoom-qr.png" : `${slug}-zoom-qr.png`;
}
