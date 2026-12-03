"use client";

import { useState } from "react";
import { CollapsibleHeading } from "@/app/(app)/zoom/CollapsibleHeading";
import { FixShareRecipientModal } from "@/app/(app)/zoom/FixShareRecipientModal";
import { GeneralLinkModal } from "@/app/(app)/zoom/GeneralLinkModal";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormError } from "@/components/ui/FormError";
import type { GeneralLinkRecipient } from "@/lib/validation/zoom";
import type { GeneralLinkShare, GeneralLinkStatus } from "@/lib/zoom/generalLink";
import {
  applyShareCorrection,
  describeGeneralLinkShare,
  describeGeneralLinkStatus,
} from "@/lib/zoom/generalLinkShareRow";
import type { SessionUser } from "@/types/domain";

// THE WARD'S GENERAL ZOOM LINK ON THE INVITEES TAB (ITER-071) — the bishopric's alone, below the
// people holding personal links and never mixed with them. The status line and the buttons, then
// "General link shared": newest first, ten at a time.
//
// Rendered from props and refreshed with router.refresh() after every write. Rows fetched with Show
// more are held only while the first page they continue is unchanged; a refresh starts over at ten.
// A correction is applied to its row at once (defect 108-D1): a refresh does not re-read the Show more
// rows, and the first page's key does not change when only a recipient does.

export type GeneralLinkData = {
  status: GeneralLinkStatus;
  // False until the ward first saves a link, so "turned off" and "never saved" read differently.
  hasEverSaved: boolean;
  shares: GeneralLinkShare[];
  hasMore: boolean;
};

export type GeneralLinkSectionProps = GeneralLinkData & {
  user: SessionUser;
  onChanged: () => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
};

type MorePages = {
  baseKey: string;
  shares: GeneralLinkShare[];
  hasMore: boolean;
};
type Correction = { recipient: GeneralLinkRecipient; correctedAt: string };

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const parsed = (await response.json()) as { error?: unknown };
    return typeof parsed.error === "string" ? parsed.error : fallback;
  } catch (caught) {
    console.error("Could not read the general link route's error response", caught);
    return "The server sent a response this page could not read.";
  }
}

