import { type CallRef, figure, type Maybe, missing } from "@long-tail/core";
import { type CoinGeckoClient, CoinGeckoError, getTokenPrices, TTL } from "@long-tail/core/server";
import type { PriceObservation } from "../types";

/**
 * Prices at a point in time for a Solana token (spec 002 FR-001). A coin id gives CoinGecko's
 * market chart; without one, the onchain token OHLCV is tried. A gap is `missing`, never zero.
 */

const DAY_MS = 86_400_000;
/** Look back this far for the last price at or before a timestamp. */
const LOOKBACK_MS = 3 * DAY_MS;

/** A price plus when it was actually observed, so an older price can be disclosed. */
export interface PriceObs {
  price: Maybe<number>;
  observation?: PriceObservation;
}

export interface Resolved {
  mint: string;
  coinId?: string;
  name?: string;
  refs: CallRef[];
}

/** Mint to CoinGecko coin id: the contract endpoint first, then the onchain token info. */
export async function resolveCoinId(client: CoinGeckoClient, mint: string): Promise<Resolved> {
  const refs: CallRef[] = [];
  try {
    const { data, ref } = await client.get<{ id?: string; name?: string }>(
      "/coins/{id}/contract/{contract_address}",
      { id: "solana", contract_address: mint },
      {},
      TTL.tokenInfo,
    );
    refs.push(ref);
    if (data.id) return { mint, coinId: data.id, ...(data.name ? { name: data.name } : {}), refs };
  } catch (err) {
    if (!(err instanceof CoinGeckoError) || err.status !== 404) throw err;
  }
  try {
    const { data, ref } = await client.get<{
      data?: { attributes?: { coingecko_coin_id?: string | null; name?: string } };
    }>("/onchain/networks/solana/tokens/{address}/info", { address: mint }, {}, TTL.tokenInfo);
    refs.push(ref);
    const a = data.data?.attributes;
    return {
      mint,
      ...(a?.coingecko_coin_id ? { coinId: a.coingecko_coin_id } : {}),
      ...(a?.name ? { name: a.name } : {}),
      refs,
    };
  } catch (err) {
    if (!(err instanceof CoinGeckoError) || err.status !== 404) throw err;
    return { mint, refs };
  }
}

/** Last price at or before `at`, with the observation time, granularity and gap kept. */
export async function priceAt(
  client: CoinGeckoClient,
  token: Resolved,
  at: Date,
): Promise<PriceObs> {
  const t = at.getTime();
  if (token.coinId) {
    try {
      const { data, ref } = await client.get<{ prices?: [number, number][] }>(
        "/coins/{id}/market_chart/range",
        { id: token.coinId },
        {
          vs_currency: "usd",
          from: Math.floor((t - LOOKBACK_MS) / 1000),
          to: Math.floor(t / 1000),
        },
        TTL.history,
      );
      const point = (data.prices ?? []).filter(([ts, p]) => ts <= t && p > 0).at(-1);
      return point
        ? {
            price: figure(point[1], "USD", [ref]),
            observation: {
              observedAt: new Date(point[0]).toISOString(),
              granularity: "market_chart",
              gapSeconds: Math.round((t - point[0]) / 1000),
            },
          }
        : {
            price: missing("no_price", [ref], "No CoinGecko price in the 3 days before this date."),
          };
    } catch (err) {
      if (!(err instanceof CoinGeckoError)) throw err;
      return { price: missing("upstream_error", [], err.message) };
    }
  }
  try {
    const { data, ref } = await client.get<{
      data?: { attributes?: { ohlcv_list?: [number, number, number, number, number, number][] } };
    }>(
      "/onchain/networks/solana/tokens/{token_address}/ohlcv/{timeframe}",
      { token_address: token.mint, timeframe: "day" },
      { before_timestamp: Math.floor(t / 1000), limit: 4, currency: "usd" },
      TTL.history,
    );
    // Rows are [open time s, open, high, low, close, volume]. The API returns the whole candle that
    // contains before_timestamp, so its close may include trades after `at`. Use only candles whose
    // interval has ended by `at`, and apply the lookback to that close time.
    const rows = (data.data?.attributes?.ohlcv_list ?? [])
      .map((r) => ({ closeAt: r[0] * 1000 + DAY_MS, close: r[4] }))
      .filter((r) => r.closeAt <= t && r.closeAt >= t - LOOKBACK_MS)
      .sort((a, b) => a.closeAt - b.closeAt);
    const last = rows.at(-1);
    return last && last.close > 0
      ? {
          price: figure(last.close, "USD", [ref]),
          observation: {
            observedAt: new Date(last.closeAt).toISOString(),
            granularity: "1d",
            gapSeconds: Math.round((t - last.closeAt) / 1000),
          },
        }
      : {
          price: missing(
            "no_price",
            [ref],
            "No completed onchain daily candle in the 3 days before this date.",
          ),
        };
  } catch (err) {
    if (!(err instanceof CoinGeckoError)) throw err;
    return { price: missing("no_price", [], err.message) };
  }
}

/** Today's price per token: `/simple/price` for coin ids, onchain token price for the rest. */
export async function pricesToday(
  client: CoinGeckoClient,
  tokens: Resolved[],
): Promise<Map<string, Maybe<number>>> {
  const out = new Map<string, Maybe<number>>();
  const withId = tokens.filter((t) => t.coinId);
  for (let i = 0; i < withId.length; i += 100) {
    const batch = withId.slice(i, i + 100);
    try {
      const { data, ref } = await client.get<Record<string, { usd?: number }>>(
        "/simple/price",
        {},
        { ids: batch.map((t) => t.coinId).join(","), vs_currencies: "usd" },
        TTL.price,
      );
      for (const t of batch) {
        const p = data[t.coinId as string]?.usd;
        out.set(t.mint, p && p > 0 ? figure(p, "USD", [ref]) : missing("no_price", [ref]));
      }
    } catch (err) {
      if (!(err instanceof CoinGeckoError)) throw err;
      for (const t of batch) out.set(t.mint, missing("upstream_error", [], err.message));
    }
  }
  const rest = tokens.filter((t) => !t.coinId).map((t) => t.mint);
  if (rest.length > 0) for (const [mint, p] of await getTokenPrices(client, rest)) out.set(mint, p);
  return out;
}
