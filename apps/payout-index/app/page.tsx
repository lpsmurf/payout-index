import { CoinGeckoAttribution, isFigure } from "@long-tail/core";
import Link from "next/link";
import { date, hasUnpriced, nowLabel, pct, usd } from "../lib/format";
import { snapshot } from "../lib/snapshot";
import { byYear, tokenCoverage } from "../lib/totals";
import { Leaderboard } from "./Leaderboard";
import { SampleBanner } from "./SampleBanner";
import { Source } from "./Source";
import { TotalsChart } from "./TotalsChart";

export default function Home() {
  const { headline: h, listings, tokens, callLog } = snapshot;
  const held = h.held;
  if (listings.length === 0)
    return (
      <main>
        <SampleBanner />
        <p className="kicker">Payout Index</p>
        <h1>What Superteam token rewards were really worth</h1>
        <p className="lede">
          This snapshot has no token-paid listings yet, so there is nothing to value. Build one with{" "}
          <code>pnpm --filter @long-tail/payout-index snapshot</code>.
        </p>
        <footer>
          <Link href="/methodology">Methodology</Link> · Snapshot {snapshot.builtAt.slice(0, 10)}
        </footer>
      </main>
    );
  return (
    <main>
      <SampleBanner />
      <header>
        <p className="kicker">Payout Index</p>
        <h1>What Superteam token rewards were really worth</h1>
      </header>
      <p className="lede">
        {listings.length} Superteam listings paid winners in {tokens.length} tokens other than
        stablecoins. At their deadlines those rewards were worth{" "}
        <strong>{usd(h.totals.deadline.value)}</strong>
        <Source m={h.totals.deadline.value} log={callLog} />. When winners were announced:{" "}
        <strong>{usd(h.totals.announced.value)}</strong>
        <Source m={h.totals.announced.value} log={callLog} />. {nowLabel(snapshot.builtAt)}:{" "}
        <strong>{usd(h.totals.today.value)}</strong>
        <Source m={h.totals.today.value} log={callLog} />.{" "}
        {isFigure(held) && (
          <>
            A winner who held since the announcement is at{" "}
            <strong className={held.value < 0 ? "down" : "up"}>{pct(held)}</strong>
            <Source m={held} log={callLog} /> (across {h.heldListings} listings, weighted by value).
          </>
        )}
      </p>
      {hasUnpriced(h.totals) && (
        <p className="muted">
          Not priced: {h.totals.deadline.notPriced} at the deadline, {h.totals.announced.notPriced}{" "}
          at the announcement, {h.totals.today.notPriced} at the snapshot. They are left out of that
          total, not counted as zero.
        </p>
      )}
      <TotalsChart overall={h} years={byYear(listings)} nowLabel={nowLabel(snapshot.builtAt)} />
      <CoinGeckoAttribution variant="both" className="attribution" />

      <h2>Payout tokens</h2>
      <Leaderboard
        rows={tokens}
        coverage={tokenCoverage(listings)}
        log={callLog}
        nowLabel={nowLabel(snapshot.builtAt)}
      />

      <h2>Listings</h2>
      <ul className="listings">
        {listings.map((l) => (
          <li key={l.slug}>
            <Link href={`/l/${l.slug}`}>{l.title}</Link>{" "}
            <span className="muted">
              {l.token.symbol} · {l.sponsor} · deadline {date(l.deadline)} · held {pct(l.held)}
            </span>
          </li>
        ))}
      </ul>

      <footer>
        <Link href="/methodology">Methodology</Link> · <a href="/snapshot.csv">Download CSV</a> ·
        Snapshot {snapshot.builtAt.slice(0, 10)}
      </footer>
    </main>
  );
}
