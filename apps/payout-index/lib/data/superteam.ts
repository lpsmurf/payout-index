import { CallLog, type CallRef } from "@long-tail/core";

/**
 * Superteam Earn public API (docs/DATA-CHECKS.md §1). No key. Each request is recorded in the call
 * log under source `superteam`. Used by the snapshot script only, never at page load.
 */

export const SUPERTEAM_BASE_URL = "https://superteam.fun/api";
/** Earn's key for bonus spots in `rewards`; each bonus winner gets that amount. */
export const BONUS_REWARD_POSITION = 99;

export interface ListingSummary {
  id: string;
  slug: string;
  title: string;
  type?: string;
  token?: string;
  rewardAmount?: number | null;
  deadline?: string | null;
  winnersAnnouncedAt?: string | null;
  isWinnersAnnounced?: boolean;
  compensationType?: string;
  sponsor?: { name?: string; slug?: string };
}

export interface ListingDetails extends ListingSummary {
  rewards?: Record<string, number> | null;
  maxBonusSpots?: number | null;
  publishedAt?: string | null;
}

export interface Winner {
  winnerPosition?: number | string | null;
  user?: { username?: string };
}

export interface EarnToken {
  tokenSymbol: string;
  mintAddress: string;
  decimals?: number;
}

export class SuperteamError extends Error {
  constructor(
    readonly endpoint: string,
    message: string,
  ) {
    super(message);
    this.name = "SuperteamError";
  }
}

export class SuperteamClient {
  readonly log: CallLog;
  readonly #fetch: typeof fetch;
  readonly #base: string;
  readonly #now: () => Date;

  constructor(
    opts: { fetch?: typeof fetch; log?: CallLog; baseUrl?: string; now?: () => Date } = {},
  ) {
    this.#fetch = opts.fetch ?? globalThis.fetch.bind(globalThis);
    this.log = opts.log ?? new CallLog();
    this.#base = opts.baseUrl ?? SUPERTEAM_BASE_URL;
    this.#now = opts.now ?? (() => new Date());
  }

  async #get<T>(
    endpoint: string,
    path: string,
    params: Record<string, string>,
  ): Promise<{ data: T; ref: CallRef }> {
    const requestedAt = this.#now().toISOString();
    const started = Date.now();
    let status: number | undefined;
    try {
      const res = await this.#fetch(`${this.#base}${path}`, {
        headers: { accept: "application/json" },
      });
      status = res.status;
      if (!res.ok) throw new SuperteamError(endpoint, `${endpoint} returned HTTP ${res.status}`);
      const data = (await res.json()) as T;
      const entry = this.log.add({
        source: "superteam",
        endpoint,
        params,
        requestedAt,
        respondedAt: this.#now().toISOString(),
        status,
        durationMs: Date.now() - started,
        cacheHit: false,
      });
      return { data, ref: CallLog.ref(entry) };
    } catch (err) {
      this.log.add({
        source: "superteam",
        endpoint,
        params,
        requestedAt,
        respondedAt: this.#now().toISOString(),
        ...(status === undefined ? {} : { status }),
        durationMs: Date.now() - started,
        cacheHit: false,
        error: err instanceof Error ? err.message : String(err),
      });
      throw err instanceof SuperteamError
        ? err
        : new SuperteamError(endpoint, err instanceof Error ? err.message : String(err));
    }
  }

  /** Every completed listing, one unpaginated array. */
  completed() {
    const q = { status: "completed", context: "all", tab: "all", category: "All", order: "desc" };
    return this.#get<ListingSummary[]>("/listings", `/listings?${new URLSearchParams(q)}`, q);
  }

  details(slug: string) {
    return this.#get<ListingDetails>(
      "/listings/details/{slug}",
      `/listings/details/${encodeURIComponent(slug)}`,
      { slug },
    );
  }

  winners(slug: string) {
    return this.#get<Winner[]>(
      "/listings/submissions/{slug}",
      `/listings/submissions/${encodeURIComponent(slug)}?isWinner=true`,
      { slug, isWinner: "true" },
    );
  }

  /** The API returns `{ tokens: [...] }`; an older shape was a bare array. Both are accepted. */
  async tokens(): Promise<{ data: EarnToken[]; ref: CallRef }> {
    const { data, ref } = await this.#get<EarnToken[] | { tokens?: EarnToken[] }>(
      "/tokens",
      "/tokens",
      {},
    );
    return { data: Array.isArray(data) ? data : (data.tokens ?? []), ref };
  }
}

const STABLE = new Set(["USDC", "USDT", "PYUSD", "USDS", "USDG"]);

/** Token-paid means a listed, non-stablecoin token with a fixed reward. */
export function isTokenPaid(l: ListingSummary): boolean {
  const t = (l.token ?? "").toUpperCase();
  return t !== "" && !STABLE.has(t) && (l.compensationType ?? "fixed") === "fixed";
}

/**
 * Tokens actually promised to winners: the reward for each winning place, bonus spots included.
 * Without a winners list (not announced, or empty), falls back to the sum of all places.
 */
export function promisedTokens(details: ListingDetails, winners: Winner[]): number {
  const rewards = details.rewards ?? {};
  if (winners.length > 0) {
    let total = 0;
    for (const w of winners) {
      const pos = Number(w.winnerPosition);
      const amount = rewards[String(pos)];
      if (Number.isFinite(pos) && typeof amount === "number") total += amount;
    }
    return total;
  }
  let total = 0;
  for (const [place, amount] of Object.entries(rewards)) {
    if (typeof amount !== "number") continue;
    total +=
      Number(place) === BONUS_REWARD_POSITION ? amount * (details.maxBonusSpots ?? 0) : amount;
  }
  return total;
}
