"use client";

import { useEffect, useState } from "react";
import { FormError } from "@/components/ui/FormError";
import { qrDownloadFileName, urlQrDataUri, urlQrPrintDataUri } from "@/lib/zoom/joinLinkQr";

// A Zoom link as a QR code on screen, with a print-quality PNG to download (ITER-067). The on-screen
// image and the download are drawn from the same link with the same options, at two sizes.
//
// Downloading is the leader deliberately saving the image, which ITER-067's scope allows. iPhone
// Safari 13+ honours `download` on a data URI; an older iPhone opens the image instead, where a
// long-press saves it. Either way the person gets the image.

export type QrCodeFigureProps = {
  url: string;
  alt: string;
  caption: string;
  downloadLabel: string | null;
  onDownload?: () => void;
};

type Drawn = { url: string; screen: string; print: string };

const DOWNLOAD_LINK_CLASS =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-border " +
  "bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-raised " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export function QrCodeFigure({ url, alt, caption, downloadLabel, onDownload }: QrCodeFigureProps) {
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([urlQrDataUri(url), urlQrPrintDataUri(url)])
      .then(([screen, print]) => {
        if (!cancelled) setDrawn({ url, screen, print });
      })
      .catch((caught: unknown) => {
        console.error("Could not draw a QR code for a Zoom link", caught);
        if (!cancelled) setFailedUrl(url);
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  if (failedUrl === url) {
    return <FormError message="Could not draw the QR code. Use Text it instead." />;
  }
  if (drawn === null || drawn.url !== url) return null;

  return (
    <figure className="flex flex-col items-center gap-2">
      {/* A data URI drawn in the browser; next/image adds nothing for it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={drawn.screen}
        alt={alt}
        width={280}
        height={280}
        className="h-auto w-full max-w-[280px] rounded-md bg-white"
      />
      <figcaption className="text-center text-sm text-muted">{caption}</figcaption>
      <a
        href={drawn.print}
        download={qrDownloadFileName(downloadLabel)}
        onClick={() => onDownload?.()}
        className={DOWNLOAD_LINK_CLASS}
      >
        Download PNG
      </a>
    </figure>
  );
}