export function GeneralLinkSection({
  status,
  hasEverSaved,
  shares,
  hasMore,
  user,
  onChanged,
  collapsed,
  onToggleCollapsed,
}: GeneralLinkSectionProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [confirmingTurnOff, setConfirmingTurnOff] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [more, setMore] = useState<MorePages | null>(null);
  const [fixingId, setFixingId] = useState<string | null>(null);
  const [corrections, setCorrections] = useState<Record<string, Correction>>({});

  const baseKey = `${status?.id ?? "none"}:${shares.map((share) => `${share.id}/${share.methods.join(",")}`).join("|")}`;
  const extra = more?.baseKey === baseKey ? more : null;
  const allShares = (extra ? [...shares, ...extra.shares] : shares).map((share) => {
    const correction = corrections[share.id];
    return correction ? applyShareCorrection(share, correction.recipient, correction.correctedAt) : share;
  });
  const hasCurrentLink = status !== null;
  const canShowMore = extra ? extra.hasMore : hasMore;
  const fixing = allShares.find((share) => share.id === fixingId) ?? null;

  async function turnOff() {
    setIsWorking(true);
    setError(undefined);
    try {
      const response = await fetch("/api/zoom/general-link", {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error(await readError(response, "Could not turn off the link. Please try again."));
      }
      setConfirmingTurnOff(false);
      onChanged();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not turn off the link.");
    } finally {
      setIsWorking(false);
    }
  }

  async function showMore() {
    setIsWorking(true);
    setError(undefined);
    try {
      const response = await fetch(`/api/zoom/general-link/shares?offset=${allShares.length}`);
      if (!response.ok) {
        throw new Error(await readError(response, "Could not show more. Please try again."));
      }
      const page = (await response.json()) as {
        shares: GeneralLinkShare[];
        hasMore: boolean;
      };
      setMore({
        baseKey,
        shares: [...(extra?.shares ?? []), ...page.shares],
        hasMore: page.hasMore,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not show more.");
    } finally {
      setIsWorking(false);
    }
  }

  return (
    <section className="flex flex-col gap-3 border-t border-border pt-4" aria-labelledby="zoom-general-link">
      <CollapsibleHeading
        id="zoom-general-link"
        title="General link"
        count={null}
        collapsed={collapsed}
        controlsId="zoom-general-link-body"
        onToggle={onToggleCollapsed}
      />
      <div id="zoom-general-link-body" className="flex flex-col gap-3" hidden={collapsed}>
        <p className="text-sm text-muted">{describeGeneralLinkStatus(status, hasEverSaved)}</p>

        {confirmingTurnOff ? (
          <div className="flex flex-col gap-2 rounded-md border border-border p-2">
            <p className="text-sm text-foreground" aria-live="polite">
              Turn off the general link? Give a Zoom link will only offer personal links until a new one is
              saved.
            </p>
            <div className="flex gap-2">
              <Button variant="danger" onClick={() => void turnOff()} disabled={isWorking}>
                {isWorking ? "Turning off…" : "Turn off"}
              </Button>
              <Button variant="secondary" onClick={() => setConfirmingTurnOff(false)} disabled={isWorking}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {status === null ? (
              <Button variant="secondary" onClick={() => setIsEditing(true)} disabled={isWorking}>
                Save the general link
              </Button>
            ) : (
              <>
                <Button variant="secondary" onClick={() => setIsEditing(true)} disabled={isWorking}>
                  Change
                </Button>
                <Button variant="secondary" onClick={() => setConfirmingTurnOff(true)} disabled={isWorking}>
                  Turn off
                </Button>
              </>
            )}
          </div>
        )}

        <h3 className="text-sm font-semibold text-foreground">General link shared</h3>
        {allShares.length === 0 ? (
          <p className="text-sm text-muted">Nobody has been sent the general link yet.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {allShares.map((share) => (
              <ShareRowItem
                key={share.id}
                share={share}
                hasCurrentLink={hasCurrentLink}
                onFix={() => setFixingId(share.id)}
              />
            ))}
          </ul>
        )}

        {canShowMore ? (
          <Button
            variant="secondary"
            className="self-start"
            onClick={() => void showMore()}
            disabled={isWorking}
          >
            {isWorking ? "Loading…" : "Show more"}
          </Button>
        ) : null}

        <FormError message={error} />
      </div>

      <GeneralLinkModal
        isOpen={isEditing}
        hasLink={status !== null}
        onClose={() => setIsEditing(false)}
        onSaved={onChanged}
      />

      {fixing ? (
        <FixShareRecipientModal
          key={fixing.id}
          share={fixing}
          user={user}
          onClose={() => setFixingId(null)}
          onSaved={({ recipient, changed }) => {
            setFixingId(null);
            if (!changed) return;
            const shareId = fixing.id;
            setCorrections((current) => ({
              ...current,
              [shareId]: { recipient, correctedAt: new Date().toISOString() },
            }));
            onChanged();
          }}
        />
      ) : null}
    </section>
  );
}

function ShareRowItem({
  share,
  hasCurrentLink,
  onFix,
}: {
  share: GeneralLinkShare;
  hasCurrentLink: boolean;
  onFix: () => void;
}) {
  const row = describeGeneralLinkShare(share, hasCurrentLink);
  return (
    <li>
      <Card className="flex items-start gap-2 px-3 py-2">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="min-w-0 break-words text-sm font-medium text-foreground">{row.forLine}</span>
            {row.isOlderLink ? (
              <span className="rounded-full border border-border px-1.5 text-xs text-muted">
                Earlier link
              </span>
            ) : null}
          </span>
          <span className="text-xs text-muted">{row.methodsLine}</span>
          <span className="text-xs text-muted">{row.byLine}</span>
        </div>
        <Button
          variant="secondary"
          className="shrink-0 px-3"
          onClick={onFix}
          aria-label={`Fix who for — ${row.forLine}`}
        >
          Fix who for
        </Button>
      </Card>
    </li>
  );
}
