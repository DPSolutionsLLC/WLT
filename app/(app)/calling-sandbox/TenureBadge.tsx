import { CircleAlert } from "lucide-react";

// How long somebody has held their calling, from the date LCR gave (P10). No date, no badge. Under a
// year reads gold with a warning mark, as in the prototype: a short tenure is worth a second thought
// before moving somebody again.

export const SHORT_TENURE_MONTHS = 12;

export function TenureBadge({ months }: { months: number | null }) {
  if (months === null) return null;
  const short = months < SHORT_TENURE_MONTHS;
  return (
    <span
      className={
        short
          ? "inline-flex shrink-0 items-center gap-1 rounded-full bg-gold-soft px-2 py-0.5 text-xs font-semibold text-gold"
          : "inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs text-muted"
      }
    >
      {short ? <CircleAlert aria-hidden="true" size={12} strokeWidth={2.4} /> : null}
      {months} mo in calling
    </span>
  );
}
