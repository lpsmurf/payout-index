import { CoinGeckoClient } from "@long-tail/core/server";
import { buildSnapshot } from "../../lib/data/snapshot";
import { SuperteamClient } from "../../lib/data/superteam";

// Synthetic data shaped like the responses in docs/DATA-CHECKS.md §1. Not real listings.
const MINT_P = "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3";
const MINT_D = "DWHmintDWHmintDWHmintDWHmintDWHmintDWHmint1";
const day = (d: string) => `${d}T12:00:00.000Z`;

const LISTINGS = [
  {
    id: "1",
    slug: "l1",
    title: "L1",
    token: "PYTH",
    deadline: day("2025-03-01"),
    winnersAnnouncedAt: day("2025-03-10"),
    isWinnersAnnounced: true,
    compensationType: "fixed",
    sponsor: { name: "S1" },
  },
  {
    id: "2",
    slug: "l2",
    title: "L2",
    token: "PYTH",
    deadline: day("2025-06-01"),
    winnersAnnouncedAt: day("2025-06-05"),
    isWinnersAnnounced: true,
    compensationType: "fixed",
    sponsor: { name: "S2" },
  },
  {
    id: "3",
    slug: "l3",
    title: "L3",
    token: "DWH",
    deadline: day("2025-04-01"),
    winnersAnnouncedAt: day("2025-04-08"),
    isWinnersAnnounced: true,
    compensationType: "fixed",
    sponsor: { name: "S3" },
  },
  {
    id: "4",
    slug: "l4",
    title: "L4",
    token: "USDC",
    deadline: day("2025-04-01"),
    compensationType: "fixed",
  },
  {
    id: "5",
    slug: "l5",
    title: "L5",
    token: "JUP",
    deadline: day("2025-04-01"),
    compensationType: "variable",
  },
  {
    id: "6",
    slug: "l6",
    title: "L6",
    token: "FOO",
    deadline: day("2025-04-01"),
    compensationType: "fixed",
  },
];
const DETAILS: Record<string, unknown> = {
  l1: { ...LISTINGS[0], rewards: { "1": 600, "2": 400 } },
  l2: { ...LISTINGS[1], rewards: { "1": 500, "99": 50 }, maxBonusSpots: 2 },
  l3: { ...LISTINGS[2], rewards: { "1": 400000 } },
};
const WINNERS: Record<string, unknown> = {
  l1: [{ winnerPosition: 1 }, { winnerPosition: 2 }],
  l2: [{ winnerPosition: 1 }, { winnerPosition: 99 }, { winnerPosition: 99 }],
  l3: [{ winnerPosition: 1 }],
};
const PYTH_AT: Record<string, number> = {
  "2025-03-01": 0.4,
  "2025-03-10": 0.3,
  "2025-06-01": 0.2,
  "2025-06-05": 0.25,
};

export function fakeFetch() {
  return (async (url: string | URL, init?: RequestInit) => {
    const u = new URL(String(url));
    const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status });
    const p = u.pathname;
    if (u.host === "superteam.fun") {
      if (p === "/api/listings") return json(LISTINGS);
      if (p === "/api/tokens")
        return json([
          { tokenSymbol: "PYTH", mintAddress: MINT_P },
          { tokenSymbol: "DWH", mintAddress: MINT_D },
          { tokenSymbol: "JUP", mintAddress: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" },
        ]);
      const slug = p.split("/").at(-1) ?? "";
      if (p.startsWith("/api/listings/details/")) return json(DETAILS[slug]);
      if (p.startsWith("/api/listings/submissions/")) return json(WINNERS[slug]);
    }
    if (u.host === "pro-api.coingecko.com") {
      if (p.endsWith(`/coins/solana/contract/${MINT_P}`))
        return json({ id: "pyth-network", name: "Pyth Network" });
      if (p.includes("/coins/solana/contract/")) return json({ error: "not found" }, 404);
      if (p.endsWith(`/tokens/${MINT_D}/info`))
        return json({ data: { attributes: { coingecko_coin_id: null, name: "Dog Wif Hat" } } });
      if (p.endsWith("/market_chart/range")) {
        const to = Number(u.searchParams.get("to")) * 1000;
        const price = PYTH_AT[new Date(to).toISOString().slice(0, 10)];
        return json({
          prices: price
            ? [
                [to - 3_600_000, price],
                [to + 3_600_000, 99],
              ]
            : [],
        });
      }
      if (p.includes(`/tokens/${MINT_D}/ohlcv/day`)) {
        const before = Number(u.searchParams.get("before_timestamp"));
        const close = new Date(before * 1000).toISOString().startsWith("2025-04-01")
          ? 0.001
          : undefined;
        const stale = new Date(before * 1000).toISOString().startsWith("2025-04-08");
        const list = close
          ? [[before - 86_400, 0, 0, 0, close, 0]] // the completed candle that closed at `before`
          : stale
            ? [[before - 20 * 86_400, 0, 0, 0, 0.5, 0]]
            : [];
        return json({ data: { attributes: { ohlcv_list: list } } });
      }
      if (p.endsWith("/simple/price")) return json({ "pyth-network": { usd: 0.1 } });
      if (p.includes("/token_price/"))
        return json({ data: { attributes: { token_prices: { [MINT_D]: "0.0005" } } } });
    }
    if (u.host === "rpc.test") {
      const body = JSON.parse(String(init?.body));
      const mint = body.params[0];
      return json({
        result: {
          value: {
            owner: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
            data: {
              parsed: {
                type: "mint",
                info: {
                  supply: "1000",
                  decimals: 6,
                  mintAuthority: mint === MINT_D ? "Auth111" : null,
                  freezeAuthority: null,
                },
              },
            },
          },
        },
      });
    }
    return json({ error: `unrouted ${u}` }, 404);
  }) as unknown as typeof fetch;
}

/** Snapshot built from the synthetic APIs above. */
export function buildFixtureSnapshot(now = new Date("2026-12-12T00:00:00Z")) {
  const f = fakeFetch();
  return buildSnapshot({
    superteam: new SuperteamClient({ fetch: f }),
    coingecko: CoinGeckoClient.fromEnv(
      { COINGECKO_API_KEY: "k" },
      { fetch: f, sleep: async () => {} },
    ),
    rpcUrl: "https://rpc.test",
    fetch: f,
    now: () => now,
    source: "fixture",
  });
}
