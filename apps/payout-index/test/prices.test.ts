import { isFigure } from "@long-tail/core";
import { CoinGeckoClient } from "@long-tail/core/server";
import { describe, expect, it } from "vitest";
import { priceAt } from "../lib/data/prices";

const MINT = "DWHmintDWHmintDWHmintDWHmintDWHmintDWHmint1";
const DAY = 86_400;
const midnight = (d: string) => Date.parse(`${d}T00:00:00Z`) / 1000;

function client(ohlcv: number[][]) {
  const f = (async () =>
    new Response(JSON.stringify({ data: { attributes: { ohlcv_list: ohlcv } } }), {
      status: 200,
    })) as unknown as typeof fetch;
  return CoinGeckoClient.fromEnv({ COINGECKO_API_KEY: "k" }, { fetch: f });
}

describe("priceAt onchain candles", () => {
  const token = { mint: MINT, refs: [] };

  it("ignores the candle still open at a noon deadline", async () => {
    // The 04-01 candle opens at midnight and closes after noon: its close includes later trades.
    const c = client([
      [midnight("2025-03-31"), 0, 0, 0, 0.5, 0],
      [midnight("2025-04-01"), 0, 0, 0, 9, 0],
    ]);
    const { price, observation } = await priceAt(c, token, new Date("2025-04-01T12:00:00Z"));
    expect(isFigure(price) && price.value).toBe(0.5);
    expect(observation).toEqual({
      observedAt: "2025-04-01T00:00:00.000Z",
      granularity: "1d",
      gapSeconds: 12 * 3600,
    });
  });

  it("is missing when only the open candle exists", async () => {
    const c = client([[midnight("2025-04-01"), 0, 0, 0, 9, 0]]);
    const { price, observation } = await priceAt(c, token, new Date("2025-04-01T12:00:00Z"));
    expect(price.kind).toBe("missing");
    expect(observation).toBeUndefined();
  });

  it("applies the three-day lookback to the candle close and reports the gap", async () => {
    const t = new Date("2025-04-10T00:00:00Z");
    const old = client([[midnight("2025-04-05"), 0, 0, 0, 0.4, 0]]); // closes 04-06, 4 days back
    expect((await priceAt(old, token, t)).price.kind).toBe("missing");
    const ok = client([[midnight("2025-04-07"), 0, 0, 0, 0.4, 0]]); // closes 04-08, 2 days back
    const r = await priceAt(ok, token, t);
    expect(isFigure(r.price) && r.price.value).toBe(0.4);
    expect(r.observation?.gapSeconds).toBe(2 * DAY);
    expect(r.observation?.observedAt).toBe("2025-04-08T00:00:00.000Z");
  });
});
