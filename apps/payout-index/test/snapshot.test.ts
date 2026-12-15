import { isFigure, type Maybe } from "@long-tail/core";
import { describe, expect, it } from "vitest";
import { promisedTokens } from "../lib/data/superteam";
import { buildFixtureSnapshot } from "./fixtures/fake-apis";

const v = (m: Maybe<number> | undefined) => (m && isFigure(m) ? m.value : null);

const build = () => buildFixtureSnapshot();

describe("promisedTokens", () => {
  it("sums winning places, bonus spots included", () => {
    expect(
      promisedTokens({ id: "", slug: "", title: "", rewards: { "1": 500, "99": 50 } }, [
        { winnerPosition: 1 },
        { winnerPosition: 99 },
        { winnerPosition: 99 },
      ]),
    ).toBe(600);
    expect(
      promisedTokens(
        { id: "", slug: "", title: "", rewards: { "1": 500, "99": 50 }, maxBonusSpots: 3 },
        [],
      ),
    ).toBe(650);
  });
});

describe("buildSnapshot", () => {
  it("values token-paid listings at the deadline, the announcement and today", async () => {
    const s = await build();
    expect(s.listings.map((l) => l.slug).sort()).toEqual(["l1", "l2", "l3"]);
    const l1 = s.listings.find((l) => l.slug === "l1");
    expect(l1?.tokens.value).toBe(1000);
    expect(v(l1?.values.deadline)).toBeCloseTo(400);
    expect(v(l1?.values.announced)).toBeCloseTo(300);
    expect(v(l1?.values.today)).toBeCloseTo(100);
    expect(v(l1?.held)).toBeCloseTo(-2 / 3);
    const l2 = s.listings.find((l) => l.slug === "l2");
    expect(l2?.tokens.value).toBe(600);
    // Onchain-only token: priced at the deadline from a daily candle, not at the announcement.
    const l3 = s.listings.find((l) => l.slug === "l3");
    expect(v(l3?.values.deadline)).toBeCloseTo(400);
    expect(l3?.values.announced.kind).toBe("missing");
    expect(v(l3?.values.today)).toBeCloseTo(200);
  });

  it("leaves unpriced listings out of a total and counts them, never as zero", async () => {
    const { headline } = await build();
    expect(v(headline.totals.deadline.value)).toBeCloseTo(920);
    expect(v(headline.totals.announced.value)).toBeCloseTo(450);
    expect(headline.totals.announced.notPriced).toBe(1);
    expect(v(headline.totals.today.value)).toBeCloseTo(360);
    expect(v(headline.held)).toBeCloseTo(160 / 450 - 1);
    expect(headline.heldListings).toBe(2);
  });

  it("ranks payout tokens by change since the deadline and audits each mint", async () => {
    const { tokens } = await build();
    expect(tokens.map((t) => t.symbol)).toEqual(["DWH", "PYTH"]);
    const pyth = tokens.find((t) => t.symbol === "PYTH");
    expect(v(pyth?.change)).toBeCloseTo(160 / 520 - 1);
    expect(pyth?.best?.slug).toBe("l2");
    expect(pyth?.worst?.slug).toBe("l1");
    expect(pyth?.smallSample).toBe(true);
    expect(tokens.find((t) => t.symbol === "DWH")?.audit?.mintAuthority).toBe("Auth111");
  });

  it("counts exclusions and keeps a call log behind every figure", async () => {
    const s = await build();
    expect(s.exclusions).toMatchObject({ stablecoin: 1, variable: 1, unresolvedToken: 1 });
    const ids = new Set(s.callLog.map((e) => e.id));
    for (const l of s.listings)
      for (const m of [l.tokens, ...Object.values(l.values)])
        for (const ref of m.sources) expect(ids.has(ref.callId)).toBe(true);
    expect(s.callLog.some((e) => e.source === "superteam")).toBe(true);
    expect(
      s.callLog.some((e) => e.source === "solana-rpc" && e.endpoint === "getAccountInfo"),
    ).toBe(true);
    expect(JSON.stringify(s)).not.toContain('"k"');
  });

  it("rejects an onchain candle older than the three-day lookback", async () => {
    const s = await build();
    const l3 = s.listings.find((l) => l.slug === "l3");
    expect(l3?.values.announced.kind).toBe("missing");
  });

  it("keeps the winners call, derived sources and the mint call on aggregates", async () => {
    const s = await build();
    const l2 = s.listings.find((l) => l.slug === "l2");
    expect(l2?.tokens.sources.length).toBe(2);
    const ids = new Set(s.callLog.map((e) => e.id));
    const pyth = s.tokens.find((t) => t.symbol === "PYTH");
    expect(pyth?.tokensTotal?.sources.length).toBeGreaterThanOrEqual(4);
    expect(pyth?.best?.heldFigure?.sources.length).toBeGreaterThan(0);
    const ref = s.tokens.find((t) => t.symbol === "DWH")?.audit?.ref;
    expect(ref && ids.has(ref.callId)).toBe(true);
  });
});

describe("byYear", () => {
  it("splits totals by deadline year", async () => {
    const { byYear } = await import("../lib/totals");
    const s = await build();
    const years = byYear(s.listings);
    expect(years.map((y) => y.year)).toEqual(["2025"]);
    expect(v(years[0]?.headline.totals.deadline.value)).toBeCloseTo(920);
  });
});

describe("price observations", () => {
  it("carries observation time, granularity and gap into the listing", async () => {
    const s = await build();
    const l1 = s.listings.find((l) => l.slug === "l1");
    expect(l1?.priceObservations?.deadline).toMatchObject({
      granularity: "market_chart",
      gapSeconds: 3600,
    });
    expect(l1?.priceObservations?.deadline?.observedAt).toBe("2025-03-01T11:00:00.000Z");
    const l3 = s.listings.find((l) => l.slug === "l3");
    expect(l3?.priceObservations?.deadline).toMatchObject({ granularity: "1d", gapSeconds: 0 });
    expect(l3?.priceObservations?.announced).toBeUndefined();
  });
});
