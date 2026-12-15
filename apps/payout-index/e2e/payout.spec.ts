import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

// Most checks below assert the synthetic fixture's figures. With a live snapshot they are skipped and
// the live smoke test runs instead; `pnpm snapshot:sample` restores the fixture.
const isLive =
  (JSON.parse(readFileSync("data/snapshot.json", "utf8")) as { source: string }).source === "live";
const fixtureTest = isLive ? test.skip : test;

test("live snapshot: no sample banner, leaderboard and CSV render", async ({ page, request }) => {
  test.skip(!isLive, "fixture snapshot");
  await page.goto("/");
  await expect(page.locator(".banner")).toHaveCount(0);
  await expect(page.locator("table.board tbody tr").first()).toBeVisible();
  const res = await request.get("/snapshot.csv");
  expect((await res.text()).split("\n")[1]).toMatch(/^live,/);
  expect((await request.get("/l/nope")).status()).toBe(404);
});

fixtureTest("headline, sources, chart and leaderboard", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /What Superteam token rewards/ })).toBeVisible();
  const lede = page.locator(".lede");
  await expect(lede).toContainText("At their deadlines those rewards were worth");
  await expect(lede).toContainText("$920");

  // A total opens the calls behind it.
  await lede.getByLabel("Show source").first().click();
  await expect(lede.getByText(/market_chart\/range|token_price|ohlcv/).first()).toBeVisible();

  // Chart: the tooltip carries counts; by-year splits into panels.
  const bar = page.getByRole("button", { name: /^Announced:/ });
  await expect(bar).toHaveAccessibleName(/2 listings, 1 token · 1 not priced/);
  await page.getByRole("button", { name: "By year" }).click();
  await expect(page.getByRole("heading", { name: "2025", level: 3 })).toBeVisible();

  // Leaderboard sorts; ties and unpriced rows fall to the end.
  const firstToken = page.locator("table.board tbody tr").first().locator("td").first();
  await expect(firstToken).toContainText("DWH");
  await page.getByRole("button", { name: /^Listings/ }).click();
  await expect(firstToken).toContainText("PYTH");
  await expect(page.getByText("small sample").first()).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

fixtureTest("listing page labels the payout proxy and links the mint", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "L1", exact: true }).click();
  await expect(page.getByRole("heading", { name: "L1", level: 1 })).toBeVisible();
  await expect(page.getByText("Place 1")).toBeVisible();
  await expect(page.getByText(/announced, payout not verified/)).toBeVisible();
  await expect(page.getByRole("link", { name: /HZ1J/ })).toHaveAttribute(
    "href",
    /explorer\.solana\.com\/address\//,
  );
});

fixtureTest("an unpriced point says so instead of showing zero", async ({ page }) => {
  await page.goto("/l/l3");
  const row = page.getByRole("row", { name: /At winner announcement/ });
  await expect(row).toContainText("no price");
  await expect(row).not.toContainText("$0");
});

fixtureTest(
  "methodology lists exclusions and endpoints; CSV downloads with sources",
  async ({ page, request }) => {
    await page.goto("/methodology");
    await expect(page.getByText("1 paid in stablecoins")).toBeVisible();
    await expect(page.getByText(/coingecko \/coins\/\{id\}\/market_chart\/range/)).toBeVisible();
    const res = await request.get("/snapshot.csv");
    expect(res.headers()["content-type"]).toContain("text/csv");
    const csv = await res.text();
    const lines = csv.split("\n");
    expect(lines[0]).toMatch(/^data_kind,.*source_deadline/);
    expect(csv).toContain("sample,l1,L1,S1,PYTH");
  },
);

test("unknown listings are a 404", async ({ request }) => {
  expect((await request.get("/l/nope")).status()).toBe(404);
});
