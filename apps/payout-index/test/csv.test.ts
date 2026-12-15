import { describe, expect, it } from "vitest";
import { cell, numCell, snapshotCsv } from "../lib/csv";
import { buildFixtureSnapshot } from "./fixtures/fake-apis";

describe("csv", () => {
  it("neutralises spreadsheet formulas", () => {
    for (const s of ["=1+1", "+1", "-1+1", "-cmd", "@SUM(A1)", "\tx", "\rx"]) {
      expect(cell(s).replace(/^"/, "").startsWith("'")).toBe(true);
    }
    expect(cell("plain")).toBe("plain");
    // Plain numbers stay numeric, so negative "held" ratios still sum in a spreadsheet.
    expect(cell("-0.850000")).toBe("-0.850000");
    expect(cell(-3)).toBe("-3");
    expect(numCell(-0.6)).toBe("-0.6");
    expect(numCell(Number.NaN)).toBe("");
    expect(cell('=a,"b"')).toBe(`"'=a,""b"""`);
  });
  it("puts the header first and the notices in a note column, no preamble", async () => {
    const s = await buildFixtureSnapshot();
    const lines = snapshotCsv({ ...s, source: "fixture" })
      .trim()
      .split("\n");
    expect(lines[0]?.startsWith("data_kind,")).toBe(true);
    expect(lines.some((l) => l.startsWith("#"))).toBe(false);
    for (const l of lines.slice(1)) {
      expect(l.startsWith("sample,")).toBe(true);
      expect(l).toContain("SAMPLE DATA");
    }
    const live = snapshotCsv({ ...s, source: "live" })
      .trim()
      .split("\n");
    for (const l of live.slice(1)) {
      expect(l.startsWith("live,")).toBe(true);
      expect(l).toContain("Data by CoinGecko API");
    }
  });
  it("uses snapshot terminology and stamps every row with the build time", async () => {
    const s = await buildFixtureSnapshot();
    const rows = parse(snapshotCsv(s));
    const head = rows[0] ?? [];
    expect(head).toContain("usd_at_snapshot");
    expect(head).toContain("source_at_snapshot");
    expect(head.some((h) => h.includes("today"))).toBe(false);
    const i = head.indexOf("snapshot_built_at");
    expect(i).toBeGreaterThan(-1);
    for (const r of rows.slice(1)) expect(r[i]).toBe(new Date(s.builtAt).toISOString());
  });
  it("round-trips through a plain CSV parser with negative numbers intact", async () => {
    const s = await buildFixtureSnapshot();
    const first = s.listings[0];
    if (!first) throw new Error("fixture has no listings");
    const held = { ...first.values.deadline, value: -0.6 } as typeof first.held;
    const out = snapshotCsv({
      ...s,
      listings: [{ ...first, title: '=HYPERLINK("http://x","y")', held }],
    });
    const rows = parse(out);
    expect(rows[0]?.[0]).toBe("data_kind");
    const row = rows[1] ?? [];
    expect(row).toHaveLength(rows[0]?.length ?? -1);
    const col = (name: string) => row[rows[0]?.indexOf(name) ?? -1];
    expect(col("held")).toBe("-0.6");
    expect(Number(col("held"))).toBe(-0.6);
    expect(col("title")).toBe(`'=HYPERLINK("http://x","y")`);
  });
});

/** Minimal RFC 4180 parser, as a default reader would see the file. */
function parse(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let f = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') {
        f += '"';
        i++;
      } else if (c === '"') q = false;
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ",") {
      row.push(f);
      f = "";
    } else if (c === "\n") {
      row.push(f);
      rows.push(row);
      row = [];
      f = "";
    } else f += c;
  }
  return rows;
}
