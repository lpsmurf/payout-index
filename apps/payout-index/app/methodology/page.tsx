import { CoinGeckoAttribution } from "@long-tail/core";
import Link from "next/link";
import { snapshot } from "../../lib/snapshot";
import { SampleBanner } from "../SampleBanner";

export const metadata = { title: "Methodology · Payout Index" };

export default function Methodology() {
  const e = snapshot.exclusions;
  const endpoints = [...new Set(snapshot.callLog.map((c) => `${c.source} ${c.endpoint}`))].sort();
  return (
    <main>
      <SampleBanner />
      <p>
        <Link href="/">← Payout Index</Link>
      </p>
      <h1>Methodology</h1>
      <p>
        Snapshot built {snapshot.builtAt.replace("T", " ").slice(0, 16)} UTC from{" "}
        {snapshot.completedListings} completed Superteam Earn listings.
      </p>
      <h2>Inclusion</h2>
      <ul>
        <li>Rewards paid in a token other than a stablecoin, with a fixed reward per place.</li>
        <li>Tokens promised = the reward for each winning place, bonus spots included.</li>
        <li>
          Price at a point = the last CoinGecko price at or before it, within 3 days; daily candles
          for tokens without a CoinGecko coin id. No price means the listing is left out of that
          point&apos;s total and counted, never valued at zero.
        </li>
        <li>
          Payout transactions and winner wallets are visible only to sponsors, so the winner
          announcement date stands in for payout. Held = value at the snapshot time (shown on the
          page) ÷ value at announcement − 1, weighted by value at announcement.
        </li>
        <li>
          Each payout token&apos;s mint is read on Solana (<code>getAccountInfo</code>): supply,
          mint authority and freeze authority.
        </li>
      </ul>
      <h2>Exclusions</h2>
      <ul>
        <li>{e.stablecoin} paid in stablecoins</li>
        <li>{e.variable} with variable or range rewards</li>
        <li>{e.unresolvedToken} whose token symbol has no mint in Earn&apos;s token list</li>
        <li>{e.noRewards} with no reward amounts</li>
        <li>{e.upstreamError} skipped after an API error</li>
      </ul>
      <h2>Endpoints used</h2>
      <ul>
        {endpoints.map((x) => (
          <li key={x}>
            <code>{x}</code>
          </li>
        ))}
      </ul>
      <p>
        {snapshot.callLog.length} calls in total. Every figure on the site opens the calls behind
        it. <a href="/snapshot.csv">Download the data as CSV</a>.
      </p>
      <CoinGeckoAttribution variant="both" className="attribution" />
    </main>
  );
}
