import { describe, expect, it } from "vitest";
import { coverageNote, tokenCoverage } from "../lib/totals";
import type { ListingRow } from "../lib/types";
import { buildFixtureSnapshot } from "./fixtures/fake-apis";

describe("token pricing coverage", () => {
  it("counts priced listings per point and the matched subset", async () => {
    const s = await buildFixtureSnapshot();
    const base = s.listings[0] as ListingRow;
    const missing = { ...base.values.deadline, kind: "missing", reason: "no_price" } as never;
    const a = { ...base, slug: "a" };
    const b = { ...base, slug: "b", values: { ...base.values, deadline: missing } };
    const c = tokenCoverage([a, b])[base.token.mint];
    expect(c).toEqual({ listings: 2, deadline: 1, today: 2, matched: 1 });
  });
  it("labels partial coverage and stays silent when complete", () => {
    expect(coverageNote(1, 2)).toBe("priced 1 of 2 listings");
    expect(coverageNote(2, 2)).toBeNull();
  });
});
