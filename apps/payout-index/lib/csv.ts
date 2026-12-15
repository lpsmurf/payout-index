import { isFigure, type Maybe } from "@long-tail/core";
import type { Snapshot } from "./types";

const NUMBER = /^-?\d+(\.\d+)?$/;

const csvEscape = (s: string) => (/[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

/** Neutralise spreadsheet formulas (= + - @ tab CR) with a leading quote, then CSV-escape. */
export const cell = (v: string | number) => {
  let s = String(v);
  // A plain number (negative "held" ratios included) stays numeric; anything else that starts like
  // a formula is neutralised.
  if (typeof v !== "number" && !NUMBER.test(s) && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return csvEscape(s);
};

/** Numeric field: a validated finite number is written plain, so a negative stays a number. */
export const numCell = (v: number) => (Number.isFinite(v) ? csvEscape(String(v)) : "");

const n = (m: Maybe<number>) => (isFigure(m) ? numCell(Number(m.value.toFixed(6))) : "");
const src = (m: Maybe<number>) =>
  m.sources.map((r) => `${r.source} ${r.endpoint} @ ${r.asOf}`).join(" | ");

/** The snapshot as CSV, one row per listing, with the sources behind each value (FR-007). */
export function snapshotCsv(snapshot: Snapshot): string {
  const kind = snapshot.source === "fixture" ? "sample" : "live";
  const header = [
    "data_kind",
    "slug",
    "title",
    "sponsor",
    "token",
    "mint",
    "deadline",
    "announced_at",
    "tokens_promised",
    "usd_at_deadline",
    "usd_at_announcement",
    "usd_at_snapshot",
    "held",
    "source_deadline",
    "source_announcement",
    "source_at_snapshot",
    "snapshot_built_at",
    "note",
  ];
  const note =
    kind === "sample"
      ? "SAMPLE DATA: synthetic test fixtures, not real Superteam rewards or real prices."
      : "Data by CoinGecko API";
  const builtAt = new Date(snapshot.builtAt).toISOString();
  const rows = snapshot.listings.map((l) =>
    [
      ...[
        kind,
        l.slug,
        l.title,
        l.sponsor,
        l.token.symbol,
        l.token.mint,
        l.deadline,
        l.announcedAt ?? "",
      ].map(cell),
      numCell(l.tokens.value),
      n(l.values.deadline),
      n(l.values.announced),
      n(l.values.today),
      n(l.held),
      ...[src(l.values.deadline), src(l.values.announced), src(l.values.today), builtAt, note].map(
        cell,
      ),
    ].join(","),
  );
  return `${[header.join(","), ...rows].join("\n")}\n`;
}
