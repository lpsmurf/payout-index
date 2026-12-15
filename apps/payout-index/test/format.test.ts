import { describe, expect, it } from "vitest";
import { gapText, hasUnpriced, nowLabel, observationNote } from "../lib/format";

describe("observationNote", () => {
  it("states the age and granularity when the price is older than the date", () => {
    expect(
      observationNote({
        observedAt: "2025-05-30T00:00:00.000Z",
        granularity: "1d",
        gapSeconds: 2 * 86400,
      }),
    ).toBe("price from 2 days earlier, daily candle (2025-05-30 00:00 UTC)");
  });
  it("omits the gap when the price is exact", () => {
    const t = observationNote({
      observedAt: "2025-06-01T12:00:00.000Z",
      granularity: "market_chart",
      gapSeconds: 0,
    });
    expect(t).toBe("chart point (2025-06-01 12:00 UTC)");
    expect(t).not.toContain("earlier");
  });
  it("picks a readable unit", () => {
    expect(gapText(86400)).toBe("1 day");
    expect(gapText(3600)).toBe("1 hour");
    expect(gapText(5 * 3600)).toBe("5 hours");
    expect(gapText(20)).toBe("1 minute");
  });
});

describe("nowLabel", () => {
  it("dates the current valuation by the snapshot, never 'Today'", () => {
    const t = nowLabel("2026-12-13T14:00:12.000Z");
    expect(t).toBe("At snapshot, 13 Dec 2026 14:00 UTC");
    expect(t).not.toContain("Today");
  });
});

describe("hasUnpriced", () => {
  const t = (d: number, a: number, n: number) => ({
    deadline: { notPriced: d },
    announced: { notPriced: a },
    today: { notPriced: n },
  });
  it("discloses when only the current price is missing", () => {
    expect(hasUnpriced(t(0, 0, 1))).toBe(true);
  });
  it("discloses historical gaps and stays quiet when everything is priced", () => {
    expect(hasUnpriced(t(1, 0, 0))).toBe(true);
    expect(hasUnpriced(t(0, 1, 0))).toBe(true);
    expect(hasUnpriced(t(0, 0, 0))).toBe(false);
  });
});
