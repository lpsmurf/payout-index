import type { CallLogEntry, CallRef, Figure, Maybe } from "@long-tail/core";

/** The committed data file the site reads (spec 002 FR-001, FR-002). */

export type PointKind = "deadline" | "announced" | "today";
export const POINTS: PointKind[] = ["deadline", "announced", "today"];

/** When a historical price was actually observed, so a price older than the date can be disclosed. */
export interface PriceObservation {
  /** ISO time of the observation (candle close, or the chart point). */
  observedAt: string;
  /** "1d" for a daily candle, "market_chart" for CoinGecko's chart point. */
  granularity: string;
  /** Seconds from the observation to the requested time. */
  gapSeconds: number;
}

export interface ListingRow {
  slug: string;
  title: string;
  sponsor: string;
  type: string;
  token: { symbol: string; mint: string; coinId?: string; name?: string };
  deadline: string;
  /** Winner announcement: the closest public proxy for payout (DATA-CHECKS §1). */
  announcedAt: string | null;
  /** Reward per place in token units; place "99" is each bonus spot. */
  rewards: Record<string, number>;
  winners: number;
  /** Tokens promised to winners, in token units. */
  tokens: Figure<number>;
  /** USD value of `tokens` at each point. */
  values: Record<PointKind, Maybe<number>>;
  /** Observation behind the deadline and announcement prices, where one was found. */
  priceObservations?: Partial<Record<"deadline" | "announced", PriceObservation>>;
  /** Value at snapshot ÷ value at announcement − 1. */
  held: Maybe<number>;
}

export interface TokenRow {
  symbol: string;
  mint: string;
  name?: string;
  listings: number;
  tokens: number;
  /** `tokens` with the calls behind it (listing details and winners). */
  tokensTotal?: Figure<number>;
  values: Record<PointKind, Maybe<number>>;
  /** Snapshot value ÷ deadline value − 1, over listings priced at both points only. */
  change: Maybe<number>;
  best?: { slug: string; held: number; heldFigure?: Figure<number> };
  worst?: { slug: string; held: number; heldFigure?: Figure<number> };
  smallSample: boolean;
  audit: {
    supply: string;
    decimals: number;
    mintAuthority: string | null;
    freezeAuthority: string | null;
    /** The RPC call that read the mint. */
    ref?: CallRef;
  } | null;
}

/** How many of a token's listings are priced at each point; `matched` = priced at both. */
export interface TokenCoverage {
  listings: number;
  deadline: number;
  today: number;
  matched: number;
}

export interface Total {
  value: Maybe<number>;
  listings: number;
  tokens: number;
  /** Listings left out of this point because they have no price for it. */
  notPriced: number;
}

export interface Headline {
  totals: Record<PointKind, Total>;
  /** Value-weighted held return over listings priced at announcement and the snapshot (FR-004). */
  held: Maybe<number>;
  heldListings: number;
}

export interface Exclusions {
  stablecoin: number;
  variable: number;
  unresolvedToken: number;
  noRewards: number;
  upstreamError: number;
}

export interface Snapshot {
  version: 1;
  builtAt: string;
  /** "fixture" for the synthetic test data, "live" for a real pull. */
  source: "fixture" | "live";
  completedListings: number;
  listings: ListingRow[];
  tokens: TokenRow[];
  headline: Headline;
  exclusions: Exclusions;
  callLog: CallLogEntry[];
}
