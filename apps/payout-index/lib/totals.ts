import { derive, type Figure, isFigure, type Maybe, missing } from "@long-tail/core";
import {
  type Headline,
  type ListingRow,
  POINTS,
  type PointKind,
  type TokenCoverage,
  type Total,
} from "./types";

/** Pure totals over listing rows, shared by the snapshot script and the pages. */

export const sum = (xs: Figure<number>[], unit: string): Maybe<number> =>
  xs.length > 0
    ? derive(
        xs,
        xs.reduce((t, x) => t + x.value, 0),
        unit,
      )
    : missing("no_price");

export function ratio(a: Maybe<number>, b: Maybe<number>): Maybe<number> {
  return isFigure(a) && isFigure(b) && b.value > 0
    ? derive([a, b], a.value / b.value - 1, "ratio")
    : missing("no_price");
}

export function totalFor(rows: ListingRow[], point: PointKind): Total {
  const priced = rows.map((r) => r.values[point]).filter(isFigure);
  return {
    value: sum(priced, "USD"),
    listings: priced.length,
    tokens: new Set(rows.filter((r) => isFigure(r.values[point])).map((r) => r.token.mint)).size,
    notPriced: rows.length - priced.length,
  };
}

export function headline(rows: ListingRow[]): Headline {
  const totals = Object.fromEntries(POINTS.map((p) => [p, totalFor(rows, p)])) as Record<
    PointKind,
    Total
  >;
  // FR-004: weighted by value at payout (announcement), over listings priced at both points.
  const both = rows.filter((r) => isFigure(r.values.announced) && isFigure(r.values.today));
  const then = both.map((r) => r.values.announced).filter(isFigure);
  const now = both.map((r) => r.values.today).filter(isFigure);
  const thenSum = then.reduce((t, x) => t + x.value, 0);
  const held =
    both.length > 0 && thenSum > 0
      ? derive([...then, ...now], now.reduce((t, x) => t + x.value, 0) / thenSum - 1, "ratio")
      : missing("no_price");
  return { totals, held, heldListings: both.length };
}

/** Totals per deadline year, oldest first, for the "by year" view. */
export function byYear(rows: ListingRow[]): { year: string; headline: Headline }[] {
  const years = new Map<string, ListingRow[]>();
  for (const r of rows) {
    const y = r.deadline.slice(0, 4);
    years.set(y, [...(years.get(y) ?? []), r]);
  }
  return [...years.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([year, list]) => ({ year, headline: headline(list) }));
}

/** Per-token pricing coverage: how many of a token's listings are priced at each point. */
export function tokenCoverage(rows: ListingRow[]): Record<string, TokenCoverage> {
  const out: Record<string, TokenCoverage> = {};
  for (const r of rows) {
    const c = out[r.token.mint] ?? { listings: 0, deadline: 0, today: 0, matched: 0 };
    out[r.token.mint] = c;
    c.listings += 1;
    const d = isFigure(r.values.deadline);
    const t = isFigure(r.values.today);
    if (d) c.deadline += 1;
    if (t) c.today += 1;
    if (d && t) c.matched += 1;
  }
  return out;
}

/** "priced 1 of 2 listings", or null when every listing is priced. Missing is never shown as 0. */
export function coverageNote(priced: number, listings: number): string | null {
  return priced < listings ? `priced ${priced} of ${listings} listings` : null;
}
