import { derive, type Figure, figure, isFigure, type Maybe, missing } from "@long-tail/core";
import type { CoinGeckoClient } from "@long-tail/core/server";
import { headline, ratio, sum } from "../totals";
import {
  type Exclusions,
  type ListingRow,
  POINTS,
  type PointKind,
  type Snapshot,
  type TokenRow,
} from "../types";
import { auditMint, type MintAudit } from "./mint";
import { type PriceObs, priceAt, pricesToday, type Resolved, resolveCoinId } from "./prices";
import { isTokenPaid, promisedTokens, type SuperteamClient } from "./superteam";

const SMALL_SAMPLE = 3;

export interface BuildDeps {
  superteam: SuperteamClient;
  coingecko: CoinGeckoClient;
  rpcUrl: string;
  fetch?: typeof fetch;
  now?: () => Date;
  source?: Snapshot["source"];
  /** Cap on token-paid listings fetched in detail, newest first. */
  limit?: number;
  onProgress?: (msg: string) => void;
}

/** Builds the snapshot: listings → token resolution → three price points → mint audit → totals. */
export async function buildSnapshot(deps: BuildDeps): Promise<Snapshot> {
  const now = deps.now ?? (() => new Date());
  const say = deps.onProgress ?? (() => {});
  const st = deps.superteam;
  const cg = deps.coingecko;
  const exclusions: Exclusions = {
    stablecoin: 0,
    variable: 0,
    unresolvedToken: 0,
    noRewards: 0,
    upstreamError: 0,
  };

  const { data: completed } = await st.completed();
  const { data: earnTokens } = await st.tokens();
  const mintOf = new Map(earnTokens.map((t) => [t.tokenSymbol.toUpperCase(), t.mintAddress]));
  const candidates = completed.filter((l) => {
    if (isTokenPaid(l)) return Boolean(l.deadline);
    if ((l.compensationType ?? "fixed") !== "fixed") exclusions.variable++;
    else exclusions.stablecoin++;
    return false;
  });
  candidates.sort((a, b) => Date.parse(b.deadline ?? "") - Date.parse(a.deadline ?? ""));
  const picked = deps.limit ? candidates.slice(0, deps.limit) : candidates;
  say(`${completed.length} completed listings, ${candidates.length} paid in tokens.`);

  const resolved = new Map<string, Resolved>();
  const rows: ListingRow[] = [];
  for (const l of picked) {
    const symbol = (l.token ?? "").toUpperCase();
    const mint = mintOf.get(symbol);
    if (!mint) {
      exclusions.unresolvedToken++;
      continue;
    }
    try {
      const { data: details, ref: detailsRef } = await st.details(l.slug);
      const winnersCall = details.isWinnersAnnounced ? await st.winners(l.slug) : null;
      const winners = winnersCall?.data ?? [];
      const promised = promisedTokens(details, winners);
      if (promised <= 0) {
        exclusions.noRewards++;
        continue;
      }
      let token = resolved.get(mint);
      if (!token) {
        token = await resolveCoinId(cg, mint);
        resolved.set(mint, token);
      }
      const tokens = figure(promised, symbol, [
        detailsRef,
        ...(winnersCall ? [winnersCall.ref] : []),
      ]);
      const deadline = new Date(details.deadline ?? l.deadline ?? "");
      const announcedRaw = details.winnersAnnouncedAt ?? l.winnersAnnouncedAt ?? null;
      const pAtDeadline = await priceAt(cg, token, deadline);
      const pAtAnnounced: PriceObs = announcedRaw
        ? await priceAt(cg, token, new Date(announcedRaw))
        : { price: missing("not_supported", [], "Winners not announced.") };
      rows.push({
        slug: l.slug,
        title: details.title ?? l.title,
        sponsor: details.sponsor?.name ?? l.sponsor?.name ?? "",
        type: details.type ?? l.type ?? "bounty",
        token: {
          symbol,
          mint,
          ...(token.coinId ? { coinId: token.coinId } : {}),
          ...(token.name ? { name: token.name } : {}),
        },
        deadline: deadline.toISOString(),
        announcedAt: announcedRaw ? new Date(announcedRaw).toISOString() : null,
        rewards: details.rewards ?? {},
        winners: winners.length,
        tokens,
        values: {
          deadline: value(tokens, pAtDeadline.price),
          announced: value(tokens, pAtAnnounced.price),
          today: missing("not_implemented"),
        },
        ...(pAtDeadline.observation || pAtAnnounced.observation
          ? {
              priceObservations: {
                ...(pAtDeadline.observation ? { deadline: pAtDeadline.observation } : {}),
                ...(pAtAnnounced.observation ? { announced: pAtAnnounced.observation } : {}),
              },
            }
          : {}),
        held: missing("not_implemented"),
      });
      say(`priced ${l.slug}`);
    } catch (err) {
      exclusions.upstreamError++;
      say(`skipped ${l.slug}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // Today: one batched pass over every token, then per listing.
  const today = await pricesToday(cg, [...resolved.values()]);
  for (const r of rows) {
    r.values.today = value(r.tokens, today.get(r.token.mint) ?? missing("no_price"));
    r.held = ratio(r.values.today, r.values.announced);
  }

  // Solana: audit each payout token's mint.
  const audits = new Map<string, MintAudit | null>();
  const rpcOpts = {
    rpcUrl: deps.rpcUrl,
    log: cg.log,
    ...(deps.fetch ? { fetch: deps.fetch } : {}),
  };
  for (const mint of resolved.keys()) {
    try {
      audits.set(mint, await auditMint(mint, rpcOpts));
    } catch {
      audits.set(mint, null);
    }
  }

  const callLog = [...st.log.toJSON(), ...cg.log.toJSON()].sort((a, b) =>
    a.requestedAt.localeCompare(b.requestedAt),
  );
  return {
    version: 1,
    builtAt: now().toISOString(),
    source: deps.source ?? "live",
    completedListings: completed.length,
    listings: rows,
    tokens: tokenRows(rows, audits),
    headline: headline(rows),
    exclusions,
    callLog,
  };
}

function value(tokens: Figure<number>, price: Maybe<number>): Maybe<number> {
  return isFigure(price)
    ? derive([tokens, price], tokens.value * price.value, "USD")
    : missing(price.reason, price.sources, price.detail);
}

export function tokenRows(rows: ListingRow[], audits: Map<string, MintAudit | null>): TokenRow[] {
  const byMint = new Map<string, ListingRow[]>();
  for (const r of rows) byMint.set(r.token.mint, [...(byMint.get(r.token.mint) ?? []), r]);
  const out: TokenRow[] = [];
  for (const [mint, list] of byMint) {
    const first = list[0];
    if (!first) continue;
    const values = Object.fromEntries(
      POINTS.map((p) => [p, sum(list.map((r) => r.values[p]).filter(isFigure), "USD")]),
    ) as Record<PointKind, Maybe<number>>;
    const both = list.filter((r) => isFigure(r.values.deadline) && isFigure(r.values.today));
    const d = sum(both.map((r) => r.values.deadline).filter(isFigure), "USD");
    const t = sum(both.map((r) => r.values.today).filter(isFigure), "USD");
    const helds = list
      .filter((r) => isFigure(r.held))
      .map((r) => ({
        slug: r.slug,
        held: (r.held as Figure<number>).value,
        heldFigure: r.held as Figure<number>,
      }))
      .sort((a, b) => b.held - a.held);
    const audit = audits.get(mint);
    const row: TokenRow = {
      symbol: first.token.symbol,
      mint,
      listings: list.length,
      tokens: list.reduce((s, r) => s + r.tokens.value, 0),
      tokensTotal: derive(
        list.map((r) => r.tokens),
        list.reduce((s, r) => s + r.tokens.value, 0),
        first.token.symbol,
      ),
      values,
      change: ratio(t, d),
      smallSample: list.length < SMALL_SAMPLE,
      audit: audit
        ? {
            supply: audit.supply,
            decimals: audit.decimals,
            mintAuthority: audit.mintAuthority,
            freezeAuthority: audit.freezeAuthority,
            ref: audit.ref,
          }
        : null,
    };
    if (first.token.name) row.name = first.token.name;
    if (helds[0]) row.best = helds[0];
    const last = helds.at(-1);
    if (last && helds.length > 1) row.worst = last;
    out.push(row);
  }
  // US2: by change since deadline, ties by value at deadline; unpriced last.
  const key = (r: TokenRow) => (isFigure(r.change) ? r.change.value : Number.NEGATIVE_INFINITY);
  const val = (r: TokenRow) => (isFigure(r.values.deadline) ? r.values.deadline.value : 0);
  return out.sort((a, b) => key(b) - key(a) || val(b) - val(a));
}
