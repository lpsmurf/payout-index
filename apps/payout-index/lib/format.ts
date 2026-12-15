import { formatMoney, isFigure, type Maybe } from "@long-tail/core";

export const usd = (m: Maybe<number>) =>
  isFigure(m)
    ? formatMoney(m.value, "USD", "en-US").replace(/\.\d\d$/, m.value >= 100 ? "" : "$&")
    : "no price";

export const pct = (m: Maybe<number>) =>
  isFigure(m) ? `${m.value >= 0 ? "+" : "−"}${Math.abs(m.value * 100).toFixed(1)}%` : "n/a";

export const tokens = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

export const date = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "not announced";

const GRANULARITY: Record<string, string> = {
  "1d": "daily candle",
  market_chart: "chart point",
};

/** "2 days", "5 hours", "20 minutes": the largest whole unit of a gap in seconds. */
export function gapText(seconds: number): string {
  const unit = (n: number, name: string) => `${n} ${name}${n === 1 ? "" : "s"}`;
  if (seconds >= 86400) return unit(Math.round(seconds / 86400), "day");
  if (seconds >= 3600) return unit(Math.round(seconds / 3600), "hour");
  return unit(Math.max(1, Math.round(seconds / 60)), "minute");
}

/**
 * Discloses how old a historical price is: when it was observed, its granularity, and (only when
 * it is not exact) how much earlier than the requested time it was.
 */
export function observationNote(o: {
  observedAt: string;
  granularity: string;
  gapSeconds: number;
}): string {
  const kind = GRANULARITY[o.granularity] ?? o.granularity;
  const at = `${o.observedAt.replace("T", " ").slice(0, 16)} UTC`;
  return o.gapSeconds > 0
    ? `price from ${gapText(o.gapSeconds)} earlier, ${kind} (${at})`
    : `${kind} (${at})`;
}

/** Label for the current valuation: the moment the snapshot's prices were taken, not "today". */
export function nowLabel(builtAt: string): string {
  const d = new Date(builtAt);
  const day = date(builtAt);
  const time = d.toISOString().slice(11, 16);
  return `At snapshot, ${day} ${time} UTC`;
}

/** True when any of the three headline totals leaves listings out for lack of a price. */
export function hasUnpriced(totals: {
  deadline: { notPriced: number };
  announced: { notPriced: number };
  today: { notPriced: number };
}): boolean {
  return (
    totals.deadline.notPriced > 0 || totals.announced.notPriced > 0 || totals.today.notPriced > 0
  );
}
